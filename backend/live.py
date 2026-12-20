"""Transient upload inference. No datasets or training outputs are written."""

import io
import logging
import threading
from time import perf_counter

import numpy as np
from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from PIL import Image
from starlette.datastructures import UploadFile
from starlette.responses import JSONResponse

from backend import research as api

router = APIRouter(prefix="/api/v2/inference")
slot = threading.BoundedSemaphore(1)
log = logging.getLogger("uvicorn.error")


def decode(file):
    raw = file.file.read(4000001)
    if len(raw) > 4000000:
        raise HTTPException(413, "Dosya başına sınır 4 MB.")
    try:
        with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG"]) as image:
            if image.width * image.height > 4000000:
                raise HTTPException(413, "Görüntü en fazla 4 MP olabilir.")
            if (
                min(image.size) < 32
                or max(image.size) > 8 * min(image.size)
                or image.get_format_mimetype() != file.content_type
                or getattr(image, "is_animated", False)
            ):
                raise ValueError()
            image.verify()
        with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG"]) as image:
            return np.array(image.convert("L"))
    except (
        OSError,
        ValueError,
        SyntaxError,
        Image.DecompressionBombError,
        OverflowError,
    ) as exc:
        raise HTTPException(
            422,
            "Geçerli, tek kare JPEG veya PNG seçin. En az 32 px, oran en fazla 8:1.",
        ) from exc


def direct(ds, images, j):
    models, (_, temps, thresholds) = api.bundle(ds)
    predictor, n = models[j]
    levels = [api.codec(a, "LMH"[j], ds) for a in images]
    features = np.array([api.vector(a) for a, _, _ in levels])
    probs = api.transform(
        predictor.predict_proba(api.frame(features, n)).values, temps[j]
    )
    pred = api.decide(probs, thresholds[j])
    return [
        {"first": int(y), "final": int(y), "route": "LMH"[j], "bytes": len(z[1])}
        for y, z in zip(pred, levels)
    ]


def summary(rows):
    return [
        {
            "first": r["quality"][0]["pred"],
            "final": r["final"],
            "route": r["route"],
            "bytes": r["bytes"],
        }
        for r in rows
    ]


def compare_runs(ds, images, method, budget, speed, rows):
    runs = []
    for key in ["Low", "Medium", "JPEG", "entropy", "V2"] + (
        ["V1"] if ds == "neu" else []
    ):
        start = perf_counter()
        if key == method:
            items = summary(rows)
        elif key == "V1":
            from backend import main

            with main.mutex:
                old = main.inspect(
                    images, [None] * len(images), "IGBR", budget, "low", 10
                )
            items = [
                {
                    "first": r["first"],
                    "final": r["final"],
                    "route": "L→PNG" if r["picked"] else "L",
                    "bytes": r["bytes"],
                }
                for r in old
            ]
        elif key in ("entropy", "V2"):
            items = summary(
                api.infer(ds, key, budget, speed, images, [None] * len(images))
            )
        else:
            items = direct(ds, images, ["Low", "Medium", "JPEG"].index(key))
        ms = rows[0]["elapsed"] if key == method else (perf_counter() - start) * 1000
        runs.append(
            {
                "method": key,
                "items": items,
                "ms": ms,
                "bytes": sum(r["bytes"] for r in items),
            }
        )
    return runs


def analyze(files, ds, method, budget, speed, compare):
    images = [decode(f) for f in files]
    with api.mutex:
        rows = api.infer(
            ds, method, budget, speed, images, [None] * len(images), live=True
        )
        for i, r in enumerate(rows):
            r["id"] = i + 1
        counts = [
            sum(q["p"] is not None for q in group)
            for group in zip(*(r["quality"] for r in rows))
        ]
        log.info(
            "live ds=%s policy=%s L/M/H=%s backend_ms=%.3f predictor_ms=%s",
            ds,
            method,
            counts,
            rows[0]["elapsed"],
            rows[0]["predictor_ms"],
        )
        runs = compare_runs(ds, images, method, budget, speed, rows) if compare else []
    return {
        "scope": "demo",
        "ds": ds,
        "method": method,
        "budget": budget,
        "speed": speed,
        "rows": rows,
        "runs": runs,
    }


@router.post(
    "/upload",
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "multipart/form-data": {
                    "schema": {
                        "type": "object",
                        "required": ["files"],
                        "properties": {
                            "files": {
                                "type": "array",
                                "minItems": 1,
                                "maxItems": 20,
                                "items": {"type": "string", "format": "binary"},
                            }
                        },
                    }
                }
            },
        }
    },
)
async def upload(
    request: Request,
    ds: api.DS,
    method: str = "V2",
    budget: int = 20,
    speed: float = 5,
    compare: bool = False,
):
    if (
        method not in ["V2", *api.controls, *api.learned]
        or budget not in api.config["budgets"]
        or speed not in api.config["Mbps"]
    ):
        raise HTTPException(422, "Algoritma, bütçe veya hız geçersiz.")
    size = request.headers.get("content-length", "")
    if not size.isdigit() or "transfer-encoding" in request.headers:
        raise HTTPException(411, "İstek boyutu gerekli.")
    if int(size) > 81000000:
        raise HTTPException(413, "Parti en fazla 81 MB olabilir.")
    if not slot.acquire(blocking=False):
        raise HTTPException(429, "Analiz sürüyor. Bittiğinde tekrar deneyin.")
    try:
        async with request.form(max_files=20, max_fields=0) as form:
            files = form.getlist("files")
            if (
                not 1 <= len(files) <= 20
                or len(files) != len(form.multi_items())
                or not all(isinstance(f, UploadFile) for f in files)
            ):
                raise HTTPException(422, "files alanında 1–20 görüntü gerekli.")
            result = await run_in_threadpool(
                analyze, files, ds, method, budget, speed, compare
            )
            return JSONResponse(result, headers={"Cache-Control": "no-store"})
    finally:
        slot.release()

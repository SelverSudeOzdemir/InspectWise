import asyncio
import io
from pathlib import Path
from unittest.mock import patch

import cv2
import pytest
from httpx import ASGITransport, AsyncClient
from PIL import Image

from backend import research as api
from backend.main import app

local = pytest.mark.skipif(
    not Path("models/v2/ks/gain.joblib").exists(), reason="local predictors"
)


def post(files, ds="ks", **params):
    async def run():
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.post(
                "/api/v2/inference/upload",
                params=dict(ds=ds, **params),
                files=[("files", ("../upload", b, m)) for b, m in files],
            )

    return asyncio.run(run())


def sample(fmt="PNG", size=(100, 100)):
    buf = io.BytesIO()
    Image.new("L", size, 100).save(buf, fmt)
    return buf.getvalue(), "image/" + fmt.lower()


@pytest.mark.parametrize(
    "files,status",
    [
        ([(b"invalid", "image/png")], 422),
        ([(sample("JPEG")[0][:80], "image/jpeg")], 422),
        ([sample(size=(2001, 2000))], 413),
        ([(b"x" * 4000001, "image/png")], 413),
        ([sample()] * 21, 400),
        ([sample(size=(10, 50))], 422),
        ([(sample()[0], "image/jpeg")], 422),
    ],
)
def test_bad(files, status):
    assert post(files).status_code == status


def test_errors():
    assert post([sample()], "other").status_code == 422
    assert post([sample()], method="oracle").status_code == 422
    with patch.object(api, "bundle", side_effect=FileNotFoundError):
        assert post([sample()]).status_code == 503


@local
@pytest.mark.parametrize("ds", ["ks", "neu"])
def test_uploaded(ds, monkeypatch):
    ref = api.batch(ds, offset=20)
    d = api.manifest(ds)
    files = [
        (
            cv2.imencode(".png", api.read(ds, d.file[r["id"]])[0])[1].tobytes(),
            "image/png",
        )
        for r in ref
    ]
    models, (_, temps, thr) = api.bundle(ds)
    calls = [0, 0, 0]
    for j, (model, n) in enumerate(models):
        original = model.predict_proba

        def tracked(frame, j=j, original=original, n=n):
            assert frame.shape[1] == n
            calls[j] += len(frame)
            return original(frame)

        monkeypatch.setattr(model, "predict_proba", tracked)

    def check(batch, budget=20, compare=False):
        calls[:] = [0, 0, 0]
        response = post(batch, ds, budget=budget, compare=compare)
        assert response.status_code == 200, response.text[:150]
        data = response.json()
        rows = data["rows"]
        print(
            ds,
            len(rows),
            budget,
            calls,
            round(rows[0]["elapsed"], 3),
            sum(r["bytes"] for r in rows),
            rows[0]["used"],
            rows[0]["limit"],
        )
        times = rows[0]["predictor_ms"]
        print("predictor ms", times)
        assert 0 < sum(times) <= rows[0]["elapsed"]
        if not compare:
            assert [t > 0 for t in times] == [c > 0 for c in calls]
            assert calls == [sum(k in r["route"] for r in rows) for k in "LMH"]
        else:
            assert len(data["runs"]) == (6 if ds == "neu" else 5)
        assert sum(r["extra"] for r in rows) == rows[0]["used"] <= rows[0]["limit"]
        for r in rows:
            assert r["y"] is None
            for j, q in enumerate(r["quality"]):
                assert bool(q["p"]) == ("LMH"[j] in r["route"])
                assert q["temperature"] == temps[j]
                if ds == "ks" and q["p"]:
                    assert q["pred"] == int(q["p"][1] >= thr[j])
        return rows

    rows = check(files)
    for x, y in zip(rows, ref):
        for key in ["route", "final", "bytes", "extra", "limit"]:
            assert x[key] == y[key]
        for q, z in zip(x["quality"], y["quality"]):
            assert q["bytes"] == z["bytes"]
            if q["p"]:
                assert q["p"] == pytest.approx(z["p"])
    for b in [0, 5, 100]:
        a = check([sample("JPEG")], b)[0]
        if b == 0:
            assert a["extra"] == 0
    again = check([sample("JPEG")], 100, True)[0]
    assert (a["final"], a["route"]) == (again["final"], again["route"])


def test_capacity():
    from backend.live import slot

    with slot:
        assert post([sample()]).status_code == 429


def test_bomb(monkeypatch):
    monkeypatch.setattr(Image, "MAX_IMAGE_PIXELS", 100)
    assert post([sample()]).status_code == 422

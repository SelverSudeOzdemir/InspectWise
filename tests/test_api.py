import asyncio
from pathlib import Path
import numpy as np
import cv2
import pytest
from httpx import ASGITransport, AsyncClient
from backend import main


def request(path, file=None):
    async def send():
        async with AsyncClient(
            transport=ASGITransport(app=main.app), base_url="http://test"
        ) as c:
            if file is None:
                return await c.get("/api/" + path)
            return await c.post(
                "/api/" + path, files={"file": ("input.png", file, "image/png")}
            )

    return asyncio.run(send())


def test_bad_files():
    assert request("upload", b"fake").status_code == 422
    assert request("upload", b"x" * 4000001).status_code == 413
    assert request("results/nonexistent.csv").status_code == 404


def test_missing_model(monkeypatch):
    main.models.cache_clear()

    def missing(*args):
        raise FileNotFoundError()

    monkeypatch.setattr(main, "load", missing)
    with pytest.raises(main.HTTPException) as err:
        main.models()
    assert err.value.status_code == 503


@pytest.mark.skipif(not Path("models/42/fix").is_dir(), reason="local artifacts")
def test_inference():
    i = request("info").json()["samples"][0]
    assert request("batch?sample=-1").status_code == 404
    assert request("batch?budget=19").status_code == 422
    assert request("batch?method=unknown").status_code == 422
    assert request("batch?profile=high").status_code == 422
    a = request(f"batch?sample={i}").json()[0]
    raw = cv2.imencode(".png", np.load("data/images.npy", mmap_mode="r")[i])[
        1
    ].tobytes()
    b = request("upload?budget=20", raw).json()
    assert a["first"] == b["first"] and b["y"] is None
    assert len(a["p"]) == len(a["r"]) == 6 and abs(sum(a["p"]) - 1) < 1e-5
    assert request("upload?method=Oracle", raw).status_code == 422
    stream = request("batch?stream=true&profile=alt")
    assert stream.status_code == 200 and len(stream.text.splitlines()) == 20
    assert request("batch?profile=medium&speed=1").status_code == 200

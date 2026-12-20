import asyncio
import json
from pathlib import Path
import cv2
import numpy as np
import pandas as pd
from httpx import AsyncClient, ASGITransport
import pytest
from backend.main import app


def test_v2_routes():
    assert "/api/v2/batch" in app.openapi()["paths"]
    assert "/api/batch" in app.openapi()["paths"]


@pytest.mark.skipif(
    not Path("models/v2/ks/gain.joblib").exists(), reason="Local V2 models"
)
@pytest.mark.parametrize("ds", ["ks", "neu"])
def test_research(ds):
    async def check():
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            info = (await client.get("/api/v2/info", params={"ds": ds})).json()
            assert info["version"] == "V2"
            for method in ["V2", "seq25", info["baseline"]]:
                response = await client.get(
                    "/api/v2/batch",
                    params=dict(ds=ds, method=method, stream=True, compare=True),
                )
                assert response.status_code == 200
                rows = [json.loads(s) for s in response.text.splitlines()]
                assert len(rows) == 20
                assert (
                    sum(r["extra"] for r in rows) == rows[0]["used"] <= rows[0]["limit"]
                )
                for r in rows:
                    assert r["bytes"] == 8 + sum(
                        q["bytes"]
                        for q, k in zip(r["quality"], "LMH")
                        if k in r["route"]
                    )
                    assert (r["v1"] is not None) == (ds == "neu")
            assert (
                await client.get("/api/v2/batch", params=dict(ds=ds, budget=87))
            ).status_code == 422
            assert (
                await client.get("/api/v2/batch", params=dict(ds=ds, sample=-1))
            ).status_code == 404
            for raw, status in [
                (b"invalid", 422),
                (cv2.imencode(".png", np.ones((128, 128), np.uint8))[1].tobytes(), 200),
            ]:
                r = await client.post(
                    "/api/v2/upload",
                    params={"ds": ds},
                    files={"file": ("a.png", raw, "image/png")},
                )
                assert r.status_code == status
                if status == 200:
                    assert r.json()["y"] is None

    asyncio.run(check())


@pytest.mark.parametrize("ds", ["ks", "neu"])
def test_limits(ds):
    d = pd.read_csv(f"docs/v2/{ds}_metrics.csv")
    assert (d.used <= d.limit).all() and d.violations.sum() == 0
    assert d.query("mode=='clean' and seed==42 and method=='V2'").budget.nunique() == 9

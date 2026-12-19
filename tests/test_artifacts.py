from pathlib import Path
import hashlib, json
import pytest
import pandas as pd
import numpy as np


@pytest.mark.skipif(not Path("experiments/lock.json").exists(), reason="local training")
def test_locked_artifacts():
    from inspectwise.models.common import load

    lock = json.loads(Path("experiments/lock.json").read_text())
    for name, digest in lock["hashes"].items():
        assert hashlib.sha256(Path(name).read_bytes()).hexdigest() == digest, name
    for m in json.loads(Path("docs/results/models.json").read_text()):
        assert load(m["seed"], m["name"]).model_best == m["best"]


@pytest.mark.skipif(
    not Path("experiments/results.csv").exists(), reason="local evaluation"
)
def test_results():
    r = pd.read_csv("experiments/results.csv")
    assert (r.used <= r.limit).all()
    assert (r.violations == 0).all()
    assert set(r.budget) == {0, 5, 10, 20, 30, 40, 50, 75, 100}
    d = pd.read_csv("experiments/decisions.csv")
    for (seed, b), g in d.groupby(["seed", "budget"]):
        assert len(g) == 360 and g.id.nunique() == 360
        assert np.allclose(g[[f"p{i}" for i in range(6)]].sum(axis=1), 1)
        assert (g.g[g.picked] > 0).all()
        row = r.query(
            "mode=='clean' and method=='IGBR' and seed==@seed and budget==@b"
        ).iloc[0]
        assert row.total == (g.bytes + 4 + g.cost * g.picked).sum()
        assert row.accuracy == pytest.approx((g.final == g.y).mean())

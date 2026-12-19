import itertools, json
from pathlib import Path
import numpy as np
import pandas as pd
import pytest
from inspectwise.algorithms.policy import exact, choose, methods
from inspectwise.features.core import encode
from inspectwise.evaluation.measure import run
from inspectwise.models.common import meta


def test_exact():
    rng = np.random.default_rng(9)
    for n in range(1, 10):
        v = rng.normal(size=n)
        c = rng.integers(1, 11, n)
        for B in [0, 3, 13, c.sum()]:
            x = exact(v, c, B)
            assert c @ x <= B and not (v[x] <= 0).any()
            assert v @ x == pytest.approx(
                max(v @ w for w in itertools.product([0, 1], repeat=n) if c @ w <= B)
            )


@pytest.mark.parametrize("method", methods)
def test_accounting(method):
    p = np.eye(6)[:3] * 0.8 + 0.2 / 6
    g = np.array([-1.0, 0.0, 1.0])
    for budget in [0, 20, 100]:
        res, _, x, _, _ = run(
            42,
            np.arange(3),
            np.arange(3),
            p,
            p,
            g,
            np.array([2] * 3),
            np.array([10] * 3),
            method,
            budget,
        )
        assert res["used"] <= res["limit"]
        assert res["total"] == (
            30 if method == "High" else 6 if method == "Low" else 18 + 10 * x.sum()
        )
        if budget == 0 and method != "High":
            assert not x.any()
        if budget == 100 and method == "IGBR":
            assert x.tolist() == [False, False, True]


def test_codec_meta():
    a = np.random.default_rng(42).integers(256, size=(200, 200), dtype=np.uint8)
    b, buf, *_ = encode(a, 200, 0)
    assert np.array_equal(a, b) and len(buf) == buf.nbytes
    assert encode(a, 64, 30)[0].shape == (64, 64)
    assert not set(meta(np.eye(6), np.eye(6), 1, 2).columns) & {
        "y",
        "high",
        "target",
        "truth",
    }


@pytest.mark.skipif(not Path("data/manifest.csv").exists(), reason="local dataset")
@pytest.mark.parametrize("seed", [42, 17, 73])
def test_groups(seed):
    d = pd.read_csv("data/manifest.csv")
    assert len(d) == 1800 and d.label.value_counts().eq(300).all()
    for col in ["group", "pixels", "sha"]:
        assert d.groupby(col)[str(seed)].nunique().max() == 1
    for part, n in zip(["train", "cal", "dev", "test"], [180, 30, 30, 60]):
        assert d[d[str(seed)] == part].label.value_counts().tolist() == [n] * 6
    root = Path(f"experiments/{seed}")
    if not (root / "oof.npz").exists():
        pytest.skip("local training")
    o = np.load(root / "oof.npz")
    assert set(o["ids"]) == set(d.index[d[str(seed)] == "train"])
    for j in range(3):
        for i in range(2):
            rec = json.loads((root / f"oof{j}_{i}.json").read_text())
            a, b, c = [
                set(d.group.iloc[ix])
                for ix in [rec["train"], rec["val"], o["ids"][o["fold"] == j]]
            ]
            assert not (a & b or a & c or b & c)

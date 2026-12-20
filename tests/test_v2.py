import itertools, json
from pathlib import Path
import pandas as pd, numpy as np, pytest
from v2.policy import policy, mckp, learned, controls
from v2.data import codec, base, work
from v2.train import root


def test_mckp():
    rng = np.random.default_rng(3)
    for n in range(1, 8):
        val = rng.normal(size=(n, 2))
        cost = rng.integers(1, 10, size=(n, 2))
        for b in [0, 4, 15, 100]:
            x = mckp(val, cost, b)
            v = np.c_[np.zeros(n), val]
            c = np.c_[np.zeros(n), cost]
            assert c[np.arange(n), x].sum() <= b
            assert v[np.arange(n), x].sum() == pytest.approx(
                max(
                    v[np.arange(n), a].sum()
                    for a in itertools.product(range(3), repeat=n)
                    if c[np.arange(n), a].sum() <= b
                )
            )
    assert not mckp(-np.ones((4, 2)), np.ones((4, 2)), 100).any()


def test_stream_decisions():
    rng = np.random.default_rng(3)
    p = rng.dirichlet([1, 1], size=(10, 4))
    dec = p.argmax(2)
    cost = np.tile([1, 3, 10, 50], (10, 1))
    s = [
        {
            k: np.ones(10) * 0.8
            for k in ["fix", "pair", "weighted", "tri", "rank", "reg"]
        }
        | {"harm": np.zeros(10)}
        for _ in range(3)
    ]
    for m in learned + controls:
        for b in [0, 5, 35, 130]:
            x, both = policy(m, "pair", p, dec, cost, s, b, rng)
            assert (cost[np.arange(10), x] * (x > 0)).sum() + both.sum() * 3 <= b
            assert (x[both] == 2).all()
    x, both = policy("seq50", "pair", p, dec, cost, s, 130, rng)
    assert both.all()
    p[:, 2] = np.nan
    assert np.array_equal(policy("seq50", "pair", p, dec, cost, s, 130, rng)[0], x)


def test_codecs():
    a = np.random.default_rng(4).integers(0, 256, (630, 230), dtype=np.uint8)
    for k in "LMHP":
        b, buf, t = codec(a, k, "ks")
        assert t[0] == buf.nbytes and abs(b.shape[0] / b.shape[1] - 630 / 230) < 0.02
        if k == "P":
            assert np.array_equal(a, b)


@pytest.mark.parametrize("ds", ["neu", "ks"])
def test_oof_v2(ds):
    if not (work / (ds + "pred.npz")).exists():
        pytest.skip("requires local training")
    d = pd.read_csv(base / (ds + ".csv"))
    assert d.groupby("group").split.nunique().max() == 1
    if ds == "ks":
        assert d[d.split == "test"].y.value_counts().tolist() == [894, 110]
    d = d[d.split != "test"].reset_index(drop=True)
    o = np.load(work / (ds + "pred.npz"))
    assert np.array_equal(o["fold"] >= 0, d.split == "train")
    assert np.allclose(o["p"][:, :3].sum(2), 1, atol=1e-6)
    for j in range(3):
        for k in "LMH":
            cfg = json.loads(
                (root / ds / (k + "fold" + str(j)) / "run.json").read_text()
            )
            seen = set(d.group.iloc[cfg["train"] + cfg["val"]])
            assert seen == set(d.group[(d.split == "train") & (o["fold"] != j)])
            assert not seen.intersection(d.group[o["fold"] == j])

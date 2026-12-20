import pandas as pd, numpy as np
from sklearn.metrics import average_precision_score
from inspectwise.algorithms.policy import exact
from inspectwise.evaluation.measure import run

b = pd.read_csv("experiments/decisions.csv").query("seed==42 and budget==20")
y = b.y.values
p, r = [b[[k + str(i) for i in range(6)]].values for k in "ph"]
g = b.g.values
c = b.cost.values
d = pd.read_csv("data/manifest.csv")
res, pred, x, *_ = run(
    42, d.group.values[b.id], y, p, r, g, b.bytes.values, c, "IGBR", 20
)
assert np.array_equal(x, b.picked) and np.array_equal(pred, b.final)
t = (r.argmax(1) == y).astype(int) - (p.argmax(1) == y).astype(int)
print("42", res["accuracy"], res["total"], res["f1"])
for s in [g, b.entropy.values / c]:
    print(
        "AP", average_precision_score(t == 1, s), "top36", t[np.argsort(-s)[:36]].sum()
    )
for n in [5, 10, 20, 40]:
    ix = np.random.default_rng(42).permutation(len(t))
    print(
        n,
        sum(
            t[a][exact(g[a], c[a], int(c[a].sum() * 0.2))].sum()
            for a in np.array_split(ix, len(t) // n)
        ),
    )

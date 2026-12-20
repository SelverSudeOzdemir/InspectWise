from pathlib import Path
import pandas as pd, numpy as np, json
from sklearn.metrics import confusion_matrix
from v2.data import work, docs, base
from v2.train import root
from inspectwise.algorithms.policy import exact


def append_v1():
    v1 = (
        pd.read_csv("experiments/decisions.csv")
        .query("seed==42 and budget==20")
        .reset_index(drop=True)
    )
    log = (
        pd.read_csv(work / "neu_decisions.csv")
        .query("method=='V2'")
        .reset_index(drop=True)
    )
    ids = pd.read_csv(base / "neu.csv").query("split=='test'").index
    assert np.array_equal(ids, v1.id)
    c = np.load(base / "neuH1.npz")["stats"][:, 0].astype(int)
    rows = []
    for b in [0, 5, 10, 20, 30, 40, 50, 75, 100]:
        chosen = np.zeros(len(ids), bool)
        limit = 0
        for _, batch in log.groupby("block"):
            i = batch.index
            B = int(c[i].sum() * b // 100)
            limit += B
            chosen[i] = exact(v1.g.values[i], v1.cost.values[i], B)
        pred = np.where(chosen, v1.high, v1.pred)
        cm = confusion_matrix(v1.y, pred)
        total = (v1.bytes + 4 + v1.cost * chosen).sum()
        rows.append(
            dict(
                budget=b,
                limit=limit,
                bytes=total,
                avg=total / len(ids),
                accuracy=(pred == v1.y).mean(),
                macro=(2 * cm.diagonal() / (cm.sum(0) + cm.sum(1))).mean(),
                saving=1 - total / c.sum(),
                harm=((v1.pred == v1.y) & (pred != v1.y)).sum(),
                fix=((v1.pred != v1.y) & (pred == v1.y)).sum(),
            )
        )
    pd.DataFrame(rows).to_csv(docs / "v1_matched.csv", index=False)


def analyze(ds):
    raw = pd.read_csv(work / (ds + "_rows.csv"))
    assert not (raw.used > raw.limit).any() and not raw.violations.any()
    mean = (
        raw.drop(columns=["rep"])
        .groupby(["ds", "mode", "seed", "method", "budget"], as_index=False)
        .mean()
    )
    mean.to_csv(docs / (ds + "_metrics.csv"), index=False)
    mean.to_json(docs / (ds + "_metrics.json"), orient="records")
    d = pd.read_csv(work / (ds + "_decisions.csv"))
    ref = json.load(open(docs / (ds + "_choice.json")))["baseline"]
    v = d[d.method == "V2"].sort_values("id")
    ctrl = d[d.method == ref].sort_values("id")
    assert np.array_equal(v.block, ctrl.block) and np.array_equal(v.y, ctrl.y)
    p = v.pred.values
    q = ctrl.pred.values
    y = v.y.values
    blocks = v.block.values
    classes = np.unique(y)
    n = blocks.max() + 1
    counts = np.array([np.bincount(blocks, weights=(y == i)) for i in classes]).T
    diff = (p == y).astype(int) - (q == y).astype(int)
    errors = np.array([np.bincount(blocks, weights=(y == i) * diff) for i in classes]).T
    rng = np.random.default_rng(42)
    ix = rng.integers(n, size=(10000, n))

    def measure(h, c):
        return (h / c).mean(-1) if ds == "ks" else h.sum(-1) / c.sum(-1)

    estimate = measure(errors.sum(0), counts.sum(0))
    boot = measure(errors[ix].sum(1), counts[ix].sum(1))
    perm = measure(rng.choice([-1, 1], size=(10000, n)) @ errors, counts.sum(0))
    report = dict(
        ds=ds,
        ref=ref,
        blocks=int(n),
        effect=estimate,
        lower=np.nanquantile(boot, 0.025),
        upper=np.nanquantile(boot, 0.975),
        p=(1 + sum(abs(perm) >= abs(estimate) - 1e-12)) / 10001,
        onlyV2=int((diff > 0).sum()),
        onlyRef=int((diff < 0).sum()),
        cm=confusion_matrix(y, p).tolist(),
        refCM=confusion_matrix(y, q).tolist(),
        rows=len(raw),
    )
    (docs / (ds + "_stats.json")).write_text(json.dumps(report))
    print(report)
    for k in ["cal", "ranking"]:
        (docs / (ds + "_" + k + ".csv")).write_bytes(
            (work / (ds + k + ".csv")).read_bytes()
        )
    rec = []
    for file in (root / ds).glob("*/run.json"):
        entry = json.loads(file.read_text())
        rec.append({k: v for k, v in entry.items() if k not in ["train", "val"]})
    (docs / (ds + "_models.json")).write_text(json.dumps(rec))
    data = mean.query("mode=='clean' and seed==42").copy()
    data = data[
        data.method.isin(
            [
                "V2",
                ref,
                "Low",
                "Medium",
                "JPEG",
                "PNG",
                "pair",
                "reg",
                "tri",
                "greedy",
                "multiEntropy",
                "cascade",
                "entropy/B",
                "seq25",
                "seq50",
            ]
        )
    ]
    metric = "balanced" if ds == "ks" else "accuracy"
    data = data.sort_values(["bytes", metric], ascending=[True, False])
    data[data[metric] > data[metric].cummax().shift(fill_value=-1)].to_csv(
        docs / (ds + "_pareto.csv"), index=False
    )


if __name__ == "__main__":
    import sys

    if sys.argv[1] == "neu":
        append_v1()
    analyze(sys.argv[1])

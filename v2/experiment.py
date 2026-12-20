import json, time, joblib, sys
import pandas as pd, numpy as np
from sklearn.metrics import average_precision_score, roc_auc_score, log_loss
from v2.train import frame, root, work, docs, load_data, TabularPredictor, clock
from v2.gain import edges, inputs, predict, decide, transform, fit_gain
from v2.policy import controls, learned, direct, others, policy
from functools import lru_cache

config = json.load(open("configs/v2/final_evaluation_protocol.json"))


@lru_cache
def bundle(ds):
    folder = root / ds
    return [
        (
            TabularPredictor.load(str(folder / k)),
            json.loads((folder / k / "run.json").read_text())["n"],
        )
        for k in "LMH"
    ], joblib.load(folder / "gain.joblib")


def compute(ds, X, stats, raw=None, variant="normal"):
    models, (m, T, thresholds) = bundle(ds)
    if raw is None:
        probs = []
        for i, x in enumerate(X):
            model, n = models[min(2, i)]
            if variant == "RF":
                model = joblib.load(root / ds / ("LMH"[min(2, i)] + ".joblib"))
                probs.append(model.predict_proba(x[:, :n]))
            else:
                probs.append(model.predict_proba(frame(x, n)).values)
        raw = np.stack(probs, axis=1)
    raw = raw / raw.sum(axis=2, keepdims=True)
    p = (
        np.stack([transform(raw[:, j], T[j]) for j in range(4)], axis=1)
        if variant != "noCalibration"
        else raw
    )
    dec = np.stack(
        [
            decide(p[:, j], thresholds[j] if variant != "noCalibration" else 0.5)
            for j in range(4)
        ],
        axis=1,
    )
    c = stats[:, :, 0].astype(int)
    scores = [predict(m, inputs(p[:, i], X[i], c, i, j)) for i, j in edges]
    return p, dec, c, scores, stats


def batches(groups, size, seed):
    rng = np.random.default_rng(seed)
    parts = []
    for g in rng.permutation(np.unique(groups)):
        ids = np.flatnonzero(groups == g)
        if not parts or len(parts[-1]) + len(ids) > size:
            parts.append([])
        parts[-1].extend(ids)
    return [np.array(a) for a in parts]


def simulate(ds, data, y, parts, method, budget, selected="pair", seed=42):
    p, dec, c, scores, stats = data
    n = len(p)
    rng = np.random.default_rng(seed)
    x = np.zeros(n, int)
    both = np.zeros(n, bool)
    blocks = np.zeros(n, int)
    limit = 0
    used = 0
    adaptive = method not in direct
    start = clock()
    for j, ix in enumerate(parts):
        B = int(c[ix, 2].sum() * budget // 100)
        x[ix], both[ix] = policy(
            method,
            selected,
            p[ix],
            dec[ix],
            c[ix],
            [{k: v[ix] for k, v in z.items()} for z in scores],
            B,
            rng,
            y[ix] if method == "oracle" else None,
        )
        cost = (
            np.where(x[ix] > 0, c[ix, x[ix].clip(max=3)], 0) + both[ix] * c[ix, 1]
            if adaptive
            else np.zeros(len(ix))
        )
        assert cost.sum() <= B and (x[ix][both[ix]] == 2).all()
        blocks[ix] = j
        limit += B
        used += int(cost.sum())
    ms = 1000 * (clock() - start)
    idx = np.arange(n)
    total = (
        int(c[:, 0].sum() + 8 * n + used)
        if adaptive
        else int(stats[:, 0, 4].sum() if method == "Source" else c[:, x[0]].sum())
    )
    final = x.clip(max=3)
    a = dec[idx, final]
    v = p[idx, final]
    classes = p.shape[-1]
    cm = np.bincount(classes * y + a, minlength=classes**2).reshape(classes, classes)
    recall = cm.diagonal() / cm.sum(1).clip(1)
    f1 = 2 * cm.diagonal() / (cm.sum(0) + cm.sum(1)).clip(1)
    first = dec[:, 0]
    conf = v.max(1)
    bins = (conf * 10).astype(int).clip(max=9)
    correct = a == y
    row = dict(
        ds=ds,
        method=method,
        budget=budget,
        accuracy=correct.mean(),
        balanced=recall.mean(),
        macro=f1.mean(),
        recall=recall[1] if classes == 2 else None,
        bytes=total,
        avg=total / n,
        used=used,
        limit=limit,
        saving=1 - total / c[:, 2].sum(),
        vsPNG=1 - total / c[:, 3].sum(),
        vsSource=1 - total / stats[:, 0, 4].sum(),
        violations=0,
        rate=(x > 0).mean() * adaptive,
        fix=((first != y) & correct).sum() * adaptive,
        harm=((first == y) & ~correct).sum() * adaptive,
        L=(x == 0).sum(),
        M=(x == 1).sum(),
        H=(x >= 2).sum(),
        MH=both.sum(),
        policy_ms=ms,
        loss=-np.log(v[idx, y].clip(1e-12)).mean(),
        brier=((v - np.eye(classes)[y]) ** 2).sum(1).mean(),
        ece=np.abs(np.bincount(bins, weights=conf - correct)).sum() / n,
        **{f"ms_{s}": total * 0.008 / s for s in config["Mbps"]},
    )
    if classes == 2:
        row.update(
            fn=cm[1, 0],
            fp=cm[0, 1],
            fnr=1 - recall[1],
            ap=average_precision_score(y, v[:, 1]),
            auc=roc_auc_score(y, v[:, 1]),
            **{f"cost{k}": (k * cm[1, 0] + cm[0, 1]) / n for k in [1, 5, 10]},
        )
    for k in range(classes):
        row[f"r{k}"] = recall[k]
        row[f"f{k}"] = f1[k]
    return row, dict(pred=a, action=x, both=both, block=blocks)


def develop(ds):
    if not (root / ds / "gain.joblib").exists():
        fit_gain(ds)
    d, X, st = load_data(ds)
    ix = np.flatnonzero(d.split == "dev")
    data = compute(
        ds, [a[ix] for a in X], st[ix], np.load(work / (ds + "pred.npz"))["p"][ix]
    )
    rows = []
    for size in [20, 5, 10, 40]:
        parts = batches(d.group.values[ix], size, 42)
        for method in (
            controls + learned
            if size == 20
            else ["multiEntropy", "pair", "seq50", "hybrid"]
        ):
            for b in [5, 10, 20, 30, 40] if size == 20 else [20]:
                row, _ = simulate(ds, data, d.y.values[ix], parts, method, b)
                rows.append(dict(size=size, **row))
    df = pd.DataFrame(rows)
    df.to_csv(docs / (ds + "_dev.csv"), index=False)
    order = ["balanced" if ds == "ks" else "accuracy", "macro", "bytes"]

    def best(names):
        z = (
            df[(df["size"] == 20) & df.method.isin(names)]
            .groupby("method")[order]
            .mean()
        )
        return z.sort_values(
            order, ascending=[False, False, True], kind="stable"
        ).index[0]

    chosen = dict(method=best(learned), baseline=best(controls))
    print(ds, chosen, flush=True)
    (docs / (ds + "_choice.json")).write_text(json.dumps(chosen))


if __name__ == "__main__":
    develop(sys.argv[1])

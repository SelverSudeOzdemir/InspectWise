import joblib, numpy as np
from sklearn.ensemble import ExtraTreesClassifier, ExtraTreesRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import average_precision_score, balanced_accuracy_score, log_loss
from scipy.special import softmax
from scipy.optimize import minimize_scalar
from v2.train import root, work, load_data

edges = [(0, 1), (0, 2), (1, 2)]


def entropy(p):
    return -(p * np.log(p.clip(1e-12))).sum(1) / np.log(p.shape[1])


def transform(p, T):
    return softmax(np.log(p.clip(1e-12)) / T, axis=1)


def decide(p, thr):
    return (p[:, 1] >= thr).astype(int) if p.shape[1] == 2 else p.argmax(1)


def inputs(p, x, c, i, j):
    s = np.sort(p)
    return np.column_stack(
        [
            p,
            entropy(p),
            s[:, -1] - s[:, -2],
            p.argmax(1),
            x[:, :8],
            x[:, 110:120],
            np.log1p(c[:, i]),
            np.log1p(c[:, j]),
            np.full(len(p), i),
            np.full(len(p), j),
        ]
    )


def event(model, x, k):
    if k not in model.classes_:
        return np.zeros(len(x))
    return model.predict_proba(x)[:, list(model.classes_).index(k)]


def learn(x, t):
    args = dict(n_estimators=100, random_state=42, n_jobs=2, min_samples_leaf=5)
    tri = ExtraTreesClassifier(**args).fit(x, t)
    weighted = ExtraTreesClassifier(**args, class_weight="balanced").fit(x, t)
    reg = ExtraTreesRegressor(**args).fit(x, t)
    pair = [ExtraTreesClassifier(**args).fit(x, t == k) for k in [1, -1]]
    scale = StandardScaler().fit(x)
    a = scale.transform(x)
    rng = np.random.default_rng(42)
    u, v = rng.integers(0, len(t), size=(2, 40000))
    ok = t[u] > t[v]
    diff = a[u[ok]] - a[v[ok]]
    rank = (
        LogisticRegression(fit_intercept=False, C=0.05).fit(
            np.r_[diff, -diff], np.repeat([1, 0], len(diff))
        )
        if len(diff)
        else None
    )
    return dict(tri=tri, weighted=weighted, reg=reg, pair=pair, rank=rank, scale=scale)


def predict(m, z):
    f = event(m["pair"][0], z, True)
    h = event(m["pair"][1], z, True)
    scores = {"pair": f - h, "fix": f, "harm": h, "reg": m["reg"].predict(z)}
    for k in ["tri", "weighted"]:
        prob = m[k].predict_proba(z)
        scores[k] = prob @ m[k].classes_
    scores["rank"] = (
        m["rank"].predict_proba(m["scale"].transform(z))[:, 1]
        if m["rank"]
        else np.zeros(len(z))
    )
    return scores


def fit_gain(ds):
    d, X, st = load_data(ds)
    p = np.load(work / (ds + "pred.npz"))["p"]
    y = d.y.values
    tr, cal, dev = [np.where(d.split == k)[0] for k in ("train", "cal", "dev")]
    T = []
    thresholds = []
    report = []
    for j in range(4):
        a = p[cal, j]
        temp = minimize_scalar(
            lambda t: log_loss(y[cal], transform(a, t)),
            bounds=(0.35, 4),
            method="bounded",
        ).x
        T.append(temp)
        p[:, j] = transform(p[:, j], temp)
        thresholds.append(
            max(
                np.linspace(0.05, 0.95, 37),
                key=lambda t: balanced_accuracy_score(y[cal], decide(p[cal, j], t)),
            )
            if ds == "ks"
            else 0.5
        )
        report.append(
            [
                temp,
                thresholds[-1],
                log_loss(y[cal], a),
                log_loss(y[cal], p[cal, j]),
                p[tr, j].max(1).mean(),
                p[dev, j].max(1).mean(),
            ]
        )
    rows = []
    targets = []
    for i, j in edges:
        x = inputs(p[:, i], X[i], st[:, :, 0], i, j)
        t = (decide(p[:, j], thresholds[j]) == y).astype(int) - (
            decide(p[:, i], thresholds[i]) == y
        ).astype(int)
        rows.append(x)
        targets.append(t)
    m = learn(np.vstack([x[tr] for x in rows]), np.hstack([t[tr] for t in targets]))
    benchmarks = []
    for edge, (x, t) in enumerate(zip(rows, targets)):
        for name, s in predict(m, x[dev]).items():
            actual = t[dev] == (-1 if name == "harm" else 1)
            top = actual[np.argsort(-s)[: len(dev) // 5]].sum()
            benchmarks.append(
                dict(
                    edge=edge,
                    model=name,
                    fix=int((t[tr] == 1).sum()),
                    harm=int((t[tr] == -1).sum()),
                    events=int(actual.sum()),
                    ap=average_precision_score(actual, s) if actual.any() else None,
                    precision=top / (len(dev) // 5),
                    recall=top / max(1, actual.sum()),
                )
            )
    import pandas as pd

    pd.DataFrame(benchmarks).to_csv(work / (ds + "ranking.csv"), index=False)
    pd.DataFrame(
        report, columns=["T", "threshold", "before", "after", "oof_conf", "dev_conf"]
    ).iloc[:3].to_csv(work / (ds + "cal.csv"), index=False)
    joblib.dump((m, T, thresholds), root / ds / "gain.joblib")


if __name__ == "__main__":
    import sys

    fit_gain(sys.argv[1])

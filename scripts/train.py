import json, time, psutil, random
from pathlib import Path
from sklearn.model_selection import StratifiedGroupKFold, GroupShuffleSplit
from sklearn.metrics import classification_report, mean_squared_error
from inspectwise.models.common import *

d = pd.read_csv("data/manifest.csv")
y = pd.Categorical(d.label).codes.astype(int)
groups = d.group.values
X = [np.load("data/" + n + ".npy") for n in ("low", "high")]
l, h = [pd.read_csv("data/" + n + ".csv").bytes.values for n in ("low", "high")]


def target(ix, p, r):
    return (r.argmax(1) == y[ix]).astype(int) - (p.argmax(1) == y[ix]).astype(int)


def fit(name, x, t, ix, kind="multiclass"):
    file = out / (name + ".json")
    if file.exists():
        return load(seed, name)
    random.seed(seed)
    np.random.seed(seed)
    for a, b in GroupShuffleSplit(500, test_size=0.2, random_state=seed).split(
        x, groups=groups[ix]
    ):
        if kind == "regression" or len(set(t[a])) == len(set(t[b])) == len(set(t)):
            break
    else:
        raise ValueError((name, np.unique(t, return_counts=True)))
    params = {
        "RF": {"n_estimators": 100},
        "XT": {"n_estimators": 100},
        "CAT": {"iterations": 100},
        "GBM": {"num_boost_round": 100},
        "XGB": {"n_estimators": 100},
    }
    if name in ["low", "high", "reg"]:
        params["GBM"] = [params["GBM"], {"num_boost_round": 150, "num_leaves": 12}]
    proc = psutil.Process()
    start = time.perf_counter()
    cpu = sum(proc.cpu_times()[:2])
    m = TabularPredictor(
        label="target",
        problem_type=kind,
        eval_metric="mean_squared_error" if kind == "regression" else "log_loss",
        path=f"models/{seed}/{name}",
        verbosity=1,
    ).fit(
        x.iloc[a].assign(target=t[a]),
        tuning_data=x.iloc[b].assign(target=t[b]),
        hyperparameters=params,
        num_cpus=2,
        num_gpus=0,
        fit_strategy="sequential",
    )
    elapsed = time.perf_counter() - start
    usage = sum(proc.cpu_times()[:2]) - cpu
    start = time.perf_counter()
    pred = m.predict(x.iloc[b])
    report = dict(
        seed=seed,
        name=name,
        fit=elapsed,
        cpu=usage,
        rss=proc.memory_info().rss,
        ms=1000 * (time.perf_counter() - start) / len(b),
        size=sum(f.stat().st_size for f in Path(m.path).rglob("*") if f.is_file()),
        params=params,
        train=ix[a].tolist(),
        val=ix[b].tolist(),
        best=m.model_best,
        board=m.leaderboard(silent=True).to_dict("records"),
        validation=classification_report(t[b], pred, output_dict=True, zero_division=0)
        if kind != "regression"
        else mean_squared_error(t[b], pred),
    )
    file.write_text(json.dumps(report, default=str))
    print(seed, name, elapsed, m.model_best, flush=True)
    return m


for seed in (42, 17, 73):
    out = Path(f"experiments/{seed}")
    out.mkdir(exist_ok=True)
    tr, dev = [np.where(d[str(seed)] == k)[0] for k in ("train", "dev")]
    P = np.zeros((2, len(y), 6))
    fold = np.full(len(y), -1)
    for j, (a, b) in enumerate(
        StratifiedGroupKFold(3, shuffle=True, random_state=seed).split(
            tr, y[tr], groups[tr]
        )
    ):
        fold[tr[b]] = j
        for i, x in enumerate(X):
            m = fit(f"oof{j}_{i}", frame(x[tr[a]]), y[tr[a]], tr[a])
            P[i, tr[b]] = m.predict_proba(frame(x[tr[b]]))
    for i, x in enumerate(X):
        m = fit(["low", "high"][i], frame(x[tr]), y[tr], tr)
        P[i, dev] = m.predict_proba(frame(x[dev]))

    def matrices(ix):
        return meta(P[0, ix], X[0][ix], l[ix], h[ix]), target(ix, *P[:, ix])

    z, t = matrices(tr)
    u, v = matrices(dev)
    np.savez(out / "oof.npz", ids=tr, fold=fold[tr], p=P[:, tr], target=t)
    print(
        seed,
        np.unique(t, return_counts=True),
        np.unique(v, return_counts=True),
        flush=True,
    )
    scores = {}
    for key in ["reg", "tri", "pair", "noTexture", "noProb", "noCost"]:
        if key in ["tri", "pair"] and min([(t == c).sum() for c in [1, -1]]) < 2:
            continue
        if key == "pair":
            model = [
                fit(n, z, (t == c).astype(int), tr, "binary")
                for n, c in [("fix", 1), ("harm", -1)]
            ]
        else:
            model = fit(
                key,
                subset(z, key),
                t,
                tr,
                "multiclass" if key == "tri" else "regression",
            )
        scores[key] = mean_squared_error(v, gain(model, subset(u, key), key))
    best = min([k for k in scores if k in ["reg", "tri", "pair"]], key=scores.get)
    (out / "selection.json").write_text(
        json.dumps(dict(best=best, scores=scores, zero=float(np.mean(v**2))))
    )

seed = 42
out = Path("experiments/42")
o = np.load(out / "oof.npz")
tr = o["ids"]
t = o["target"]
z = meta(o["p"][0], X[0][tr], l[tr], h[tr])
for k in ("noTexture", "noCost", "noProb"):
    for n, c in [("fix", 1), ("harm", -1)]:
        fit(k + n, subset(z, k), (t == c).astype(int), tr, "binary")

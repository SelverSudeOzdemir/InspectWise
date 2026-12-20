import json, joblib, time
from pathlib import Path
import pandas as pd, numpy as np
from autogluon.tabular import TabularPredictor
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.metrics import balanced_accuracy_score, log_loss
from v2.data import base, work, docs, clock

root = Path("models/v2")


def frame(x, n):
    return pd.DataFrame(x[:, :n], columns=["x" + str(i) for i in range(n)])


def load_data(ds, test=False):
    arr = [np.load(base / f"{ds}{k}{int(test)}.npz") for k in "LMHP"]
    ids = arr[0]["ids"]
    assert all(np.array_equal(a["ids"], ids) for a in arr)
    d = pd.read_csv(base / f"{ds}.csv").iloc[ids].reset_index(drop=True)
    return d, [a["X"] for a in arr], np.stack([a["stats"] for a in arr], axis=1)


def fit(ds, k, x, y, groups, idx, name):
    dst = root / ds / name
    meta = dst / "run.json"
    if meta.exists():
        return TabularPredictor.load(str(dst)), json.loads(meta.read_text())
    t = clock()
    a, b = next(
        StratifiedGroupKFold(5, shuffle=True, random_state=42).split(
            idx, y[idx], groups[idx]
        )
    )
    a, b = idx[a], idx[b]
    trials = []
    for n in [110, 156, 202, x.shape[1]]:
        clf = ExtraTreesClassifier(
            n_estimators=80, n_jobs=2, class_weight="balanced", random_state=42
        ).fit(x[a, :n], y[a])
        p = clf.predict_proba(x[b, :n])
        trials.append(
            [n, balanced_accuracy_score(y[b], p.argmax(1)), log_loss(y[b], p)]
        )
    n = max(trials, key=lambda v: (v[1], -v[2]))[0]
    h = {
        "RF": [
            {"n_estimators": 140},
            {"class_weight": "balanced", "n_estimators": 140},
        ],
        "XT": {"n_estimators": 140},
        "GBM": [{"num_boost_round": 90}, {"num_boost_round": 130, "num_leaves": 12}],
        "CAT": {"iterations": 100},
        "XGB": {"n_estimators": 100},
    }
    if "fold" in name:
        h = {
            "RF": h["RF"][0],
            "XT": h["XT"],
            "GBM": h["GBM"][0],
            "CAT": h["CAT"],
            "XGB": h["XGB"],
        }
    m = TabularPredictor(
        label="target", path=str(dst), eval_metric="log_loss", verbosity=1
    ).fit(
        frame(x[a], n).assign(target=y[a]),
        tuning_data=frame(x[b], n).assign(target=y[b]),
        num_cpus=2,
        num_gpus=0,
        fit_strategy="sequential",
        hyperparameters=h,
        calibrate=False,
    )
    board = m.leaderboard(silent=True).to_dict("records")
    best = m.model_best
    info = m.info()["model_info"][best]
    weights = info.get("children_info", {})
    weights = [c.get("model_weights", {}) for c in weights.values()]
    if "fold" not in name:
        m.refit_full(model="best", set_best_to_refit_full=True, num_cpus=2, num_gpus=0)
    rec = dict(
        ds=ds,
        name=name,
        n=n,
        train=a.tolist(),
        val=b.tolist(),
        pilot=trials,
        fit=clock() - t,
        board=board,
        weights=weights,
        best=m.model_best,
        params=h,
        size=sum(f.stat().st_size for f in dst.rglob("*") if f.is_file()),
    )
    meta.write_text(json.dumps(rec, default=str))
    print(ds, name, n, rec["fit"], m.model_best, flush=True)
    return m, rec


def train(ds):
    d, X, stats = load_data(ds)
    y = d.y.values
    groups = d.group.values
    tr = np.where(d.split == "train")[0]
    rest = np.where(d.split != "train")[0]
    pred = np.zeros((len(d), 4, len(set(y))))
    fold = np.full(len(d), -1)
    for j, (a, b) in enumerate(
        StratifiedGroupKFold(3, shuffle=True, random_state=42).split(
            tr, y[tr], groups[tr]
        )
    ):
        fold[tr[b]] = j
        for i, k in enumerate("LMH"):
            m, rec = fit(ds, k, X[i], y, groups, tr[a], k + "fold" + str(j))
            pred[tr[b], i] = m.predict_proba(frame(X[i][tr[b]], rec["n"]))
    for i, k in enumerate("LMH"):
        m, rec = fit(ds, k, X[i], y, groups, tr, k)
        pred[rest, i] = m.predict_proba(frame(X[i][rest], rec["n"]))
        if k == "H":
            pred[rest, 3] = m.predict_proba(frame(X[3][rest], rec["n"]))
        rf = RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=2).fit(
            X[i][tr, : rec["n"]], y[tr]
        )
        joblib.dump(rf, root / ds / (k + ".joblib"))
    np.savez(work / (ds + "pred.npz"), p=pred, fold=fold)


if __name__ == "__main__":
    for ds in ["neu", "ks"]:
        while not (base / f"{ds}P0.npz").exists():
            time.sleep(2)
        train(ds)

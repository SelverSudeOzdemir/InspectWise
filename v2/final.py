import json, sys, hashlib
import numpy as np, pandas as pd
from pathlib import Path
from v2.experiment import *
from v2.data import cache, base, read, codec, vector, cv, sha


def lock():
    items = [
        *Path("v2").glob("*.py"),
        *Path("configs/v2").glob("*.json"),
        *docs.glob("*_choice.json"),
        *base.glob("*.csv"),
        *base.glob("*0.npz"),
        *root.rglob("*"),
        base / "ks.zip",
        Path("data/neu.zip"),
    ]
    hashes = {
        str(p): hashlib.file_digest(p.open("rb"), "sha256").hexdigest()
        for p in items
        if p.is_file()
    }
    f = docs / "lock.json"
    if f.exists():
        assert json.loads(f.read_text()) == hashes
    else:
        f.write_text(json.dumps(hashes, indent=1, sort_keys=True))
    print("LOCK", sha(f.read_bytes()), flush=True)


def perturbed(ds, d, mode, X, st):
    path = work / f"{ds}_{mode}.npz"
    if path.exists():
        z = np.load(path)
        return list(z["X"]), z["stats"]
    rng = np.random.default_rng(42)
    Y = [a.copy() for a in X]
    costs = st.copy()
    for idx, name in enumerate(d.file):
        a, _ = read(ds, name)
        if mode == "noise":
            a = a + rng.normal(0, 10, a.shape)
        if mode == "motion":
            kernel = np.zeros((9, 9))
            kernel[4] = 1 / 9
            a = cv.filter2D(a, -1, kernel)
        if mode == "blur":
            a = cv.GaussianBlur(a, (7, 7), 1)
        if mode == "contrast":
            a = 128 + 0.7 * (a.astype(float) - 128)
        if mode == "dark":
            a = a.astype(float) - 20
        if mode == "bright":
            a = a.astype(float) + 20
        a = np.clip(a, 0, 255).astype("uint8")
        for i, k in enumerate("LMH" if mode not in ["q", "alt"] else [mode]):
            b, _, times = codec(a, k, ds)
            t = clock()
            Y[i][idx] = vector(b)
            costs[idx, i, :4] = times + [1000 * (clock() - t)]
    np.savez(path, X=Y, stats=costs)
    return Y, costs


def evaluate(ds):
    choice = json.loads((docs / (ds + "_choice.json")).read_text())
    selected = choice["method"]
    cache(ds, True)
    d, X, st = load_data(ds, True)
    rows = []
    logs = []
    timing = []
    for mode in [
        "clean",
        "RF",
        "noCalibration",
        "shift",
        "q",
        "alt",
        "motion",
        "blur",
        "bright",
        "dark",
        "contrast",
        "noise",
    ]:
        ix = np.arange(len(d))
        if mode == "shift":
            ix = np.setdiff1d(ix, np.where(d.y == 0)[0][::2])
        lab = d.y.values[ix]
        if mode in ["clean", "RF", "noCalibration", "shift"]:
            Z, c = [a[ix] for a in X], st[ix]
        else:
            Z, c = perturbed(ds, d, mode, X, st)
        t = clock()
        data = compute(ds, Z, c, variant=mode)
        timing.append(
            dict(
                ds=ds,
                mode=mode,
                allModelMs=(clock() - t) * 1000 / len(ix),
                encodeMs=c[:, :3, 1].sum() / len(ix),
                decodeMs=c[:, :3, 2].sum() / len(ix),
                featureMs=c[:, :3, 3].sum() / len(ix),
            )
        )
        for seed in [42, 17, 73] if mode == "clean" else [42]:
            parts = batches(d.group.values[ix], 20, seed)
            methods = (
                direct + controls + learned + others + ["V2"]
                if mode == "clean" and seed == 42
                else ["V2", choice["baseline"], "Low", "JPEG"]
            )
            if mode in ["RF", "noCalibration"]:
                methods = [mode, "Low", "JPEG"]
            for method in dict.fromkeys(methods):
                if mode == "clean" and method in ["RF", "noCalibration"]:
                    continue
                for b in config["budgets"] if mode == "clean" else [20]:
                    for rep in range(10 if method == "random" else 1):
                        row, log = simulate(
                            ds, data, lab, parts, method, b, selected, seed + rep
                        )
                        rows.append(dict(mode=mode, seed=seed, rep=rep, **row))
                        if b == 20 and seed == 42 and not rep and mode == "clean":
                            logs.append(
                                pd.DataFrame(dict(method=method, id=ix, y=lab, **log))
                            )
        pd.DataFrame(rows).to_csv(work / (ds + "_rows.csv"), index=False)
        pd.concat(logs).to_csv(work / (ds + "_decisions.csv"), index=False)
        pd.DataFrame(timing).to_csv(docs / (ds + "_times.csv"), index=False)
        print(ds, mode, flush=True)


if __name__ == "__main__":
    lock()
    for ds in ["neu", "ks"]:
        assert (docs / (ds + "_choice.json")).is_file()
        evaluate(ds)

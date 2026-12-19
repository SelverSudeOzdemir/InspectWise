import json, hashlib, time
from pathlib import Path
from scipy.special import softmax
from scipy.optimize import minimize_scalar
from sklearn.metrics import log_loss
from sklearn.ensemble import RandomForestClassifier
from inspectwise.models.common import *
from inspectwise.features.core import encode, features, cv
from inspectwise.algorithms.policy import methods, budgets
from inspectwise.evaluation.measure import run, metrics

out = Path("experiments")
d = pd.read_csv("data/manifest.csv")
y = pd.Categorical(d.label).codes.astype(int)
L, H = [np.load("data/" + k + ".npy") for k in ["low", "high"]]
dl, dh = [pd.read_csv("data/" + k + ".csv") for k in ["low", "high"]]
seeds = [42, 17, 73]
selection = {
    s: json.loads((out / str(s) / "selection.json").read_text()) for s in seeds
}


def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()


files = [
    Path("data/manifest.csv"),
    Path("docs/experimental_protocol.md"),
    *Path("inspectwise").rglob("*.py"),
    Path("scripts/train.py"),
    Path("scripts/evaluate.py"),
    Path("scripts/profile_test.py"),
    *[p for p in Path("models").rglob("*") if p.is_file()],
    *Path("data").glob("*.csv"),
    *Path("data").glob("*.npy"),
]
lock = dict(
    selection=selection,
    budgets=budgets,
    seed=seeds,
    H1="42 IGBR - Entropy/B @20 accuracy",
    H2="IGBR - Entropy KP",
    H3="Gain/B - Gain",
    hashes={str(f): digest(f) for f in sorted(files)},
)
f = out / "lock.json"
if f.exists():
    assert json.loads(f.read_text()) == json.loads(json.dumps(lock))
else:
    f.write_text(json.dumps(lock, indent=2))
print("LOCK", digest(f), flush=True)
rows = []
cal = []
details = []
intervals = []
classic = []


def temperature(p, t):
    return softmax(np.log(p.clip(1e-12)) / t, axis=1)


def changed(ix, mode):
    rng = np.random.default_rng(42)
    xs = []
    zs = []
    size = []
    timing = []
    for a in np.load("data/images.npy")[ix]:
        n, q = {"jpeg": (64, 15), "size": (96, 30), "alt": (96, 40)}.get(mode, (64, 30))
        if mode == "noise":
            a = a.astype(float) + rng.normal(0, 10, a.shape)
        if mode == "contrast":
            a = a * 0.8
        if mode == "bright":
            a = a.astype(float) + 15
        if mode == "blur":
            a = cv.GaussianBlur(a, (7, 7), 1)
        a = np.clip(a, 0, 255).astype("uint8")
        b, l, e, _ = encode(a, n, q)
        _, h, u, _ = encode(a, 200, 0)
        xs.append(features(b))
        zs.append(features(a))
        size.append([len(l), len(h)])
        timing.append(e + u)
    return np.array(xs), np.array(zs), *np.array(size).T, np.sum(timing), q


for seed in seeds:
    key = selection[seed]["best"]
    low, high = load(seed, "low"), load(seed, "high")
    gm = [load(seed, k) for k in ("fix", "harm")] if key == "pair" else load(seed, key)
    tr, ca, test = [np.where(d[str(seed)] == k)[0] for k in ("train", "cal", "test")]
    ts = []
    for model, x, name in [(low, L, "low"), (high, H, "high")]:
        cp = model.predict_proba(frame(x[ca])).values
        temp = minimize_scalar(
            lambda t: log_loss(y[ca], temperature(cp, t)),
            bounds=(0.25, 4),
            method="bounded",
        ).x
        ts.append(temp)
        rf = RandomForestClassifier(n_estimators=200, random_state=seed, n_jobs=2).fit(
            x[tr], y[tr]
        )
        classic.append(
            dict(seed=seed, profile=name, **metrics(y[test], rf.predict(x[test])))
        )
    modes = ["clean"] + (
        ["jpeg", "size", "alt", "noise", "contrast", "bright", "blur"]
        + [f"shift{i}" for i in range(6)]
        if seed == 42
        else []
    )
    for mode in modes:
        ix = test
        if mode.startswith("shift"):
            ix = np.setdiff1d(test, test[y[test] == int(mode[-1])][::2])
        if mode == "clean" or mode.startswith("shift"):
            x, z, l, h, enc, q = (
                L[ix],
                H[ix],
                dl.bytes.values[ix],
                dh.bytes.values[ix],
                (dl.encode_ms + dh.encode_ms).values[ix].sum(),
                30,
            )
        else:
            x, z, l, h, enc, q = changed(ix, mode)
        t = time.perf_counter()
        p = low.predict_proba(frame(x)).values
        t1 = time.perf_counter()
        r = high.predict_proba(frame(z)).values
        t2 = time.perf_counter()
        data = meta(p, x, l, h, q)
        g = gain(gm, data, key)
        t3 = time.perf_counter()
        low_ms, high_ms, g_ms = np.diff([t, t1, t2, t3]) * 1000
        if mode == "clean":
            for j, prob in enumerate([p, r]):
                for temp in (1, ts[j]):
                    v = temperature(prob, temp)
                    cal.append(
                        dict(
                            seed=seed,
                            profile=["low", "high"][j],
                            temp=temp,
                            loss=log_loss(y[ix], v),
                            brier=np.square(v - np.eye(6)[y[ix]]).sum(1).mean(),
                            **metrics(y[ix], v.argmax(1)),
                        )
                    )
        variants = {k: (k, p, g) for k in methods}
        if mode == "clean":
            variants["CalEntropy/B"] = ("Entropy/B", temperature(p, ts[0]), g)
            if seed == 42:
                for k in ["noProb", "noCost", "noTexture"]:
                    pair = [load(seed, k + s) for s in ("fix", "harm")]
                    variants[k] = ("IGBR", p, gain(pair, subset(data, k), "pair"))
                for k in ("reg", "tri"):
                    variants[k] = ("IGBR", p, gain(load(seed, k), data, k))
        for budget in budgets:
            preds = {}
            for label, (method, prob, score) in variants.items():
                for rep in range(30 if method == "Random" and mode == "clean" else 1):
                    start = time.perf_counter()
                    res, pred, pick, left, blocks = run(
                        seed,
                        d.group.values[ix],
                        y[ix],
                        prob,
                        r,
                        score,
                        l,
                        h,
                        method,
                        budget,
                        rep,
                    )
                    rows.append(
                        dict(
                            seed=seed,
                            mode=mode,
                            budget=budget,
                            method=label,
                            rep=rep,
                            eval_ms=1000 * (time.perf_counter() - start),
                            low_ms=low_ms,
                            high_ms=high_ms,
                            gain_ms=g_ms,
                            encode_both_ms=enc,
                            **res,
                        )
                    )
                    preds[label] = pred
                    if mode == "clean" and label == "IGBR":
                        log = data.drop(columns=data.filter(regex="^f").columns).copy()
                        log = log.assign(
                            seed=seed,
                            id=ix,
                            budget=budget,
                            block=blocks,
                            y=y[ix],
                            high=r.argmax(1),
                            g=g,
                            picked=pick,
                            left=left,
                            final=pred,
                            reason=np.where(
                                pick,
                                "selected",
                                np.where(g <= 0, "nonpositive", "budget"),
                            ),
                        )
                        for j in range(6):
                            log[f"h{j}"] = r[:, j]
                        details.append(log)
            if budget == 20 and mode == "clean":
                rng = np.random.default_rng(42)
                n = blocks.max() + 1
                samp = rng.integers(n, size=(10000, n))
                for a, b in [
                    ("IGBR", "Entropy/B"),
                    ("IGBR", "Entropy KP"),
                    ("Gain/B", "Gain"),
                ]:
                    diff = (preds[a] == y[ix]).astype(int) - (preds[b] == y[ix])
                    boot = np.bincount(blocks, weights=diff)[samp].sum(1) / np.bincount(
                        blocks
                    )[samp].sum(1)
                    intervals.append(
                        dict(
                            seed=seed,
                            a=a,
                            b=b,
                            delta=diff.mean(),
                            lo=np.quantile(boot, 0.025),
                            hi=np.quantile(boot, 0.975),
                            adjLo=np.quantile(boot, 0.0125),
                            adjHi=np.quantile(boot, 0.9875),
                        )
                    )
        print(seed, mode, flush=True)
        pd.DataFrame(rows).to_csv(out / "results.csv", index=False)
for name, vals in [
    ("classic", classic),
    ("calibration", cal),
    ("intervals", intervals),
    ("results", rows),
]:
    table = pd.DataFrame(vals)
    table.to_csv(out / (name + ".csv"), index=False)
    table.to_json(out / (name + ".json"), orient="records")
pd.concat(details).to_csv(out / "decisions.csv", index=False)

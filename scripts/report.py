import json
from pathlib import Path
import numpy as np, pandas as pd
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import ConfusionMatrixDisplay
from inspectwise.features.core import encode, profiles
from inspectwise.algorithms.policy import methods

root = Path("docs/results")
e = Path("experiments")
d = pd.read_csv("data/manifest.csv")
labels = sorted(d.label.unique())
r = pd.read_csv(e / "results.csv")
s = (
    r.groupby(["seed", "mode", "budget", "method"], as_index=False)
    .mean(numeric_only=True)
    .drop(columns="rep")
)
s.to_csv(root / "summary.csv", index=False)
s.to_json(root / "summary.json", orient="records")
base = s.query('seed==42 and mode=="clean"')
a = base.query("budget==20").set_index("method")
sel = a.loc[methods]
logs = pd.read_csv(e / "decisions.csv")
b = logs.query("seed==42 and budget==20").copy()
c = pd.read_csv(e / "intervals.csv")
for name in ["classic", "intervals", "calibration", "pilot"]:
    (root / (name + ".csv")).write_bytes((e / (name + ".csv")).read_bytes())
records = []
for f in sorted(e.glob("[0-9]*/*.json")):
    row = json.loads(f.read_text())
    if "board" in row:
        records.append({k: v for k, v in row.items() if k not in ["train", "val"]})
(root / "models.json").write_text(json.dumps(records, ensure_ascii=False))
(root / "selection.json").write_text(
    json.dumps(json.loads((e / "lock.json").read_text())["selection"])
)
plt.rcParams.update(
    {
        "figure.figsize": (10, 5.8),
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.alpha": 0.15,
        "font.size": 11,
    }
)


def finish(name, title, unit="", local=False):
    plt.title(title, loc="left", weight="bold", pad=14)
    if unit:
        plt.ylabel(unit)
    plt.tight_layout()
    plt.savefig(
        (Path("data") if local else root) / (name + ".png"),
        dpi=300,
        bbox_inches="tight",
    )
    plt.close()


def bars(values, name, title, unit):
    values.plot.bar(
        color=["#078579" if x == "IGBR" else "#24456b" for x in values.index], rot=35
    )
    if values.min() > 80:
        plt.ylim(values.min() - 1, 100)
    finish(name, title, unit)


for k, n, t in [
    ("accuracy", "comparison", "Doğruluk"),
    ("saving", "savings", "Always High referansına göre tasarruf"),
    ("rate", "rate", "Yeniden inceleme"),
]:
    bars(sel[k] * (1 if k == "saving" else 100), n, t + " · %20 ek bütçe", "%")
bars(
    a.loc[
        ["IGBR", "noCost", "noProb", "noTexture", "Gain/B", "Entropy KP", "reg", "tri"]
    ].accuracy
    * 100,
    "ablation",
    "Bileşen karşılaştırması · %20",
    "Doğruluk (%)",
)
bars(
    s.query('seed==42 and budget==20 and method=="IGBR"').set_index("mode").accuracy
    * 100,
    "stress",
    "Sentetik koşullar ve sınıf kayması",
    "Doğruluk (%)",
)
for n in ["low", "high", "fix", "harm"]:
    row = next(i for i in records if i["seed"] == 42 and i["name"] == n)
    bars(
        -pd.DataFrame(row["board"]).set_index("model").score_val,
        "board_" + n,
        n + " · iç doğrulama",
        "Log loss",
    )
bars(
    pd.Series(
        {
            i["name"]: i["ms"]
            for i in records
            if i["seed"] == 42 and not i["name"].startswith("oof")
        }
    ),
    "cpu",
    "CPU · toplu tahmin",
    "ms / görüntü",
)
ConfusionMatrixDisplay.from_predictions(
    b.y,
    b.final,
    display_labels=labels,
    xticks_rotation=30,
    cmap="Blues",
    colorbar=False,
)
plt.grid(False)
finish("matrix", "IGBR · %20")
pd.DataFrame(
    {k: [a.loc["IGBR", k + str(i)] for i in range(6)] for k in ["recall", "f1"]},
    index=labels,
).plot.bar(rot=25)
finish("class", "IGBR · %20")
for name in ["curve", "pareto"]:
    frame = base[base.method.isin(methods)]
    for method, v in frame.groupby("method"):
        plt.plot(
            v.avg / 1000,
            v.accuracy * 100,
            "o-" if name == "curve" else "o",
            label=method,
            alpha=0.75,
        )
    if name == "pareto":
        f = frame[frame.method != "Oracle"].sort_values(
            ["avg", "accuracy"], ascending=[True, False]
        )
        f = f[f.accuracy > f.accuracy.cummax().shift(fill_value=0)]
        plt.step(
            f.avg / 1000, f.accuracy * 100, where="post", color="black", label="Pareto"
        )
    plt.xlabel("kB / görüntü")
    plt.legend(ncol=3, fontsize=8)
    finish(name, "Doğruluk ve aktarım · seed 42", "Doğruluk (%)")
b["actual"] = (b.high == b.y).astype(int) - (b.pred == b.y).astype(int)
for v, g in b.groupby("actual"):
    plt.scatter(g.confidence, g.g, label=str(v), alpha=0.7)
plt.xlabel("İlk güven")
plt.legend()
finish("gain", "Gerçek kazanıma göre dağılım", "Tahmini kazanım")
c42 = c[c.seed == 42]
plt.errorbar(
    c42.delta * 100,
    ["H1", "H2", "H3"],
    xerr=[(c42.delta - c42.lo) * 100, (c42.hi - c42.delta) * 100],
    fmt="o",
    capsize=6,
)
plt.axvline(0, color="gray")
finish("ci", "Eşleşmiş farklar · %95 aralıklar")
fig, axes = plt.subplots(6, 4, figsize=(8, 12))
images = np.load("data/images.npy")
for i, (label, group) in enumerate(d[d["42"] == "train"].groupby("label")):
    for j, (name, (size, q)) in enumerate(profiles.items()):
        ax = axes[i, j]
        ax.imshow(
            encode(images[group.index[0]], size, q)[0], cmap="gray", vmin=0, vmax=255
        )
        ax.set_xticks([])
        ax.set_yticks([])
        if not j:
            ax.set_ylabel(label)
        if not i:
            ax.set_title(name)
finish("profiles", "", local=True)
b["label"] = [labels[i] for i in b.y]
counts = pd.crosstab(b.label, b.actual)
counts.to_csv(root / "transitions.csv")
print(counts, sel[["accuracy", "saving", "fix", "harm"]], c)

# Descriptive post-test diagnostics, never fed back to model selection.
seed_table = (
    s.query('mode=="clean"')
    .groupby(["budget", "method"])[["accuracy", "f1", "saving", "rate"]]
    .agg(["mean", "std"])
)
seed_table.to_csv(root / "seeds.csv")
random = (
    r.query('mode=="clean" and method=="Random"')
    .groupby(["seed", "budget"])[["accuracy", "f1", "total"]]
    .agg(["mean", "std"])
)
random.to_csv(root / "random.csv")
quality = []
for name in profiles:
    stats = pd.read_csv("data/" + name + ".csv")
    stats["label"] = d.label
    stats["profile"] = name
    quality.append(stats)
pd.concat(quality).groupby(["profile", "label"]).mean().to_csv(root / "quality.csv")
by_class = []
for i, label in enumerate(labels):
    for method in ["Low", "High", "IGBR", "Entropy/B"]:
        by_class.append(
            dict(
                label=label,
                method=method,
                recall=a.loc[method, "recall" + str(i)],
                f1=a.loc[method, "f1" + str(i)],
            )
        )
pd.DataFrame(by_class).to_csv(root / "classes.csv", index=False)
reliability = []
for name, col in [("low", "p"), ("high", "h")]:
    probs = b[[col + str(j) for j in range(6)]].to_numpy()
    temps = pd.read_csv(e / "calibration.csv").query("seed==42 and profile==@name").temp
    for temperature in temps:
        v = probs.clip(1e-12) ** (1 / temperature)
        v = v / v.sum(1, keepdims=True)
        confidence = v.max(1)
        curve = pd.DataFrame(
            dict(
                correct=(v.argmax(1) == b.y.to_numpy()),
                confidence=confidence,
                bin=np.minimum(9, (confidence * 10).astype(int)),
            )
        )
        stat = curve.groupby("bin").agg(
            accuracy=("correct", "mean"),
            confidence=("confidence", "mean"),
            count=("correct", "size"),
        )
        stat["profile"] = name
        stat["temperature"] = temperature
        reliability.append(stat)
        plt.plot(
            stat.confidence,
            stat.accuracy,
            "o-",
            label=name + " T=" + str(round(temperature, 2)),
        )
plt.plot([0, 1], [0, 1], "--", color="gray")
plt.xlabel("Ortalama güven")
plt.legend()
finish("reliability", "Güven kalibrasyonu · seed 42", "Doğruluk")
pd.concat(reliability).to_csv(root / "reliability.csv")
alts = base[base.method.isin(methods)].copy()
alts["difference_pp"] = 100 * (alts.accuracy - a.loc["Low", "accuracy"])
alts["relative_pct"] = alts.difference_pp / a.loc["Low", "accuracy"]
alts[["method", "budget", "difference_pp", "relative_pct"]].to_csv(
    root / "vs_low.csv", index=False
)

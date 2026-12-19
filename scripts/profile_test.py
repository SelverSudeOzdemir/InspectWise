import numpy as np, pandas as pd
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.metrics import accuracy_score, log_loss
from sklearn.model_selection import GroupShuffleSplit

d = pd.read_csv("data/manifest.csv")
d = d[d["42"] == "train"]
a, b = next(
    GroupShuffleSplit(1, test_size=0.2, random_state=42).split(d, groups=d.group)
)
rows = []
for name in ["low", "alt", "medium", "high"]:
    x = np.load("data/" + name + ".npy")[d.index]
    for mode, v in [("base", x[:, 44:]), ("full", x)]:
        m = ExtraTreesClassifier(n_estimators=80, random_state=42, n_jobs=2).fit(
            v[a], d.label.iloc[a]
        )
        rows.append(
            [
                name,
                mode,
                m.score(v[b], d.label.iloc[b]),
                log_loss(d.label.iloc[b], m.predict_proba(v[b])),
            ]
        )
        print(rows[-1])
pd.DataFrame(rows, columns=["profile", "features", "accuracy", "loss"]).to_csv(
    "experiments/pilot.csv", index=False
)

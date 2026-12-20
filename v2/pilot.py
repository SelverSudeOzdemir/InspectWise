from v2.train import *
from v2.data import read, codec, vector
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import StackingClassifier
from sklearn.metrics import f1_score

rows = []
for ds in ["neu", "ks"]:
    d, X, st = load_data(ds)
    tr = np.where(d.split == "train")[0]
    y = d.y.values
    a, b = next(
        StratifiedGroupKFold(5, shuffle=True, random_state=42).split(
            tr, y[tr], d.group.values[tr]
        )
    )
    a, b = tr[a], tr[b]
    for k in ["L", "alt", "M", "H", "P", "stack", "bag", "balanced"]:
        if k == "alt":
            x = np.zeros_like(X[0])
            for i in tr:
                x[i] = vector(codec(read(ds, d.file[i])[0], k, ds)[0])
        else:
            x = X["LMHP".index(k) if k in "LMHP" else 2]
        clf = ExtraTreesClassifier(
            n_estimators=100,
            random_state=42,
            n_jobs=2,
            class_weight="balanced" if k == "balanced" else None,
            bootstrap=k == "bag",
        )
        if k == "stack":
            folds = list(
                StratifiedGroupKFold(3, shuffle=True, random_state=42).split(
                    a, y[a], d.group.values[a]
                )
            )
            clf = StackingClassifier(
                [
                    ("et", clf),
                    (
                        "rf",
                        RandomForestClassifier(
                            n_estimators=100, random_state=42, n_jobs=2
                        ),
                    ),
                ],
                cv=folds,
            )
        t = clock()
        clf.fit(x[a, :202], y[a])
        v = clf.predict(x[b, :202])
        rows.append(
            dict(
                ds=ds,
                variant=k,
                balanced=balanced_accuracy_score(y[b], v),
                macro=f1_score(y[b], v, average="macro"),
                seconds=clock() - t,
            )
        )
    pd.DataFrame(rows).to_csv(docs / "pilot.csv", index=False)

import numpy as np, pandas as pd
from scipy.special import xlogy
from autogluon.tabular import TabularPredictor


def frame(x):
    return pd.DataFrame(x, columns=[f"f{i}" for i in range(x.shape[1])])


def meta(p, x, l, h, q=30):
    s = np.sort(p)
    d = frame(x)
    for i in range(6):
        d["p" + str(i)] = p[:, i]
    d["entropy"] = -xlogy(p, p).sum(1)
    d["confidence"] = s[:, -1]
    d["margin"] = s[:, -1] - s[:, -2]
    d["pred"] = p.argmax(1)
    d["bytes"] = l
    d["cost"] = h
    d["quality"] = q
    return d


def load(seed, name):
    return TabularPredictor.load(f"models/{seed}/{name}")


def gain(model, z, key):
    if key == "tri":
        p = model.predict_proba(z)
        return (p[1] - p[-1]).values
    if key == "pair":
        return model[0].predict_proba(z)[1].values - model[1].predict_proba(z)[1].values
    return model.predict(z).values.clip(-1, 1)


def subset(z, key):
    if key == "noTexture":
        return z.drop(columns=z.filter(regex="^f[0-9]").columns)
    if key == "noProb":
        return z.filter(regex="^f[0-9]|bytes|cost|quality")
    if key == "noCost":
        return z.drop(columns=["cost", "bytes"])
    return z

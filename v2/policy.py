import numpy as np
from v2.gain import entropy


def mckp(value, cost, B, greedy=False):
    n = len(value)
    out = np.zeros(n, int)
    if greedy:
        for k in np.argsort(-(value / cost).ravel(), kind="stable"):
            i, j = divmod(int(k), value.shape[1])
            if not out[i] and value[i, j] > 0 and cost[i, j] <= B:
                out[i] = j + 1
                B -= cost[i, j]
        return out
    states = [(0, 0.0, 0)]
    for i, (v, c) in enumerate(zip(value, cost)):
        expanded = list(states)
        for j, (u, b) in enumerate(zip(v, c)):
            if u <= 0:
                continue
            expanded.extend(
                (a + int(b), s + float(u), mask | ((j + 1) << (2 * i)))
                for a, s, mask in states
                if a + b <= B
            )
        states = []
        for row in sorted(expanded, key=lambda a: (a[0], -a[1])):
            if not states or row[1] > states[-1][1]:
                states.append(row)
    return np.array([(states[-1][-1] >> (2 * i)) & 3 for i in range(n)])


controls = [
    "confidence",
    "entropy",
    "entropy/B",
    "entropyKP",
    "multiEntropy",
    "multiEntropy/B",
    "cascade",
    "stop25",
    "stop50",
    "mediumOnly",
]
learned = [
    "pair",
    "tri",
    "reg",
    "rank",
    "weighted",
    "risk",
    "risk2",
    "hybrid",
    "hybrid2",
    "seq25",
    "seq50",
    "classCost",
    "shrink",
    "greedy",
]
direct = ["Low", "Medium", "JPEG", "PNG", "Source"]
others = [
    "random",
    "IGBR-style",
    "gainOnly",
    "gain/B",
    "greedy",
    "oracle",
    "noM",
    "noRisk",
    "noUncertainty",
    "noSequence",
    "noOptimize",
    "noCostOrder",
    "noCalibration",
    "RF",
]


def sorted_pick(score, c, B):
    x = np.zeros(len(c), int)
    for i in np.argsort(-score, kind="stable"):
        if score[i] > 0 and c[i] <= B:
            x[i] = 2
            B -= c[i]
    return x


def value(key, s, p):
    ent = entropy(p)
    if key in controls:
        return ent
    if key in ["risk", "risk2", "seq25", "seq50", "hybrid", "hybrid2", "classCost"]:
        risk = 0.5 if key == "risk" else 1
        w = 0.05 if key == "hybrid" else 0.2 if key == "hybrid2" else 0.0
        return s["pair"] - risk * s["harm"] + w * ent
    return s.get(key, s["pair"])


def policy(method, selected, p, dec, c, scores, B, rng, y=None):
    # scores[2] is read only at purchased M indices
    m = (
        selected
        if method
        in [
            "V2",
            "noM",
            "noRisk",
            "noUncertainty",
            "noSequence",
            "noOptimize",
            "noCostOrder",
            "noCalibration",
            "RF",
        ]
        else method
    )
    n = len(c)
    h = c[:, 2]
    e = entropy(p[:, 0])
    if m in direct:
        v = direct.index(m)
        return np.full(n, v), np.zeros(n, bool)
    if method == "noRisk" and m in [
        "risk",
        "risk2",
        "seq25",
        "seq50",
        "hybrid",
        "hybrid2",
        "classCost",
    ]:
        m = "pair"
    if method == "noUncertainty" and m.startswith("hybrid"):
        m = "risk2"
    if method == "noSequence" and m.startswith("seq"):
        m = "risk2"
    gain = scores[1]["pair"]
    single = {
        "confidence": 1 - p[:, 0].max(1),
        "entropy": e,
        "entropy/B": e / h,
        "gainOnly": gain,
        "gain/B": gain / h,
        "random": rng.random(n),
    }
    both = np.zeros(n, bool)
    if method == "noCostOrder":
        vals = np.column_stack([value(m, scores[j], p[:, 0]) for j in [0, 1]])
        x = np.zeros(n, int)
        for k in np.argsort(-vals.ravel()):
            i, j = divmod(int(k), 2)
            if x[i] == 0 and vals[i, j] > 0 and c[i, j + 1] <= B:
                x[i] = j + 1
                B -= c[i, j + 1]
        return x, both
    if m in single:
        return sorted_pick(single[m], h, B), both
    vals = np.column_stack([value(m, scores[j], p[:, 0]) for j in [0, 1]])
    if m == "oracle":
        assert y is not None
        vals = (dec[:, 1:3] == y[:, None]).astype(int) - (dec[:, 0] == y)[
            :, None
        ].astype(int)
    if m == "shrink":
        vals = 0.5 * vals + 0.05 * e[:, None]
    if m == "classCost" and p.shape[2] == 2:
        vals *= np.where(dec[:, 0] == 0, 5, 1)[:, None]
    if m in ["entropyKP", "IGBR-style"] or method == "noM":
        vals[:, 0] = 0
    if m in ["stop25", "stop50"]:
        vals[e < (0.25 if m == "stop25" else 0.50)] = 0
    if m == "mediumOnly":
        vals[:, 1] = 0
    if m in ["multiEntropy", "multiEntropy/B", "stop25", "stop50"]:
        vals[:, 0] *= 0.65
    greedy = m in ["greedy", "multiEntropy/B"] or method == "noOptimize"
    if m in ["cascade", "seq25", "seq50"] and method != "noM":
        reserve = 0.25 if m == "seq25" else 0.5
        x = (mckp(vals[:, :1], c[:, 1:2], int(B * (1 - reserve)), greedy) > 0).astype(
            int
        )
        remaining = B - c[x == 1, 1].sum()
        ix = np.where(x == 1)[0]
        if len(ix):
            v = value(m, {k: a[ix] for k, a in scores[2].items()}, p[ix, 1])
            second = mckp(v[:, None], h[ix, None], remaining, greedy) > 0
            both[ix[second]] = True
            x[both] = 2
            remaining -= h[both].sum()
        # release residual to untouched items, without looking at their M
        free = np.where(x == 0)[0]
        if len(free):
            x[free] = mckp(vals[free], c[free, 1:3], remaining, greedy)
        return x, both
    return mckp(vals, c[:, 1:3], B, greedy), both

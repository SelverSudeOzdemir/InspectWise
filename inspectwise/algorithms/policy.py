import numpy as np

budgets = [0, 5, 10, 20, 30, 40, 50, 75, 100]
methods = [
    "Low",
    "High",
    "Random",
    "Confidence",
    "Entropy",
    "Entropy/B",
    "Gain",
    "Gain/B",
    "Entropy KP",
    "IGBR",
    "Oracle",
]


def exact(value, cost, B):
    """Pareto frontier of integer costs and strictly increasing values."""
    frontier = [(0, 0.0, 0)]
    for i, (v, c) in enumerate(zip(value, cost)):
        if v <= 0 or c > B:
            continue
        added = [
            (a + c, b + float(v), mask | (1 << i))
            for a, b, mask in frontier
            if a + c <= B
        ]
        merged = sorted(frontier + added)
        frontier = []
        for row in merged:
            if not frontier or row[1] > frontier[-1][1]:
                frontier.append(row)
    return np.array([bool(frontier[-1][2] & (1 << i)) for i in range(len(cost))])


def choose(method, p, g, c, B, random=0, truth=None):
    c = np.asarray(c, dtype=int)
    assert B >= 0 and (c > 0).all()
    e = -(p * np.log(p.clip(1e-15))).sum(1)
    if method == "High":
        return np.ones(len(c), bool)
    if method == "Low":
        return np.zeros(len(c), bool)
    if method in ["IGBR", "Entropy KP"]:
        return exact(g if method == "IGBR" else e, c, B)
    if method == "Oracle":
        score = np.where(truth == 1, 1 / c, 0.0)
    elif method == "Random":
        score = np.random.default_rng(random).random(len(c))
    else:
        score = {
            "Confidence": 1 - p.max(1),
            "Entropy": e,
            "Entropy/B": e / c,
            "Gain": g,
            "Gain/B": g / c,
        }[method]
    picked = np.zeros(len(c), bool)
    for i in np.argsort(-score, kind="stable"):
        if method in ["Gain", "Gain/B", "Oracle"] and score[i] <= 0:
            continue
        if c[i] <= B:
            picked[i] = True
            B -= c[i]
    return picked

import numpy as np
from inspectwise.algorithms.policy import choose


def batches(groups, seed):
    order = np.random.default_rng(seed).permutation(np.unique(groups))
    batch = []
    for group in order:
        ix = np.where(groups == group)[0].tolist()
        if len(batch) + len(ix) > 20:
            yield np.array(batch)
            batch = []
        batch.extend(ix)
    if batch:
        yield np.array(batch)


def metrics(y, pred):
    cm = np.bincount(6 * y + pred, minlength=36).reshape(6, 6)
    t = cm.diagonal()
    pr = t / cm.sum(0).clip(1)
    re = t / cm.sum(1).clip(1)
    f = 2 * t / (cm.sum(0) + cm.sum(1)).clip(1)
    return dict(
        accuracy=float(t.sum() / len(y)),
        precision=pr.mean(),
        recall=re.mean(),
        f1=f.mean(),
        **{
            f"{n}{i}": a[i]
            for n, a in [("recall", re), ("f1", f), ("precision", pr)]
            for i in range(6)
        },
    )


def run(seed, groups, y, p, r, g, l, h, method, budget, random=0):
    a = p.argmax(1)
    b = r.argmax(1)
    t = (b == y).astype(int) - (a == y).astype(int)
    picked = np.zeros(len(y), bool)
    limit = 0
    block = []
    left = np.zeros(len(y), int)
    adaptive = method not in ["High", "Low"]
    blocks = np.empty(len(y), int)
    for j, ix in enumerate(batches(groups, seed)):
        B = int(h[ix].sum() * budget // 100)
        limit += B
        chosen = choose(
            method, p[ix], g[ix], h[ix], B, seed * 100000 + random * 100 + j, t[ix]
        )
        used = int(h[ix][chosen].sum()) if adaptive else 0
        assert used <= B
        picked[ix] = chosen
        left[ix] = B - used
        blocks[ix] = j
    pred = np.where(picked, b, a)
    cost = h if method == "High" else l + adaptive * 4 + h * picked
    assert (pred == y).sum() - (a == y).sum() == t[picked].sum()
    return (
        dict(
            **metrics(y, pred),
            total=cost.sum(),
            avg=cost.mean(),
            saving=100 * (1 - cost.sum() / h.sum()),
            rate=picked.mean() * adaptive,
            fix=sum(picked & (t == 1)) * adaptive,
            harm=sum(picked & (t == -1)) * adaptive,
            limit=limit,
            used=h[picked].sum() * adaptive,
            violations=0,
            ms1=cost.sum() * 0.008 + 50 * len(set(blocks[picked])) * adaptive,
            ms10=cost.sum() * 0.0008 + 10 * len(set(blocks[picked])) * adaptive,
        ),
        pred,
        picked,
        left,
        blocks,
    )

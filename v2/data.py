from pathlib import Path
import hashlib, zipfile, time, cv2 as cv, pandas as pd, numpy as np
from functools import lru_cache
from sklearn.model_selection import train_test_split
from inspectwise.features.core import features

base = Path("data/v2")
work = Path("experiments/v2")
docs = Path("docs/v2")
clock = time.perf_counter


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


@lru_cache
def archive(ds):
    return zipfile.ZipFile(base / "ks.zip" if ds == "ks" else "data/neu.zip")


def read(ds, name):
    raw = archive(ds).read(name)
    return cv.imdecode(np.frombuffer(raw, np.uint8), 0), len(raw)


def prepare():
    d = pd.read_csv("data/manifest.csv")
    d["y"] = pd.Categorical(d.label).codes
    d["split"] = d["42"]
    d.to_csv(base / "neu.csv", index=False)
    rows = []
    for f in sorted(archive("ks").namelist()):
        if (
            not Path(f).stem.isdigit()
            or not f.endswith(".png")
            or "_GT" in f
            or not f.startswith(("test/", "train/"))
        ):
            continue
        a, _ = read("ks", f)
        mask, _ = read("ks", f[:-4] + "_GT.png")
        assert a.shape == mask.shape
        rows.append([f, int(mask.any()), sha(a.tobytes()), *a.shape, f.split("/")[0]])
    d = pd.DataFrame(rows, columns="file y group height width split".split())
    print(d.groupby(["split", "y"]).size(), d.group.nunique(), flush=True)
    assert len(d) == 3335 and d.groupby("group").split.nunique().max() == 1
    tr = d[d.split == "train"].drop_duplicates("group")
    _, hold = train_test_split(tr, test_size=0.3, stratify=tr.y, random_state=42)
    for part, x in zip(
        ["cal", "dev"],
        train_test_split(hold, test_size=0.5, stratify=hold.y, random_state=42),
    ):
        d.loc[d.group.isin(x.group), "split"] = part
    d.to_csv(base / "ks.csv", index=False)
    print(d.groupby(["split", "y"]).size(), flush=True)


def codec(a, level, ds):
    t = clock()
    n, q = {
        "L": (64, 30),
        "M": (128, 60),
        "H": (0, 90),
        "P": (0, 0),
        "alt": (96, 40),
        "q": (64, 15),
    }[level]
    if n:
        scale = n / min(a.shape)
        a = cv.resize(a, None, fx=scale, fy=scale, interpolation=cv.INTER_AREA)
    buf = (
        cv.imencode(".jpg", a, [cv.IMWRITE_JPEG_QUALITY, q])[1]
        if q
        else cv.imencode(".png", a)[1]
    )
    t1 = clock()
    b = cv.imdecode(buf, 0)
    return b, buf, [len(buf), 1000 * (t1 - t), 1000 * (clock() - t1)]


def vector(a):
    small = cv.resize(
        a, (64, 128 if a.shape[0] > a.shape[1] * 2 else 64), interpolation=cv.INTER_AREA
    )
    x = features(
        a if a.size <= 45000 else cv.resize(a, (120, 320), interpolation=cv.INTER_AREA)
    )
    f = a.astype("f")
    extra = []
    for k in [3, 11, 31]:
        m = cv.blur(f, (k, k))
        var = np.maximum(cv.blur(f * f, (k, k)) - m * m, 0)
        for arr in [f - m, var]:
            extra.extend(
                [
                    arr.min(),
                    arr.max(),
                    arr.std(),
                    cv.blur(arr, (7, 7)).max(),
                    cv.blur(arr, (7, 7)).min(),
                ]
            )
    for cell in np.array_split(small, 4):
        extra.extend([cell.mean(), cell.std(), cell.min(), cell.max()])
    grad = cv.Laplacian(small, cv.CV_32F)
    for scale in [1, 2, 4]:
        diff = small.astype(float) - np.roll(small, scale, 1)
        extra.extend(
            [
                np.abs(diff).mean(),
                diff.std(),
                np.abs(diff).max(),
                (np.abs(diff) > np.abs(diff).mean()).mean(),
            ]
        )
    s = cv.resize(small, (64, 64)).astype("f")
    for _ in range(3):
        aa, bb, cc, dd = s[::2, ::2], s[1::2, ::2], s[::2, 1::2], s[1::2, 1::2]
        for detail in [aa - bb + cc - dd, aa + bb - cc - dd, aa - bb - cc + dd]:
            extra.extend([detail.std(), np.abs(detail).max()])
        s = (aa + bb + cc + dd) / 4
    for arr in [cv.dct(small.astype("f")), np.abs(np.fft.rfft2(small))]:
        for region in np.array_split(arr, 4):
            extra.extend([region.std(), np.abs(region).mean()])
    from skimage.feature import hog as descriptor

    hog = descriptor(
        cv.resize(small, (64, 64)), pixels_per_cell=(16, 16), cells_per_block=(2, 2)
    )
    return np.r_[x, extra, hog].astype("f")


def cache(ds, test=False):
    d = pd.read_csv(base / f"{ds}.csv")
    ids = d.index[(d.split == "test") == test].values
    for k in "LMHP":
        path = base / f"{ds}{k}{int(test)}.npz"
        if path.exists():
            continue
        X = []
        stats = []
        for i in ids:
            a, size = read(ds, d.file[i])
            b, buf, times = codec(a, k, ds)
            t = clock()
            X.append(vector(b))
            stats.append(times + [1000 * (clock() - t), size])
        np.savez(path, X=X, stats=stats, ids=ids)
        print(ds, k, len(ids), np.mean(stats, axis=0), flush=True)


if __name__ == "__main__":
    prepare()
    for ds in ["neu", "ks"]:
        cache(ds)

import zipfile, hashlib, cv2, numpy as np, pandas as pd
from scipy.sparse.csgraph import connected_components
from pathlib import Path
from PIL import Image


def prepare():
    z = zipfile.ZipFile("data/neu.zip")
    assert z.testzip() is None
    rows = []
    images = []
    thumbs = []
    hashes = []
    for f in sorted(z.namelist()):
        if not f.endswith(".jpg"):
            continue
        raw = z.read(f)
        a = cv2.imdecode(np.frombuffer(raw, np.uint8), -1)
        if a.ndim == 3:
            assert np.array_equal(a[:, :, 0], a[:, :, 2]) and np.array_equal(
                a[:, :, 0], a[:, :, 1]
            )
            a = a[:, :, 0]
        assert a.shape == (200, 200) and a.dtype == np.uint8
        label = f.split("/")[-2]
        assert Path(f).stem.rsplit("_", 1)[0] == label
        t = cv2.resize(a.astype("f"), (32, 32), interpolation=cv2.INTER_AREA)
        h = cv2.dct(t)[:8, :8].flatten()
        bits = h > np.median(h)
        hashes.append(bits)
        thumbs.append(t.flatten())
        images.append(a)
        rows.append(
            [
                f,
                label,
                hashlib.sha256(raw).hexdigest(),
                hashlib.sha256(a.tobytes()).hexdigest(),
                np.packbits(bits).tobytes().hex(),
                a.mean(),
                a.std(),
            ]
        )
    d = pd.DataFrame(
        rows, columns="file label sha pixels phash brightness contrast".split()
    )
    assert d.label.value_counts().tolist() == [300] * 6
    b = np.array(hashes, dtype="f") * 2 - 1
    edges = (b @ b.T >= 52) | (np.corrcoef(thumbs) >= 0.98)
    d["group"] = connected_components(edges, directed=False)[1]
    print(
        d.groupby("label").agg(
            {"brightness": "mean", "contrast": "mean", "pixels": "nunique"}
        ),
        d.group.nunique(),
        d.group.value_counts().max(),
    )
    for seed in (42, 17, 73):
        rng = np.random.default_rng(seed)
        left = np.tile([180, 30, 30, 60], (6, 1))
        ids = pd.Categorical(d.label).codes
        for _, g in sorted(
            d.sample(frac=1, random_state=seed).groupby("group", sort=False),
            key=lambda p: -len(p[1]),
        ):
            count = np.bincount(ids[g.index], minlength=6)
            k = rng.choice(
                4,
                p=left[count > 0].min(0).clip(0) / left[count > 0].min(0).clip(0).sum(),
            )
            if (left[:, k] < count).any():
                k = np.argmax((left - count[:, None]).min(0))
            left[:, k] -= count
            d.loc[g.index, str(seed)] = ["train", "cal", "dev", "test"][k]
        assert not left.any()
    d.to_csv("data/manifest.csv", index=False)
    np.save("data/images", images)
    grid = np.vstack(
        [
            np.hstack([images[i] for i in g.index[:4]])
            for _, g in d[d["42"] == "train"].groupby("label")
        ]
    )
    Image.fromarray(grid).save("data/gallery.png")


if __name__ == "__main__":
    prepare()

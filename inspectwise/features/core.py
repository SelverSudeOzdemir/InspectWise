import cv2 as cv, numpy as np, pandas as pd
from time import perf_counter as clock
from skimage.feature import local_binary_pattern, graycomatrix, graycoprops
from skimage.metrics import structural_similarity

cv.setNumThreads(1)
profiles = {"low": (64, 30), "alt": (96, 40), "medium": (128, 60), "high": (200, 0)}


def encode(a, size, q):
    start = clock()
    buf = (
        cv.imencode(
            ".jpg",
            cv.resize(a, (size, size), interpolation=cv.INTER_AREA),
            [cv.IMWRITE_JPEG_QUALITY, q],
        )[1]
        if q
        else cv.imencode(".png", a)[1]
    )
    t = clock()
    b = cv.imdecode(buf, 0)
    return b, buf, (t - start) * 1000, (clock() - t) * 1000


def features(a):
    hist = np.bincount(a.ravel() // 16, minlength=16) / a.size
    dx = cv.Sobel(a, cv.CV_32F, 1, 0)
    dy = cv.Sobel(a, cv.CV_32F, 0, 1)
    mag, ang = cv.cartToPolar(dx, dy)
    lap = cv.Laplacian(a, cv.CV_32F)
    x = [
        a.mean(),
        a.std(),
        cv.Canny(a, 50, 120).mean() / 255,
        lap.var(),
        np.abs(lap).mean(),
        mag.mean(),
        mag.std(),
        -(hist * np.log(hist + 1e-12)).sum(),
        *hist,
    ]
    m = graycomatrix(
        a // 16, [1, 3], [0, np.pi / 2], levels=16, symmetric=True, normed=True
    )
    for p in ["contrast", "homogeneity", "energy", "correlation"]:
        x.extend(graycoprops(m, p).flatten())
    for theta in np.arange(4) * np.pi / 4:
        kernel = cv.getGaborKernel((9, 9), 2, theta, 5, 0.6, 0, ktype=cv.CV_32F)
        x.append(cv.filter2D(a, cv.CV_32F, kernel).std())
    for r in [1, 2, 4]:
        x.extend(
            np.bincount(
                local_binary_pattern(a, 8, r, "uniform").astype(int).ravel(),
                minlength=10,
            )
            / a.size
        )
    for row in np.array_split(np.stack([mag, ang], -1), 2):
        for cell in np.array_split(row, 2, axis=1):
            bins = np.histogram(
                cell[:, :, 1] % np.pi, 9, (0, np.pi), weights=cell[:, :, 0]
            )[0]
            x.extend(bins / (np.linalg.norm(bins) + 1e-8))
    return np.array(x, dtype="f")


def build():
    images = np.load("data/images.npy")
    for name, (size, q) in profiles.items():
        rows = []
        X = []
        for a in images:
            b, buf, enc, dec = encode(a, size, q)
            u = cv.resize(b, (200, 200))
            X.append(features(b))
            rows.append(
                [
                    len(buf),
                    enc,
                    dec,
                    cv.PSNR(a, u) if q else np.inf,
                    structural_similarity(a, u),
                    u.std() - a.std(),
                    cv.Laplacian(a, cv.CV_32F).var() - cv.Laplacian(u, cv.CV_32F).var(),
                ]
            )
        np.save("data/" + name, X)
        d = pd.DataFrame(
            rows,
            columns="bytes encode_ms decode_ms psnr ssim contrast_delta lap_loss".split(),
        )
        d.to_csv("data/" + name + ".csv", index=False)
        print(name, d.mean().round(3).to_dict(), flush=True)
    h = pd.read_csv("data/high.csv").bytes
    for name in profiles:
        f = "data/" + name + ".csv"
        d = pd.read_csv(f)
        d["ratio"] = h / d.bytes
        for speed in (1, 10):
            d[f"ms_{speed}Mbps"] = d.bytes * 0.008 / speed
        d.to_csv(f, index=False)


if __name__ == "__main__":
    build()

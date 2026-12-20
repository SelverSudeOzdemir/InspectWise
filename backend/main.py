import base64, json, io, threading
from functools import lru_cache
from pathlib import Path
from fastapi import FastAPI, HTTPException, UploadFile, Query
from fastapi.responses import FileResponse, StreamingResponse
from PIL import Image, UnidentifiedImageError
from inspectwise.models.common import np, pd, load, gain, meta, frame
from inspectwise.features.core import encode, features, profiles, cv
from inspectwise.algorithms.policy import methods, budgets, choose

app = FastAPI(title="InspectWise")
results = Path("docs/results")
mutex = threading.Lock()


@app.get("/health")
@app.get("/api/health")
def health():
    return {"status": "ok"}


@lru_cache
def assets():
    if not Path("data/images.npy").exists() or not Path("data/manifest.csv").exists():
        raise HTTPException(503, "Veri dosyaları bulunamadı.")
    d = pd.read_csv("data/manifest.csv")
    return d, np.load("data/images.npy", mmap_mode="r"), sorted(d.label.unique())


@lru_cache
def models():
    try:
        return tuple(load(42, k) for k in ["low", "high", "fix", "harm"])
    except Exception as e:
        raise HTTPException(
            503, "Model yüklenemedi. Yerel eğitim dosyalarını kontrol edin."
        ) from e


@app.get("/api/info")
def info():
    d, _, labels = assets()
    samples = [
        int(i) for _, gr in d[d["42"] == "dev"].groupby("label") for i in gr.index
    ]
    return dict(
        labels=labels,
        samples=samples,
        methods=methods,
        budgets=budgets,
        profiles=profiles,
    )


@app.get("/api/results/{name}")
def download(name: str):
    if (
        not (results / name).is_file()
        or Path(name).suffix not in [".png", ".csv", ".json"]
        or Path(name).name != name
    ):
        raise HTTPException(404, "Sonuç bulunamadı.")
    return FileResponse(results / name)


def uri(buf):
    return (
        "data:image/"
        + ("png" if buf[0] == 137 else "jpeg")
        + ";base64,"
        + base64.b64encode(buf).decode()
    )


def inspect(images, ids, method, budget, profile, speed, lab=False):
    if (
        method not in methods
        or profile not in ["low", "alt", "medium"]
        or budget not in budgets
        or speed not in [1, 10]
    ):
        raise HTTPException(422, "Geçersiz deney ayarı.")
    if method == "Oracle" and None in ids:
        raise HTTPException(422, "Oracle için etiket gerekli.")
    d, _, labels = assets()
    low, high, fix, harm = models()
    n, q = profiles[profile]
    lows = [encode(a, n, q) for a in images]
    highs = [encode(a, 200, 0) for a in images]
    l = np.array([len(v[1]) for v in lows])
    c = np.array([len(v[1]) for v in highs])
    x = np.array([features(v[0]) for v in lows])
    p = low.predict_proba(frame(x)).values
    z = meta(p, x, l, c, q)
    g = gain([fix, harm], z, "pair")
    B = int(c.sum() * budget // 100)

    def second(indices):
        return high.predict_proba(
            frame(np.array([features(highs[i][0]) for i in indices]))
        ).values

    y = [None if i is None else labels.index(d.label[i]) for i in ids]
    oracle = None
    if method == "Oracle":
        oracle = (second(range(len(ids))).argmax(1) == y).astype(int) - (
            p.argmax(1) == y
        ).astype(int)
    mask = choose(method, p, g, c, B, 42, oracle)
    adaptive = method not in ["High", "Low"]
    used = int(c[mask].sum()) if adaptive else 0
    assert used <= B
    hi = np.arange(len(ids)) if lab else np.where(mask)[0]
    r = dict(zip(hi, second(hi))) if len(hi) else {}
    payload = c if method == "High" else l + 4 * adaptive + c * mask
    ms = float(payload.sum() * 0.008 / speed + (50 if speed == 1 else 10) * bool(used))
    rows = []
    for j, i in enumerate(ids):
        selected = bool(mask[j])
        reason = (
            "Doğrudan PNG"
            if method == "High"
            else "Yalnız JPEG"
            if method == "Low"
            else f"{method} · bütçeye alındı"
            if selected
            else "Pozitif kazanım yok"
            if method in ["IGBR", "Gain", "Gain/B"] and g[j] <= 0
            else "Oracle · seçilmedi"
            if method == "Oracle"
            else f"{method} · bütçe dışında"
        )
        rows.append(
            dict(
                id=i,
                y=y[j],
                low=uri(lows[j][1]),
                high=uri(highs[j][1]) if lab or selected else None,
                p=p[j].tolist(),
                r=r[j].tolist() if j in r else None,
                g=float(g[j]),
                entropy=float(z.entropy[j]),
                l=int(l[j]),
                h=int(c[j]),
                bytes=int(payload[j]),
                picked=selected and adaptive,
                first=int(p[j].argmax()),
                final=int((r[j] if selected else p[j]).argmax()),
                reason=reason,
                limit=B,
                used=used,
                ms=ms,
            )
        )
    return rows


@app.get("/api/batch")
def batch(
    method: str = "IGBR",
    budget: int = 20,
    profile: str = "low",
    speed: int = 10,
    offset: int = 0,
    sample: int | None = None,
    stream: bool = False,
):
    _, images, _ = assets()
    pool = info()["samples"]
    if sample is not None and sample not in pool:
        raise HTTPException(404, "Örnek bulunamadı.")
    rng = np.random.default_rng(42)
    ids = (
        [sample]
        if sample is not None
        else np.roll(rng.permutation(pool), -offset)[:20].tolist()
    )
    with mutex:
        rows = inspect(
            images[ids], ids, method, budget, profile, speed, sample is not None
        )
    if stream:
        return StreamingResponse(
            (json.dumps(row) + "\n" for row in rows), media_type="application/x-ndjson"
        )
    return rows


@app.post("/api/upload")
def upload(
    file: UploadFile,
    profile: str = "low",
    budget: int = 100,
    method: str = "IGBR",
    speed: int = 10,
):
    raw = file.file.read(4000001)
    if len(raw) > 4000000:
        raise HTTPException(413, "En fazla 4 MB.")
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if (
                im.format not in ("JPEG", "PNG")
                or Image.MIME[im.format] != file.content_type
                or im.width * im.height > 4000000
                or min(im.size) < 16
            ):
                raise ValueError()
            a = np.array(im.convert("L").resize((200, 200)))
    except (
        OSError,
        ValueError,
        Image.DecompressionBombError,
        UnidentifiedImageError,
    ) as exc:
        raise HTTPException(
            422, "Geçerli PNG veya JPEG gerekli. En fazla 4 megapiksel."
        ) from exc
    with mutex:
        return inspect([a], [None], method, budget, profile, speed, True)[0]

from backend.research import router as research_router
app.include_router(research_router)

from backend.live import router as live_router
app.include_router(live_router)

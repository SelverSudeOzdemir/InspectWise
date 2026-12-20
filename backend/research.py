import io, json, threading, base64
from typing import Literal
from fastapi import APIRouter, UploadFile, HTTPException
from fastapi.responses import StreamingResponse, FileResponse
from PIL import Image
from v2.experiment import (
    bundle,
    frame,
    inputs,
    transform,
    predict,
    decide,
    policy,
    config,
    controls,
    learned,
    clock,
    docs,
    np,
    pd,
)
from v2.gain import entropy
from v2.data import read, codec, vector, base
from v2.policy import mckp, value
from inspectwise.algorithms.policy import exact

router = APIRouter(prefix="/api/v2")
DS = Literal["neu", "ks"]
mutex = threading.Lock()


def choice(ds):
    file = docs / (ds + "_choice.json")
    if not file.exists():
        raise HTTPException(503, "Seçim kaydı bulunamadı.")
    return json.loads(file.read_text())


def manifest(ds):
    if not (base / (ds + ".csv")).exists():
        raise HTTPException(503, "Veri manifesti eksik.")
    return pd.read_csv(base / (ds + ".csv"))


@router.get("/info")
def info(ds: DS):
    d = manifest(ds)
    return dict(
        version="V2",
        **choice(ds),
        ds=ds,
        labels=sorted(d.label.unique()) if ds == "neu" else ["Kusursuz", "Kusurlu"],
        samples=d.index[d.split == "dev"].tolist(),
        budgets=config["budgets"],
        methods=["V2"] + controls + learned,
        speeds=config["Mbps"],
        catalog=["V1 NEU", "V2 NEU", "V2 KSDD2"],
    )


@router.get("/file/{name}")
def file(name: str):
    f = docs / name
    if f.name != name or f.suffix not in [".json", ".csv", ".png"] or not f.is_file():
        raise HTTPException(404, "Deney çıktısı bulunamadı.")
    return FileResponse(f)


def preview(buf):
    return "data:image/jpeg;base64," + base64.b64encode(buf).decode()


def infer(
    ds, method, budget, speed, images, ids, lab=False, compare=False, *, live=False
):
    if (
        method not in ["V2"] + controls + learned
        or budget not in config["budgets"]
        or speed not in config["Mbps"]
    ):
        raise HTTPException(422, "Yöntem, hız veya bütçe geçersiz.")
    start = clock()
    try:
        models, (gain, T, threshold) = bundle(ds)
    except Exception as exc:
        raise HTTPException(503, "V2 ağırlıkları yüklenemedi.") from exc
    d = None if live else manifest(ds)
    chosen = choice(ds)["method"] if method == "V2" else method
    levels = [[codec(a, k, ds) for a in images] for k in "LMH"]
    costs = np.array([[len(z[1]) for z in level] for level in levels]).T
    n = len(images)
    B = int(costs[:, 2].sum() * budget // 100)
    p = np.zeros((n, 3, 6 if ds == "neu" else 2))
    pred = np.full((n, 3), -1)

    predictor_ms = [0.0] * 3

    def stage(j, ix, targets):
        if not len(ix):
            return []
        x = np.array([vector(levels[j][i][0]) for i in ix])
        model, num = models[j]
        matrix = frame(x, num)
        if live:
            called = clock()
        raw = model.predict_proba(matrix).values
        if live:
            predictor_ms[j] += 1000 * (clock() - called)
        p[ix, j] = transform(raw, T[j])
        pred[ix, j] = decide(p[ix, j], threshold[j])
        return [predict(gain, inputs(p[ix, j], x, costs[ix], j, k)) for k in targets]

    scores = stage(0, np.arange(n), [1, 2])
    second = {k: np.zeros(n) for k in scores[0]}
    firstM = np.array([], int)
    if chosen in ["cascade", "seq25", "seq50"]:
        v = value(chosen, scores[0], p[:, 0])
        firstM = np.where(
            mckp(
                v[:, None], costs[:, 1:2], int(B * (0.75 if chosen == "seq25" else 0.5))
            )
        )[0]
        assert costs[firstM, 1].sum() <= B
        if len(firstM):
            for k, a in stage(1, firstM, [2])[0].items():
                second[k][firstM] = a
    x, both = policy(
        chosen, chosen, p, pred, costs, scores + [second], B, np.random.default_rng(42)
    )
    extra = np.where(x > 0, costs[np.arange(n), x], 0) + both * costs[:, 1]
    assert extra.sum() <= B
    stage(1, np.setdiff1d(np.where(x == 1)[0], firstM), [])
    stage(2, np.where(x == 2)[0], [])
    elapsed = 1000 * (clock() - start)
    if lab:
        for j in [1, 2]:
            stage(j, np.where(pred[:, j] < 0)[0], [])
    old = None
    if compare and ds == "neu" and not lab:
        from backend.main import inspect

        old = inspect(images, ids, "IGBR", budget, "low", 10, True)
        which = exact(
            np.array([o["g"] for o in old]), np.array([o["h"] for o in old]), B
        )
        for o, t in zip(old, which):
            o["cmp"] = int(np.argmax(o["r"] if t else o["p"]))
            o["sent"] = o["l"] + 4 + int(t) * o["h"]
    rows = []
    for i, id in enumerate(ids):
        quality = []
        for j, level in enumerate(levels):
            a, b, _ = level[i]
            quality.append(
                dict(
                    model=models[j][0].model_best,
                    size=f"{a.shape[1]}×{a.shape[0]}",
                    bytes=int(costs[i, j]),
                    img=preview(b) if live or pred[i, j] >= 0 else None,
                    p=p[i, j].tolist() if pred[i, j] >= 0 else None,
                    entropy=float(entropy(p[i : i + 1, j])[0]),
                    pred=int(pred[i, j]),
                )
            )
        rows.append(
            dict(
                id=id,
                y=int(d.y[id]) if id is not None else None,
                quality=quality,
                method=chosen,
                route="L→M→H" if both[i] else ["L", "L→M", "L→H"][x[i]],
                final=int(pred[i, x[i]]),
                gain=[float(s["pair"][i]) for s in scores],
                risk=[float(s["harm"][i]) for s in scores],
                utility=[float(value(chosen, s, p[:, 0])[i]) for s in scores],
                extra=int(extra[i]),
                bytes=int(costs[i, 0] + 8 + extra[i]),
                limit=B,
                used=int(extra.sum()),
                elapsed=elapsed,
                network=float(
                    (costs[:, 0].sum() + 8 * n + extra.sum()) * 0.008 / speed
                ),
                v1=old[i]["cmp"] if old else None,
                v1bytes=old[i]["sent"] if old else None,
            )
        )
        if live:
            rows[-1].update(
                predictor_ms=predictor_ms,
                fix_prob=[float(s["fix"][i]) for s in scores],
                regression=[float(s["reg"][i]) for s in scores],
            )
            for j, q in enumerate(quality):
                q.update(
                    temperature=float(T[j]),
                    threshold=float(threshold[j]) if ds == "ks" else None,
                )
                if pred[i, j] < 0:
                    q.update(pred=None, entropy=None)
    return rows


@router.get("/batch")
def batch(
    ds: DS,
    method: str = "V2",
    budget: int = 20,
    speed: float = 5,
    offset: int = 0,
    sample: int | None = None,
    stream: bool = False,
    compare: bool = False,
):
    pool = info(ds)["samples"]
    if sample is not None and sample not in pool:
        raise HTTPException(404, "Yalnız geliştirme görüntüleri kullanılabilir.")
    ids = (
        [sample]
        if sample is not None
        else np.roll(np.random.default_rng(42).permutation(pool), -offset)[:20].tolist()
    )
    d = manifest(ds)
    try:
        images = [read(ds, d.file[i])[0] for i in ids]
    except (FileNotFoundError, KeyError) as exc:
        raise HTTPException(503, "Veri arşivi eksik.") from exc
    with mutex:
        rows = infer(
            ds, method, budget, speed, images, ids, sample is not None, compare
        )
    if stream:
        return StreamingResponse(
            (json.dumps(row) + "\n" for row in rows), media_type="application/x-ndjson"
        )
    return rows


@router.post("/upload")
def upload(
    ds: DS, file: UploadFile, method: str = "V2", budget: int = 100, speed: float = 5
):
    raw = file.file.read(4000001)
    if len(raw) > 4000000:
        raise HTTPException(413, "4 MB sınırı aşıldı.")
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if (
                im.format not in ["PNG", "JPEG"]
                or im.width * im.height > 4000000
                or min(im.size) < 32
                or max(im.size) > 8 * min(im.size)
                or im.get_format_mimetype() != file.content_type
            ):
                raise ValueError()
            a = np.array(im.convert("L"))
    except (ValueError, OSError, Image.DecompressionBombError) as exc:
        raise HTTPException(
            422, "PNG veya JPEG gerekli. En az 32 px, en fazla 4 MP, oran en fazla 8:1."
        ) from exc
    with mutex:
        return infer(ds, method, budget, speed, [a], [None], True)[0]

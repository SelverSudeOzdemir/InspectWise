import { useEffect, useState, useRef } from "react";
import { Conveyor } from "./Conveyor";
import {
  bytes,
  fmt,
  displayedLevel,
  level,
  nameOf,
  num,
  pct,
  phases,
  playback,
  explain,
  qualities,
  jpeg,
  type Event,
  type Level,
} from "./inspection";

export function Photo({
  q,
  title,
  scan = false,
  onOpen,
}: {
  q: Level;
  title: string;
  scan?: boolean;
  onOpen?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, Z] = useState(1);
  return (
    <>
      <button
        className={"photo " + (scan ? "scanning" : "")}
        aria-label={"Büyüt · " + title}
        onClick={() => {
          onOpen?.();
          Z(1);
          dialog.current?.showModal();
        }}
      >
        <img className="sample" src={q.img} alt={title} />
        <b>⤢</b>
      </button>
      <dialog ref={dialog}>
        <div className="viewer">
          <div className="zoomhead">
            <strong>
              {title} · {q.size} · {bytes(q.bytes)}
            </strong>
            <label>
              Yakınlaştır {num(zoom)}×
              <input
                type="range"
                min="1"
                max="6"
                step=".25"
                value={zoom}
                onChange={(e) => Z(+e.target.value)}
              />
            </label>
            <button
              onClick={() => {
                if (
                  document.fullscreenElement ===
                  dialog.current?.firstElementChild
                )
                  void document.exitFullscreen();
                else
                  void dialog.current?.firstElementChild
                    ?.requestFullscreen?.()
                    .catch(() => {});
              }}
            >
              Tam ekran
            </button>
            <button
              onClick={() => {
                if (
                  document.fullscreenElement ===
                  dialog.current?.firstElementChild
                )
                  void document.exitFullscreen();
                dialog.current?.close();
              }}
            >
              Kapat
            </button>
          </div>
          <div className="zoomarea">
            <img
              src={q.img}
              alt={title}
              style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
export function Probabilities({ q, labels }: { q: Level; labels: string[] }) {
  return (
    <div className="probs">
      {q.p.map((p, i) => (
        <div key={i}>
          <span>{labels[i]}</span>
          <progress max="1" value={p} />
          <b>{pct(p)}</b>
        </div>
      ))}
    </div>
  );
}
export function Line({
  rows,
  tick,
  playing,
  duration,
  labels,
  pause,
  network,
}: {
  rows: Event[];
  tick: number;
  playing: boolean;
  duration: number;
  labels: string[];
  pause: () => void;
  network: number;
}) {
  const a = playback(rows, tick),
    r = a.active;
  const step = a.step;
  const stage = displayedLevel(r, step);
  const first = r?.quality[0],
    q = r?.quality[stage];
  const label = step >= 6 && r ? labels[r.final] : "Bekleniyor";
  const limit = r?.limit || 0,
    ratio = limit ? a.used / limit : 0;
  const counts = labels.map(
    (_, i) => a.done.filter((x) => x.final === i).length,
  );
  const group = rows.length || 20;
  return (
    <>
      <div className="kpis">
        <div>
          İncelenen
          <strong>
            {a.count} / {group}
          </strong>
          <small>
            {a.known
              ? a.correct + " doğru · " + (a.count - a.correct) + " yanlış"
              : "Tamamlanan ürünler"}
          </small>
        </div>
        <div>
          Toplam aktarım<strong>{bytes(a.sent)}</strong>
          <small>{num((a.sent * 0.008) / network)} ms · ağ tahmini</small>
        </div>
        <div>
          Ek bütçe · {pct(ratio)}
          <strong>
            {r ? bytes(limit - a.used) : "—"} <em>kaldı</em>
          </strong>
          <progress
            aria-label="Ek bütçe kullanımı"
            value={a.used}
            max={limit || 1}
          />
        </div>
        <div>
          JPEG Q90 tasarrufu<strong>{pct(a.saving)}</strong>
          <small>Doğrudan yüksek kaliteye göre</small>
        </div>
        <div>
          Yeniden inceleme<strong>{a.count - a.levels[0]}</strong>
          <small>
            Düşük {a.levels[0]} · Orta {a.levels[1]} · Yüksek {a.levels[2]}
          </small>
        </div>
        <div>
          Tahmin değişimi
          <strong>{a.known ? "+" + a.fix + " / −" + a.harm : "—"}</strong>
          <small>Düzeltme / bozma</small>
        </div>
      </div>
      <section className="workcell">
        <div className="process">
          <div className="rig">
            <div className="between">
              <b>
                {r
                  ? "Ürün #" + r.id + " · " + phases[step]
                  : "Üretim hattı simülasyonu"}
              </b>
              <span className="status">
                {!r
                  ? "Hazır"
                  : a.count === group
                    ? "Tamamlandı"
                    : playing
                      ? "● Oynatılıyor"
                      : "Ⅱ Duraklatıldı"}
              </span>
            </div>
            <Conveyor
              row={r}
              step={step}
              run={playing}
              labels={labels}
              duration={Math.min(450, duration * 0.82)}
            />
            <div className="exits">
              {labels.map((s, i) => (
                <span
                  key={s}
                  className={r && step === 7 && i === r.final ? "lit" : ""}
                >
                  {s} <b>{counts[i]}</b>
                </span>
              ))}
            </div>
          </div>
          <div className="choices">
            {qualities.map((s, j) => (
              <div
                key={s}
                className={
                  "quality q" +
                  j +
                  (r && step >= 4 && j === level(r) ? " selected" : "")
                }
              >
                <div className="between">
                  <b>{s} kalite</b>
                  <span>{"LMH"[j]}</span>
                </div>
                <small>
                  Q{jpeg[j]} {r && step >= 2 ? " · " + r.quality[j].size : ""}
                </small>
                <strong>
                  {r && step >= 2
                    ? (j ? "+ " : "") + bytes(r.quality[j].bytes)
                    : "—"}
                </strong>
                {j === 0 ? (
                  <>
                    <div>
                      {r && step >= 3 ? labels[first.pred] : "İlk tahmin"}
                    </div>
                    <small>
                      {r && step >= 3
                        ? "Güven " + pct(first.p[first.pred])
                        : "AutoML bekleniyor"}
                    </small>
                  </>
                ) : (
                  <>
                    <div className="between">
                      Düzeltme{" "}
                      <b>
                        {r && step >= 4
                          ? pct(
                              Math.min(
                                1,
                                Math.max(0, r.gain[j - 1] + r.risk[j - 1]),
                              ),
                            )
                          : "—"}
                      </b>
                    </div>
                    <div className="between">
                      Bozma <b>{r && step >= 4 ? pct(r.risk[j - 1]) : "—"}</b>
                    </div>
                    <div className="between">
                      Net fark{" "}
                      <b>{r && step >= 4 ? fmt(r.gain[j - 1], 4) : "—"}</b>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="why">
            <strong>
              {r && step >= 4
                ? level(r)
                  ? qualities[level(r)] + " kaliteyi iste · +" + bytes(r.extra)
                  : "Düşük kaliteyi kabul et"
                : "Karar bekleniyor"}
            </strong>
            <span>
              {r && step >= 4
                ? explain(r)
                : "Önce düşük kaliteli JPEG incelenir. Ek dosyalar yalnızca seçildiklerinde aktarılır."}
            </span>
          </div>
        </div>
        <div className="inspector">
          <div className="between">
            <b>Kamera görünümü</b>
            <small>{r && step >= 1 ? "#" + r.id : "Beklemede"}</small>
          </div>
          {r && step >= 1 ? (
            <Photo
              q={q}
              title={"Ürün #" + r.id + " · " + qualities[stage]}
              scan={playing && step === 1}
              onOpen={pause}
            />
          ) : (
            <div className="emptycam">
              <svg viewBox="0 0 60 50" width="54">
                <path
                  d="M5 12H18L23 5H37L42 12H55V44H5Z M42 27A12 12 0 1 0 18 27A12 12 0 1 0 42 27"
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="none"
                />
              </svg>
              Tarama bekleniyor
            </div>
          )}
          <div className="between">
            <small>
              {r && step >= 1
                ? qualities[stage] + " · " + q.size + " · " + bytes(q.bytes)
                : "Geliştirme örneği"}
            </small>
            <small>{step >= 2 && r ? "Aktarıldı" : "—"}</small>
          </div>
          <div className="outcome">
            <small>Nihai tahmin</small>
            <strong
              className={
                labels.length === 2 && step >= 6 && r?.final === 1
                  ? "fault"
                  : ""
              }
            >
              {label}
            </strong>
            {r && step >= 6 && r.y != null && (
              <span className={r.final === r.y ? "good" : "fault"}>
                {r.final === r.y ? "✓ Doğru" : "✕ Yanlış"} · Etiket{" "}
                {labels[r.y]}
              </span>
            )}
          </div>
          {r && step >= 3 && (
            <>
              <b>AutoML · ağırlıklı sınıf olasılıkları</b>
              <Probabilities q={first} labels={labels} />
              <small>
                Belirsizlik {fmt(first.entropy, 3)} · Güven doğruluk ölçümü
                değildir.{" "}
                {labels.length === 2 && "Kusursuz tahmini garanti vermez."}
              </small>
            </>
          )}
        </div>
      </section>
      <details>
        <summary>Teknik ayrıntılar ve aktarım hesabı</summary>
        <p>
          Yazılım simülasyonu. Kamera ve ayrıştırma görsel temsil. 20 görüntünün
          kararları birlikte hesaplanır ve sırayla oynatılır. Sayaçlar yalnız
          çıkışı tamamlayanları içerir. Ek bütçe, partinin JPEG Q90 toplamının
          seçilen yüzdesidir. İlk JPEG ile 8 B uzunluk bilgisi ayrıca ödenir.
          Orta ve yüksek kalite sayıları iki geçişli üründe birlikte artar.
        </p>
        <p>
          Net fark, iki olay modelindeki düzeltme olasılığı eksi bozma
          olasılığıdır. Bir ürünün kesin sonucunu göstermez. Negatif olması
          kusur işareti değildir. NEU V2 kararında ayrıca regresyon skoru,
          Kolektor V2’de net fark / bayt kullanılır.
        </p>
        {r && (
          <p>
            Parti işlem süresi {num(r.elapsed)} ms · ağ tahmini {num(r.network)}{" "}
            ms · sınır {bytes(limit)}.{" "}
            {step >= 3 && (
              <>
                İlk model {first.model} (ağırlıklı AutoML birleşimi).
                Görüntülenen model {q.model}.{" "}
              </>
            )}
            {step >= 4 && (
              <>
                Yöntem {nameOf(r.method)} ({r.method}) · ilk seçenek skorları{" "}
                {r.utility.map((x) => fmt(x, 5)).join(" / ")} · seçilen yol{" "}
                {r.route}
              </>
            )}
          </p>
        )}
      </details>
      <article>
        <h3>Çıkış kaydı</h3>
        <table>
          <thead>
            <tr>
              {[
                "Ürün",
                "İlk tahmin",
                "Kalite",
                "Nihai tahmin",
                "Etiket",
                "Aktarım",
                ...(labels.length === 6 ? ["V1 · eşit sınır"] : []),
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...a.done].reverse().map((x) => (
              <tr key={x.id}>
                <td>#{x.id}</td>
                <td>{labels[x.quality[0].pred]}</td>
                <td>{x.route}</td>
                <td>{labels[x.final]}</td>
                <td>
                  {x.y == null
                    ? "—"
                    : (x.final === x.y ? "✓ " : "✕ ") + labels[x.y]}
                </td>
                <td>{bytes(x.bytes)}</td>
                {x.v1 != null && (
                  <td>
                    {labels[x.v1]} · {bytes(x.v1bytes!)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </>
  );
}
export function Difference({ a, b }: { a: Level; b: Level }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let valid = true;
    const imgs = [a, b].map((q) => {
      const im = new Image();
      im.src = q.img;
      return im;
    });
    Promise.all(imgs.map((i) => i.decode())).then(() => {
      if (!valid || !canvas.current) return;
      const el = canvas.current;
      el.width = imgs[1].width;
      el.height = imgs[1].height;
      const ctx = el.getContext("2d", { willReadFrequently: true })!;
      const [l, h] = imgs.map((im) => {
        ctx.drawImage(im, 0, 0, el.width, el.height);
        return ctx.getImageData(0, 0, el.width, el.height);
      });
      for (let i = 0; i < h.data.length; i++)
        if (i % 4 !== 3) h.data[i] = Math.abs(l.data[i] - h.data[i]);
      ctx.putImageData(h, 0, 0);
    });
    return () => {
      valid = false;
    };
  }, [a, b]);
  return (
    <article>
      <h3>Görüntü farkı · düşük ve yüksek kalite</h3>
      <canvas ref={canvas} aria-label="Mutlak piksel farkları" />
      <p>
        Düşük görüntü yüksek çözünürlüğe ölçeklendi. Açık alanlar daha büyük
        piksel farklarıdır. Bu harita kusur konumunu göstermez.
      </p>
    </article>
  );
}

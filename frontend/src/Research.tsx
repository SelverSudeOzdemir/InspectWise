import { useEffect, useRef, useState } from "react";
import { readBatch } from "./stream";
import {
  request,
  trLabels,
  bytes,
  fmt,
  pct,
  num,
  qualities,
  jpeg,
  nameOf,
  explain,
  phases,
  type Event,
  type Metric,
} from "./inspection";
import {
  Overview,
  Compare,
  Models,
  Findings,
  About,
  Pick,
  csv,
  type Evidence,
} from "./Evidence";
import { Line, Photo, Difference, Probabilities } from "./Line";
import "./research.css";
import { Live } from "./Live";

const tabs = [
  "Genel bakış",
  "Canlı üretim hattı",
  "Görüntü laboratuvarı",
  "Algoritma karşılaştırması",
  "AutoML laboratuvarı",
  "Akademik bulgular",
  "Karar yöntemi",
  "Gerçek görüntü analizi",
];
function Lab({ r, labels }: { r: Event; labels: string[] }) {
  return (
    <>
      <div className="why">
        <strong>
          {r.route} · {labels[r.final]} · {bytes(r.bytes)}
        </strong>
        <span>
          Etiket{" "}
          {r.y == null
            ? "bilinmiyor · harici görüntü, doğruluk ölçülemez. Veri kümesi dışındaki görüntülere genelleme doğrulanmadı."
            : labels[r.y]}{" "}
          · {explain(r)}
        </span>
      </div>
      <p>
        Tek ürün bütçesi. Karşılaştırma için üç sürüm de hesaplandı. Aktarıma
        yalnızca seçilen yol dahildir.
      </p>
      <div className="choices lab">
        {r.quality.map((q, i) => (
          <article className={"q" + i} key={i}>
            <h3>
              {qualities[i]} kalite · JPEG Q{jpeg[i]}
            </h3>
            <Photo title={qualities[i]} q={q} />
            <p>
              {q.size} · {bytes(q.bytes)} · Q90 / dosya{" "}
              {fmt(r.quality[2].bytes / q.bytes)}×
            </p>
            <small>Etiket {r.y == null ? "bilinmiyor" : labels[r.y]}</small>
            <h3>
              {labels[q.pred]} · {pct(q.p[q.pred])}
            </h3>
            <Probabilities q={q} labels={labels} />
            <p>
              Entropi {fmt(q.entropy, 4)} · {q.model}
            </p>
            {i > 0 && (
              <p>
                Ek maliyet {bytes(q.bytes)} · Net fark {fmt(r.gain[i - 1], 4)} ·
                Bozma {pct(r.risk[i - 1])} · Skor {fmt(r.utility[i - 1], 5)}
              </p>
            )}
          </article>
        ))}
      </div>
      <Difference a={r.quality[0]} b={r.quality[2]} />
    </>
  );
}
export function Research() {
  const [ds, D] = useState("ks"),
    [tab, T] = useState(0),
    [data, S] = useState<Evidence>(),
    [error, E] = useState(""),
    [retry, R] = useState(0);
  const [budget, B] = useState(20),
    [network, N] = useState(5),
    [tempo, V] = useState(1),
    [method, M] = useState("V2"),
    [sample, J] = useState(0);
  const [rows, A] = useState<Event[]>([]),
    [tick, K] = useState(0),
    [playing, P] = useState(false),
    [busy, W] = useState(false),
    [lab, L] = useState<Event>(),
    [full, F] = useState(false),
    [demo, H] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    offset = useRef(0);
  const duration = 620 / tempo,
    finished = rows.length > 0 && tick >= rows.length * phases.length;
  function clear() {
    P(false);
    A([]);
    K(0);
    E("");
    L(undefined);
    H(false);
  }
  function reset() {
    clear();
    offset.current = 0;
  }
  useEffect(() => {
    let valid = true;
    const json = (url: string) => request(url).then((r) => r.json());
    const table = (name: string) =>
      request("file/" + name + ".csv")
        .then((r) => r.text())
        .then(csv);
    Promise.all([
      json("info?ds=" + ds),
      ...["metrics", "stats", "models"].map((k) =>
        json("file/" + ds + "_" + k + ".json"),
      ),
      table("v1_matched"),
      table(ds + "_sensitivity"),
    ])
      .then(([info, results, stats, models, v1, tests]) => {
        if (!valid) return;
        J(info.samples[0]);
        S({
          info: { ...info, labels: trLabels(info.labels) },
          results,
          stats,
          models,
          v1: v1 as Metric[],
          test: tests.find(
            (t: Record<string, unknown>) => t.control === info.baseline,
          ),
        });
      })
      .catch((e) => {
        if (valid) E("Deney kayıtları yüklenemedi. " + e.message);
      });
    return () => {
      valid = false;
    };
  }, [ds, retry]);
  useEffect(() => {
    if (!playing) return;
    if (finished) {
      P(false);
      return;
    }
    const timer = setTimeout(() => K((t) => t + 1), duration);
    return () => clearTimeout(timer);
  }, [playing, finished, tick, duration]);
  useEffect(() => {
    root.current
      ?.querySelector(".machine")
      ?.getAnimations({ subtree: true })
      .forEach((a) => (playing ? a.play() : a.pause()));
  }, [playing]);
  useEffect(() => {
    const sync = () => {
      if (
        !document.fullscreenElement ||
        document.fullscreenElement === root.current
      )
        F(!!document.fullscreenElement);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) F(false);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  function presentation() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (full) F(false);
    else {
      F(true);
      root.current?.requestFullscreen?.().catch(() => F(true));
      window.scrollTo(0, 0);
    }
  }
  async function run(scenario = false, file?: File) {
    if (tab === 1 && !scenario && rows.length && !finished) {
      P(!playing);
      return;
    }
    clear();
    W(true);
    if (scenario) {
      M("V2");
      B(20);
      N(5);
      V(1);
      H(true);
    }
    const params = new URLSearchParams({
      ds,
      method: scenario ? "V2" : method,
      budget: String(scenario ? 20 : budget),
      speed: String(scenario ? 5 : network),
    });
    try {
      if (tab === 1) {
        const start = scenario ? 20 : offset.current;
        const response = await request(
          "batch?" + params + "&stream=true&compare=true&offset=" + start,
        );
        let batch: Event[] = [];
        await readBatch<Event>(response.body!, (x) => {
          batch = x;
        });
        A(batch);
        offset.current = start + 20;
        P(true);
      } else {
        const body = new FormData();
        if (file) body.append("file", file);
        const response = file
          ? await request("upload?" + params, { method: "POST", body })
          : await request("batch?" + params + "&sample=" + sample);
        const result = await response.json();
        L(Array.isArray(result) ? result[0] : result);
      }
    } catch (e) {
      E("İşlem tamamlanamadı. " + (e as Error).message);
    } finally {
      W(false);
    }
  }
  const info = data?.info;
  function go(i: number) {
    if (data) E("");
    T(i);
    P(false);
    window.scrollTo(0, 0);
  }
  return (
    <div ref={root} className={"v2 " + (full ? "presentation" : "")}>
      <aside>
        <h1>InspectWise</h1>
        <small>ARAŞTIRMA · V2</small>
        <nav>
          {tabs.map((s, i) => (
            <button
              key={s}
              disabled={busy}
              aria-current={tab === i ? "page" : undefined}
              className={tab === i ? "active" : ""}
              onClick={() => go(i)}
            >
              <b aria-hidden>{["▦", "▷", "▧", "⇄", "◇", "▤", "ⓘ", "⊕"][i]}</b>
              {s}
            </button>
          ))}
        </nav>
        <a href="/">← V1 çalışma alanı</a>
      </aside>
      <main>
        <header>
          <h2>{tabs[tab]}</h2>
          {tab !== 7 && (
            <button
              disabled={busy}
              className="light"
              title="Veri kümesini değiştir"
              onClick={() => {
                reset();
                S(undefined);
                M("V2");
                D(ds === "ks" ? "neu" : "ks");
              }}
            >
              {ds === "ks"
                ? "KolektorSDD2 · kusur tespiti"
                : "NEU · altı kusur"}{" "}
              ⇄
            </button>
          )}
        </header>
        {tab === 7 && <Live />}
        {tab === 7 ? null : error ? (
          <div role="alert">
            {error}{" "}
            {!data && (
              <button
                onClick={() => {
                  E("");
                  R(retry + 1);
                }}
              >
                Tekrar dene
              </button>
            )}
          </div>
        ) : (
          !data && "Deneyler yükleniyor…"
        )}
        {data && info && (
          <>
            {tab === 0 && (
              <>
                <fieldset>
                  <Pick
                    name="Ek bütçe"
                    val={budget}
                    list={info.budgets}
                    render={(s) => "%" + s}
                    set={(s) => {
                      reset();
                      B(+s);
                    }}
                  />
                  <p>
                    {ds === "ks" ? "Bağımsız test" : "Keşifsel test"} · özgün
                    görüntüler · sıra tohumu 42
                  </p>
                </fieldset>
                <Overview data={data} budget={budget} start={() => go(1)} />
              </>
            )}
            {(tab === 1 || tab === 2) && (
              <fieldset disabled={busy}>
                <Pick
                  name="Algoritma"
                  list={info.methods}
                  val={method}
                  set={(s) => {
                    reset();
                    M(s);
                  }}
                  render={nameOf}
                />
                <Pick
                  name="Ek bütçe"
                  list={info.budgets}
                  val={budget}
                  set={(s) => {
                    reset();
                    B(+s);
                  }}
                  render={(s) => "%" + s}
                />
                <Pick
                  name="Ağ · Mbps"
                  list={info.speeds}
                  val={network}
                  set={(s) => {
                    reset();
                    N(+s);
                  }}
                  render={(s) => num(+s)}
                />
                {tab === 1 ? (
                  <>
                    <Pick
                      name="Oynatma"
                      list={[0.5, 1, 2, 4]}
                      val={tempo}
                      set={(s) => V(+s)}
                      render={(s) => num(+s) + "×"}
                    />
                    <button onClick={() => run()}>
                      {playing && !finished
                        ? "Duraklat"
                        : finished
                          ? "Yeni parti"
                          : rows.length
                            ? "Devam et"
                            : "Başlat"}
                    </button>
                    <button className="light" onClick={reset}>
                      Sıfırla
                    </button>
                    <button className="demo" onClick={() => run(true)}>
                      20’li demo
                    </button>
                    <button className="light" onClick={presentation}>
                      {full ? "Sunumdan çık" : "Tam ekran"}
                    </button>
                  </>
                ) : (
                  <>
                    <Pick
                      name="Geliştirme örneği"
                      list={info.samples}
                      val={sample}
                      set={(s) => {
                        J(+s);
                        L(undefined);
                      }}
                    />
                    <button onClick={() => run()}>İncele</button>
                    <label>
                      Harici görüntü · en fazla 4 MB
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void run(false, f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </>
                )}
              </fieldset>
            )}
            {busy && <p role="status">Model kararları hesaplanıyor…</p>}
            {tab === 1 && (
              <>
                <p className="note">
                  {demo
                    ? "Açıklayıcı demo · 21–40 · performans testi değildir"
                    : "20 geliştirme görüntüsü"}{" "}
                  · Parti kararları sırayla oynatılır. Sayaçlar çıkışta
                  güncellenir.
                </p>
                <Line
                  rows={rows}
                  tick={tick}
                  playing={playing}
                  duration={duration}
                  pause={() => P(false)}
                  network={network}
                  labels={info.labels}
                />
              </>
            )}
            {tab === 2 &&
              (lab ? (
                <Lab r={lab} labels={info.labels} />
              ) : (
                <article>
                  Bir geliştirme örneğini inceleyin veya bir görüntü yükleyin.
                  Üç JPEG sürümünü aynı ölçekte karşılaştırabilirsiniz.
                </article>
              ))}
            {tab === 3 && (
              <Compare
                data={data}
                budget={budget}
                B={(n) => {
                  reset();
                  B(n);
                }}
              />
            )}
            {tab === 4 && <Models data={data} />}
            {tab === 5 && <Findings data={data} />}
            {tab === 6 && <About />}
          </>
        )}
      </main>
    </div>
  );
}

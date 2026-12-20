import { useState, useEffect } from "react";
import { readBatch } from "./stream";
import "./research.css";
type Info = {
  method: string;
  baseline: string;
  ds: string;
  labels: string[];
  methods: string[];
  samples: number[];
  budgets: number[];
  speeds: number[];
};
type Metric = {
  method: string;
  mode: string;
  seed: number;
  budget: number;
  accuracy: number;
  macro: number;
  balanced: number;
  recall: number | null;
  avg: number;
  saving: number;
  vsPNG: number;
  vsSource: number;
  rate: number;
  harm: number;
  fix: number;
  limit: number;
  used: number;
  L: number;
  M: number;
  H: number;
  MH: number;
  fn: number;
  fp: number;
  policy_ms: number;
  bytes: number;
};
type Level = {
  pred: number;
  entropy: number;
  p: number[];
  bytes: number;
  model: string;
  img: string;
  size: string;
};
type Event = {
  id: number | null;
  y: number | null;
  quality: Level[];
  method: string;
  route: string;
  final: number;
  gain: number[];
  utility: number[];
  risk: number[];
  extra: number;
  bytes: number;
  limit: number;
  used: number;
  elapsed: number;
  network: number;
  v1: number | null;
  v1bytes: number | null;
};
type Model = {
  name: string;
  best: string;
  fit: number;
  n: number;
  size: number;
  weights: object[];
  board: { model: string; score_val: number; fit_time: number }[];
};
type Stats = { lower: number; upper: number; p: number; effect: number };
const tabs = [
  "Genel bakış",
  "Canlı üretim hattı",
  "Görüntü laboratuvarı",
  "Politika karşılaştırması",
  "AutoML laboratuvarı",
  "Akademik bulgular",
  "Karar yöntemi",
];
const path = "/api/v2/";
const pct = (x: number | null) =>
  x == null ? "—" : "%" + (100 * x).toFixed(2);
const num = (x: number) =>
  x.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
async function request(url: string, options?: RequestInit) {
  const r = await fetch(path + url, options);
  if (!r.ok)
    throw new Error(
      (await r.json().catch(() => ({}))).detail || "İstek başarısız",
    );
  return r;
}
function Cards({ items }: { items: [string, string][] }) {
  return (
    <section className="cards">
      {items.map(([title, val]) => (
        <div key={title}>
          <small>{title}</small>
          <strong>{val}</strong>
        </div>
      ))}
    </section>
  );
}
function Select({
  name,
  list,
  val,
  set,
}: {
  name: string;
  list: (number | string)[];
  val: string | number;
  set: (x: string) => void;
}) {
  return (
    <label>
      {name}
      <select value={val} onChange={(e) => set(e.target.value)}>
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
export function Research() {
  const [ds, setDs] = useState("ks"),
    [tab, T] = useState(0),
    [info, I] = useState<Info>(),
    [metrics, D] = useState<Metric[]>([]),
    [stats, S] = useState<Stats>(),
    [models, M] = useState<Model[]>([]),
    [err, E] = useState(""),
    [budget, B] = useState(20),
    [seed, F] = useState(42),
    [mode, G] = useState("clean"),
    [method, A] = useState("V2"),
    [network, N] = useState(5),
    [speed, V] = useState(2),
    [events, R] = useState<Event[]>([]),
    [playing, P] = useState(false),
    [tick, K] = useState(0),
    [sample, J] = useState(0),
    [lab, L] = useState<Event>(),
    [busy, W] = useState(false),
    [model, U] = useState("L"),
    [fig, H] = useState("performance"),
    [offset, O] = useState(0);
  const fail = (e: Error) => {
    E(e.message + " · Yerel API, sonuçlar ve model dosyalarını kontrol edin.");
    P(false);
  };
  const reset = () => {
    P(false);
    R([]);
    K(0);
    L(undefined);
    E("");
  };
  useEffect(() => {
    let active = true;
    Promise.all(
      [
        "info?ds=" + ds,
        ...["metrics", "stats", "models"].map(
          (k) => "file/" + ds + "_" + k + ".json",
        ),
      ].map((url) => request(url).then((r) => r.json())),
    )
      .then(([info, data, stats, models]) => {
        if (active) {
          I(info);
          D(data);
          S(stats);
          M(models);
          J(info.samples[0]);
        }
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [ds]);
  useEffect(() => {
    if (!playing) return;
    if (tick >= events.length * 6) {
      P(false);
      return;
    }
    const t = setTimeout(() => K((n) => n + 1), 900 / speed);
    return () => clearTimeout(t);
  }, [tick, playing, speed, events]);
  const params = new URLSearchParams({
    ds,
    method,
    budget: String(budget),
    speed: String(network),
  });
  async function start() {
    if (events.length && tick < events.length * 6) {
      P(!playing);
      return;
    }
    reset();
    W(true);
    try {
      const response = await request(
        "batch?" + params + "&stream=true&compare=true&offset=" + offset,
      );
      await readBatch<Event>(response.body!, R);
      O(offset + 20);
      P(true);
    } catch (e) {
      fail(e as Error);
    } finally {
      W(false);
    }
  }
  async function analyze(file?: File) {
    E("");
    L(undefined);
    W(true);
    try {
      const body = new FormData();
      if (file) body.append("file", file);
      const answer = await (
        file
          ? request("upload?" + params, { method: "POST", body })
          : request("batch?" + params + "&sample=" + sample)
      ).then((r) => r.json());
      L(file ? answer : answer[0]);
    } catch (e) {
      fail(e as Error);
    } finally {
      W(false);
    }
  }
  const selected = metrics.filter(
    (x) => x.seed === seed && x.mode === mode && x.budget === budget,
  );
  const iw = metrics.find(
    (x) =>
      x.seed === 42 &&
      x.budget === budget &&
      x.method === "V2" &&
      x.mode === "clean",
  );
  const current = models.find((x) => x.name === model);
  const step = tick === events.length * 6 ? 5 : tick % 6;
  const now = events[Math.min(Math.floor(tick / 6), events.length - 1)];
  const done = events.slice(0, Math.floor(tick / 6));
  const labels = info?.labels || [];
  const demo = tab === 1 || tab === 2;
  const shown = now
    ? step === 5
      ? now.route.endsWith("H")
        ? 2
        : now.route.endsWith("M")
          ? 1
          : 0
      : step === 4 && now.route.includes("M")
        ? 1
        : 0
    : 0;
  return (
    <div className="shell v2">
      <aside>
        <h1>InspectWise</h1>
        <small>V2 / ARAŞTIRMA</small>
        <nav>
          {tabs.map((name, i) => (
            <button
              key={name}
              className={tab === i ? "active" : ""}
              disabled={busy}
              onClick={() => {
                P(false);
                T(i);
                F(42);
                G("clean");
              }}
            >
              <b>0{i + 1}</b>
              {name}
            </button>
          ))}
        </nav>
        <a className="back" href="/">
          ← V1 çalışma alanı
        </a>
      </aside>
      <main>
        <header>
          <div>
            <small>
              {demo ? "CANLI DEMO · GELİŞTİRME" : "ARAŞTIRMA KAYITLARI"} / V2
            </small>
            <h2>{tabs[tab]}</h2>
          </div>
          <button
            disabled={busy}
            className="light"
            onClick={() => {
              reset();
              I(undefined);
              D([]);
              G("clean");
              F(42);
              O(0);
              A("V2");
              setDs(ds === "ks" ? "neu" : "ks");
            }}
          >
            {ds === "ks" ? "KolektorSDD2" : "NEU-DET"} ⇄
          </button>
        </header>
        {err && <p role="alert">{err}</p>}
        {!info && !err && <p>Deneyler yükleniyor…</p>}
        {info && iw && stats && (
          <>
            <div className="bar">
              <span className="badge">
                {ds === "ks" ? "KSDD2 · kusur varlığı" : "NEU · altı kusur"}
              </span>
              <span>
                {demo
                  ? "Test dışı örnekler"
                  : ds === "ks"
                    ? "Resmî test · 1.004 görüntü"
                    : "Keşifsel test · 360 görüntü"}
              </span>
              <span>V2 / {info.method}</span>
            </div>
            {tab < 4 && (
              <fieldset disabled={busy}>
                {demo && (
                  <Select
                    name="Politika"
                    list={info.methods}
                    val={method}
                    set={(x) => {
                      reset();
                      A(x);
                    }}
                  />
                )}
                <Select
                  name="Ek bütçe (%)"
                  val={budget}
                  list={mode === "clean" ? info.budgets : [20]}
                  set={(x) => {
                    reset();
                    B(+x);
                  }}
                />
                {demo && (
                  <Select
                    name="Ağ (Mbit/s)"
                    val={network}
                    list={info.speeds}
                    set={(x) => {
                      reset();
                      N(+x);
                    }}
                  />
                )}
                {tab === 1 && (
                  <Select
                    name="Hız (×)"
                    val={speed}
                    list={[1, 2, 4, 8]}
                    set={(x) => V(+x)}
                  />
                )}
                {tab === 3 && (
                  <>
                    <Select
                      name="Sıra tohumu"
                      val={seed}
                      list={[42, 17, 73]}
                      set={(x) => {
                        F(+x);
                        G("clean");
                      }}
                    />
                    <Select
                      name="Koşul"
                      val={mode}
                      list={[
                        ...new Set(
                          metrics
                            .filter((x) => x.seed === seed)
                            .map((x) => x.mode),
                        ),
                      ]}
                      set={(x) => {
                        G(x);
                        B(20);
                      }}
                    />
                  </>
                )}
              </fieldset>
            )}
            {tab === 0 && (
              <>
                <Cards
                  items={[
                    ["Doğruluk", pct(iw.accuracy)],
                    ["Macro F1", iw.macro.toFixed(4)],
                    ["Dengeli doğruluk", pct(iw.balanced)],
                    ["Kusur recall", pct(iw.recall)],
                  ]}
                />
                <article className="intro">
                  <small>V2 · JPEG Q90 REFERANSI</small>
                  <h2>{pct(iw.saving)} daha az aktarım</h2>
                  <p>
                    {num(iw.avg)} B / görüntü · {num(iw.used)} / {num(iw.limit)}{" "}
                    B ek bütçe
                  </p>
                  <div className="dist">
                    {[iw.L, iw.M, iw.H].map((n, i) => (
                      <span key={i} style={{ flex: n }} />
                    ))}
                  </div>
                  <p>
                    L {iw.L} · M {iw.M} · H {iw.H} &nbsp; | &nbsp; {iw.fix}{" "}
                    düzeltme, {iw.harm} bozma
                  </p>
                  <button onClick={() => T(1)}>Hattı aç →</button>
                </article>
                <article>
                  <h2>%20 bütçede önceden seçilen kontrol</h2>
                  <p>
                    {info.baseline} ile{" "}
                    {ds === "ks" ? "dengeli doğruluk" : "doğruluk"} farkı{" "}
                    {num(100 * stats.effect)} puan. %95 aralık [
                    {num(100 * stats.lower)}, {num(100 * stats.upper)}].
                  </p>
                  <p>
                    {ds === "ks"
                      ? "Doğrudan M, daha yüksek kusur recall değerine sahip. Tek kontrol karşısındaki fark genel üstünlük göstermez."
                      : "Bu test V1 geliştirmesinde görüldü. Bağımsız doğrulama değildir."}
                  </p>
                  <img
                    className="chart"
                    src={path + "file/" + ds + "_performance.png"}
                    alt="Bütçe eğrisi"
                  />
                </article>
              </>
            )}
            {tab === 1 && (
              <>
                <div className="actions">
                  <button disabled={busy} onClick={start}>
                    {busy
                      ? "Parti hesaplanıyor…"
                      : playing
                        ? "Duraklat"
                        : tick && tick < 120
                          ? "Devam et"
                          : "Başlat"}
                  </button>
                  <button
                    className="light"
                    disabled={busy}
                    onClick={() => {
                      reset();
                      O(0);
                    }}
                  >
                    Sıfırla
                  </button>
                  20 yüzey · kararların sıralı gösterimi
                </div>
                <article className="line">
                  <div className="steps">
                    {[
                      "İlk JPEG",
                      "AutoML",
                      "Kazanç ve risk",
                      "Kalite seçimi",
                      "Ek aktarım",
                      "Kabul",
                    ].map((title, i) => (
                      <span key={i} className={now && step === i ? "on" : ""}>
                        {title}
                      </span>
                    ))}
                  </div>
                  <div className="rail">
                    {now && (
                      <img
                        alt="İncelenen yüzey"
                        src={now.quality[shown].img}
                        style={{ left: ((step + 0.5) / 6) * 100 + "%" }}
                      />
                    )}
                  </div>
                  <div className={"belt " + (playing ? "moving" : "")} />
                  <h2>
                    {now
                      ? "#" +
                        now.id +
                        " · " +
                        (step >= 3 ? now.route : "L") +
                        " · " +
                        labels[step === 5 ? now.final : now.quality[0].pred]
                      : "Hat hazır"}
                  </h2>
                  {now && (
                    <p>
                      {now.method} · M/H net{" "}
                      {now.gain.map((n) => n.toFixed(3)).join(" / ")} · bozma
                      riski {now.risk.map(pct).join(" / ")} ·{" "}
                      {now.extra
                        ? "Ek " + num(now.extra) + " B"
                        : "İlk karar korundu"}{" "}
                      · {now.quality[shown].model}
                    </p>
                  )}
                </article>
                <Cards
                  items={[
                    ["İncelenen", done.length + " / 20"],
                    [
                      "Doğruluk",
                      done.length
                        ? pct(
                            done.filter((e) => e.final === e.y).length /
                              done.length,
                          )
                        : "—",
                    ],
                    [
                      "Partide kalan",
                      now ? num(now.limit - now.used) + " B" : "—",
                    ],
                    ["Tahmini ağ", now ? num(now.network) + " ms" : "—"],
                    [
                      "Aktarım",
                      num(done.reduce((n, e) => n + e.bytes, 0)) + " B",
                    ],
                    [
                      "Tekrar",
                      done.length
                        ? pct(done.filter((e) => e.extra).length / done.length)
                        : "—",
                    ],
                    [
                      "Parti işlem süresi",
                      now ? num(now.elapsed) + " ms" : "—",
                    ],
                    [
                      "JPEG tasarrufu",
                      done.length
                        ? pct(
                            1 -
                              done.reduce((n, e) => n + e.bytes, 0) /
                                done.reduce(
                                  (n, e) => n + e.quality[2].bytes,
                                  0,
                                ),
                          )
                        : "—",
                    ],
                  ]}
                />
                <article>
                  <h2>Son kararlar</h2>
                  <table>
                    <thead>
                      <tr>
                        <th>Kimlik</th>
                        <th>Geçiş</th>
                        <th>İlk</th>
                        <th>Kabul</th>
                        <th>Etiket</th>
                        <th>Bayt</th>
                        {ds === "neu" && <th>V1 · aynı sınır</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {[...done].reverse().map((e) => (
                        <tr key={e.id}>
                          <td>{e.id}</td>
                          <td>{e.route}</td>
                          <td>{labels[e.quality[0].pred]}</td>
                          <td>{labels[e.final]}</td>
                          <td>{labels[e.y!]}</td>
                          <td>{e.bytes}</td>
                          {e.v1 !== null && (
                            <td>
                              {labels[e.v1]} · {e.v1bytes} B
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              </>
            )}
            {tab === 2 && (
              <>
                <article>
                  <fieldset disabled={busy}>
                    <Select
                      name="Geliştirme kimliği"
                      val={sample}
                      list={info.samples}
                      set={(x) => {
                        J(+x);
                        L(undefined);
                      }}
                    />
                    <button onClick={() => analyze()}>İncele</button>
                    <label>
                      JPEG / PNG · 4 MB
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) analyze(f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </fieldset>
                  Üç önizleme karşılaştırma için hesaplanır. Yalnız satın alınan
                  kalite aktarım maliyetine girer.
                </article>
                {lab && (
                  <>
                    <article>
                      <h2>
                        {lab.route} · {labels[lab.final]}
                      </h2>
                      {lab.bytes} B · {lab.method} · Etiket{" "}
                      {lab.y === null ? "bilinmiyor" : labels[lab.y]}
                    </article>
                    <section className="levels">
                      {lab.quality.map((q, i) => (
                        <article key={i}>
                          <h2>
                            {"LMH"[i]} · {q.size}
                          </h2>
                          <img className="sample" src={q.img} alt={q.size} />
                          <h3>{labels[q.pred]}</h3>
                          <small>{q.model}</small>
                          <p>
                            {num(q.bytes)} B · Entropi {q.entropy.toFixed(3)}
                          </p>
                          {i > 0 && (
                            <p>
                              Net {lab.gain[i - 1].toFixed(3)} · Risk{" "}
                              {pct(lab.risk[i - 1])} · Skor{" "}
                              {lab.utility[i - 1].toFixed(3)}
                            </p>
                          )}
                          {q.p.map((p, k) => (
                            <div key={k}>
                              {labels[k]} {pct(p)}
                              <progress max={1} value={p} />
                            </div>
                          ))}
                        </article>
                      ))}
                    </section>
                  </>
                )}
              </>
            )}
            {tab === 3 && (
              <article>
                <h2>Ortak ek bayt sınırı · {mode}</h2>
                <p>
                  Doğrudan profiller sınır dışı referanslar. Oracle, gerçek
                  etikete göre doğru sayısı üst sınırıdır. IGBR-style yeni
                  modellerle aynı karar fikrini sınar.
                </p>
                <table>
                  <thead>
                    <tr>
                      {[
                        "Politika",
                        "Acc",
                        "F1",
                        "Dengeli",
                        "Recall +",
                        "B",
                        "Tasarruf",
                        "Tekrar",
                        "Bozma",
                        "Karar ms",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selected.map((r) => (
                      <tr
                        key={r.method}
                        className={r.method === "V2" ? "hi" : ""}
                      >
                        <td>{r.method}</td>
                        <td>{pct(r.accuracy)}</td>
                        <td>{r.macro.toFixed(4)}</td>
                        <td>{pct(r.balanced)}</td>
                        <td>{pct(r.recall)}</td>
                        <td>{num(r.bytes)}</td>
                        <td>{pct(r.saving)}</td>
                        <td>{pct(r.rate)}</td>
                        <td>{pct(r.harm / (r.H + r.L + r.M))}</td>
                        <td>{num(r.policy_ms)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {ds === "neu" && (
                  <a href={path + "file/v1_matched.csv"} download>
                    V1 · eşit ek bütçe CSV
                  </a>
                )}
              </article>
            )}
            {tab === 4 && current && (
              <article>
                <Select
                  name="AutoGluon"
                  val={model}
                  set={U}
                  list={models.map((m) => m.name)}
                />
                <h2>{current.best}</h2>
                <p>
                  {current.n} özellik · {num(current.fit)} s ·{" "}
                  {num(current.size / 1e6)} MB · Ölçüt log loss
                </p>
                <p>Ağırlıklar {JSON.stringify(current.weights)}</p>
                <table>
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Kayıp</th>
                      <th>Fit s</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.board.map((r) => (
                      <tr key={r.model}>
                        <td>{r.model}</td>
                        <td>{(-r.score_val).toFixed(5)}</td>
                        <td>{num(r.fit_time)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <h3>Geçiş modelleri · geliştirme AP</h3>
                <img
                  className="chart"
                  src={path + "file/" + ds + "_ranking.png"}
                  alt="Sıralama"
                />
                <a href={path + "file/" + ds + "_cal.csv"} download>
                  Kalibrasyon CSV
                </a>{" "}
                ·{" "}
                <a href={path + "file/" + ds + "_times.csv"} download>
                  Özellik ve model süreleri
                </a>
              </article>
            )}
            {tab === 5 && (
              <article>
                <Select
                  name="Deney grafiği"
                  val={fig}
                  set={H}
                  list={[
                    "performance",
                    "macro",
                    "balanced",
                    "pareto",
                    "saving",
                    "usage",
                    "changes",
                    "ranking",
                    "matrix",
                    "ablation",
                    "interval",
                    "network",
                    "stress",
                    "training",
                    "classes",
                    "latency",
                    ds === "ks" ? "recall" : "versions",
                  ]}
                />
                <img
                  className="chart"
                  src={path + "file/" + ds + "_" + fig + ".png"}
                  alt={fig}
                />
                <div className="actions">
                  {[
                    "metrics.csv",
                    "metrics.json",
                    "stats.json",
                    "models.json",
                    "ranking.csv",
                  ].map((k) => (
                    <a key={k} href={path + "file/" + ds + "_" + k} download>
                      {k}
                    </a>
                  ))}
                </div>
              </article>
            )}
            {tab === 6 && (
              <article>
                <h2>L → karar → M veya H</h2>
                <p>
                  Önce kısa kenarı 64 piksel JPEG Q30 gelir. M, 128 piksel Q60;
                  H, özgün çözünürlükte Q90. Her adaptif örnekte iki uzunluk
                  için 8 B eklenir.
                </p>
                <h3>Beklenen kazanç = P(düzeltme) − P(bozma)</h3>
                <p>
                  Kat dışı tahminlerle öğrenilen puanlar için Σ maliyet ≤ bütçe.
                  NEU regresyon ve ayrık optimizasyon, KSDD2 ayrı olay
                  olasılıkları ve bayt başına açgözlü seçim kullanır. Sıralı ve
                  ek risk cezalı yöntemler deney adayıdır.
                </p>
                <p>
                  Göreli doğruluk fikri{" "}
                  <a href="https://arxiv.org/abs/2307.02764">Diff-01</a>{" "}
                  çalışmasına dayanır. Burada tam dosya maliyetiyle üç kalite ve
                  iki görev sınanır. Ağ hızları simülasyondur. Kusursuz ürün
                  ayrımı yalnız KSDD2 içindir.
                </p>
              </article>
            )}
          </>
        )}
      </main>
    </div>
  );
}

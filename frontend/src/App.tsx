import { readBatch } from "./stream";
import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import "./style.css";
type Row = {
  id: number | null;
  y: number | null;
  first: number;
  final: number;
  low: string;
  high: string;
  p: number[];
  r: number[];
  entropy: number;
  g: number;
  l: number;
  h: number;
  bytes: number;
  used: number;
  limit: number;
  ms: number;
  picked: boolean;
  reason: string;
};
type Info = {
  labels: string[];
  samples: number[];
  methods: string[];
  budgets: number[];
};
type Score = {
  seed: number;
  mode: string;
  method: string;
  budget: number;
  accuracy: number;
  f1: number;
  rate: number;
  saving: number;
  total: number;
  fix: number;
  harm: number;
  avg: number;
};
type Model = {
  name: string;
  seed: number;
  best: string;
  fit: number;
  ms: number;
  size: number;
  rss: number;
  board: {
    model: string;
    score_val: number;
    fit_time: number;
    pred_time_val: number;
  }[];
};
const tabs = [
  "Genel bakış",
  "Canlı üretim hattı",
  "Görüntü inceleme",
  "Algoritma karşılaştırması",
  "AutoML laboratuvarı",
  "Akademik sonuçlar",
  "Yöntem ve proje",
];
const stages = [
  "Kamera",
  "JPEG aktarımı",
  "İlk tahmin",
  "Bütçe kararı",
  "PNG isteği",
  "Sonuç",
];
const colors = ["#078779", "#314875", "#d58c20", "#944880", "#6b8396"];
const pct = (x: number) => "%" + (x * 100).toFixed(2);
const num = (x: number) =>
  x.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
const path = "/api/results/";
async function request(url: string, opts?: RequestInit) {
  const res = await fetch(url, opts);
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).detail || "Servis yanıt vermedi",
    );
  return res;
}
function Cards({ items }: { items: [string, string][] }) {
  return (
    <section className="cards">
      {items.map(([n, v]) => (
        <div key={n}>
          <small>{n}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </section>
  );
}
function Pick({
  label,
  value,
  options,
  set,
}: {
  label: string;
  value: string | number;
  options: (string | number)[];
  set: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
function Curve({ rows }: { rows: Score[] }) {
  const list = ["IGBR", "Entropy/B", "Low", "High", "Oracle"];
  return (
    <article>
      <h2>Doğruluk ve ek bütçe</h2>
      <ResponsiveContainer width="100%" height={285}>
        <LineChart
          data={[...new Set(rows.map((r) => r.budget))].map((b) => ({
            b,
            ...Object.fromEntries(
              rows
                .filter((r) => r.budget === b)
                .map((r) => [r.method, +(r.accuracy * 100).toFixed(2)]),
            ),
          }))}
        >
          <CartesianGrid vertical={false} stroke="#e4ebef" />
          <XAxis dataKey="b" unit="%" />
          <YAxis domain={["auto", 100]} unit="%" />
          <Tooltip />
          <Legend />
          {list.map((k, i) => (
            <Line
              key={k}
              type="linear"
              dataKey={k}
              stroke={colors[i]}
              strokeWidth={2.5}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </article>
  );
}
export function App() {
  const [tab, T] = useState(0),
    [info, I] = useState<Info>(),
    [scores, S] = useState<Score[]>([]),
    [models, M] = useState<Model[]>([]),
    [error, E] = useState(""),
    [method, A] = useState("IGBR"),
    [budget, B] = useState(20),
    [profile, P] = useState("low"),
    [speed, N] = useState(10),
    [tempo, V] = useState(2),
    [batch, D] = useState<Row[]>([]),
    [tick, K] = useState(0),
    [play, R] = useState(false),
    [busy, W] = useState(false),
    [sample, J] = useState(0),
    [lab, L] = useState<Row>(),
    [seed, F] = useState(42),
    [model, U] = useState("low"),
    [fig, G] = useState("matrix"),
    [offset, O] = useState(0);
  const fail = (e: Error) => {
    E(
      "İşlem tamamlanamadı. " +
        e.message +
        " · Yerel API ve model dosyalarını kontrol edin.",
    );
    R(false);
  };
  useEffect(() => {
    Promise.all(
      ["/api/info", path + "summary.json", path + "models.json"].map((url) =>
        request(url).then((r) => r.json()),
      ),
    )
      .then(([a, b, c]) => {
        I(a);
        S(b);
        M(c);
        J(a.samples[0]);
      })
      .catch(fail);
  }, []);
  useEffect(() => {
    if (!play) return;
    if (tick >= batch.length * 6) {
      R(false);
      return;
    }
    const timer = setTimeout(() => K((t) => t + 1), 800 / tempo);
    return () => clearTimeout(timer);
  }, [play, tick, tempo, batch]);
  const reset = () => {
    D([]);
    R(false);
    K(0);
    L(undefined);
    E("");
  };
  const param = new URLSearchParams({
    method,
    budget: String(budget),
    profile,
    speed: String(speed),
  });
  async function start() {
    if (batch.length && tick < batch.length * 6) {
      R(!play);
      return;
    }
    reset();
    W(true);
    try {
      const response = await request(
        "/api/batch?" + param + "&stream=true&offset=" + offset,
      );
      await readBatch<Row>(response.body!, D);
      O(offset + 20);
      R(true);
    } catch (e) {
      D([]);
      fail(e as Error);
    } finally {
      W(false);
    }
  }
  async function analyze(file?: File) {
    W(true);
    L(undefined);
    E("");
    try {
      const form = new FormData();
      if (file) form.append("file", file);
      const result = await (
        file
          ? request("/api/upload?" + param, { method: "POST", body: form })
          : request("/api/batch?" + param + "&sample=" + sample)
      ).then((r) => r.json());
      L(file ? result : result[0]);
    } catch (e) {
      fail(e as Error);
    } finally {
      W(false);
    }
  }
  const rows = scores.filter((x) => x.mode === "clean" && x.seed === seed);
  const selected = rows.filter((x) => x.budget === budget);
  const iw = selected.find((x) => x.method === "IGBR"),
    ref = selected.find((x) => x.method === "Entropy/B");
  const current = models.find((m) => m.seed === seed && m.name === model);
  const labels = info?.labels || [];
  const done = batch.slice(0, Math.floor(tick / 6)),
    i = Math.min(Math.floor(tick / 6), batch.length - 1),
    now = batch[i],
    step = tick === batch.length * 6 ? 5 : tick % 6;
  const sum = (key: "bytes" | "h") => done.reduce((t, x) => t + x[key], 0);
  const settings = info && (
    <fieldset disabled={busy}>
      {[1, 2].includes(tab) && (
        <Pick
          label="Algoritma"
          value={method}
          options={info.methods}
          set={(v) => {
            reset();
            A(v);
          }}
        />
      )}
      <Pick
        label="Ek bütçe (%)"
        value={budget}
        options={info.budgets}
        set={(v) => {
          reset();
          B(+v);
        }}
      />
      {[1, 2].includes(tab) ? (
        <>
          <Pick
            label="JPEG profili"
            options={["low", "alt", "medium"]}
            value={profile}
            set={(v) => {
              reset();
              P(v);
            }}
          />
          <Pick
            label="Ağ (Mbit/s)"
            options={[1, 10]}
            value={speed}
            set={(v) => {
              reset();
              N(+v);
            }}
          />
        </>
      ) : (
        <Pick
          label="Bölme tohumu"
          options={[42, 17, 73]}
          value={seed}
          set={(v) => {
            U("low");
            F(+v);
          }}
        />
      )}
      {tab === 1 && (
        <Pick
          label="Hız (×)"
          options={[1, 2, 4, 8]}
          value={tempo}
          set={(v) => V(+v)}
        />
      )}
    </fieldset>
  );
  return (
    <div className="shell">
      <aside>
        <h1>InspectWise</h1>
        <small>YÜZEY DENETİMİ</small>
        <nav>
          {tabs.map((n, j) => (
            <button
              key={n}
              className={tab === j ? "active" : ""}
              onClick={() => {
                R(false);
                T(j);
              }}
            >
              <b>0{j + 1}</b>
              {n}
            </button>
          ))}
        </nav>
        <a className="v2link" href="/v2">
          V2 araştırma alanı →
        </a>
        <footer>
          NEU-DET · M2 CPU
          <br />
          Araştırma ortamı
        </footer>
      </aside>
      <main>
        <header>
          <div>
            <small>ÇELİK YÜZEYLERİ / 0{tab + 1}</small>
            <h2>{tabs[tab]}</h2>
          </div>
          <span className="badge">
            {info ? "● Yerel veri" : "API bağlantısı"}
          </span>
        </header>
        {error && <p role="alert">{error}</p>}
        {!info && !error && <p>Veriler yükleniyor…</p>}
        {info && iw && ref && (
          <>
            {tab <= 3 && settings}
            {(tab === 0 || tab === 3) && (
              <>
                <Cards
                  items={[
                    ["IGBR doğruluk", pct(iw.accuracy)],
                    ["Macro F1", iw.f1.toFixed(4)],
                    ["PNG’ye göre tasarruf", pct(iw.saving / 100)],
                    [
                      "Entropi/bayt farkı",
                      ((iw.accuracy - ref.accuracy) * 100).toFixed(2) + " puan",
                    ],
                  ]}
                />
                {tab === 0 && (
                  <article className="intro">
                    <small>BAĞIMSIZ TEST · 360 GÖRÜNTÜ</small>
                    <h2>Hangi yüzeye yeniden bakmalı?</h2>
                    <p>
                      İlk JPEG tahmininden sonra öğrenilen düzeltme ve bozma
                      olasılıkları, PNG maliyetiyle birlikte değerlendirilir.
                      Altı kusur türü arasında ayrım yapılır.
                    </p>
                    <button onClick={() => T(1)}>Hattı incele →</button>
                  </article>
                )}
                <Curve rows={rows} />
                <article>
                  <h2>
                    %{budget} ek bütçe · {num(iw.total)} B IGBR aktarımı
                  </h2>
                  <p>
                    Oracle gerçek etiketi kullanan teorik sınırdır. Random 30
                    sıranın ortalamasıdır. Low ve High doğrudan aktarım yapar.
                  </p>
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Yöntem",
                          "Doğruluk",
                          "F1",
                          "B / örnek",
                          "Tasarruf",
                          "Tekrar",
                          "Düzeldi",
                          "Bozuldu",
                        ].map((x) => (
                          <th key={x}>{x}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {selected
                        .filter(
                          (x) => tab === 3 || info.methods.includes(x.method),
                        )
                        .map((x) => (
                          <tr key={x.method} className={x === iw ? "hi" : ""}>
                            <td>{x.method}</td>
                            <td>{pct(x.accuracy)}</td>
                            <td>{x.f1.toFixed(4)}</td>
                            <td>{num(x.avg)}</td>
                            <td>{pct(x.saving / 100)}</td>
                            <td>{pct(x.rate)}</td>
                            <td>{num(x.fix)}</td>
                            <td>{num(x.harm)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </article>
              </>
            )}
            {[1, 2].includes(tab) && (
              <p>
                Geliştirme örnekleri · low 64 Q30 / alt 96 Q40 / medium 128 Q60.
                Model 64 Q30 ile eğitildi.{" "}
                {method === "Oracle" ? "Oracle gerçek etiketi kullanır." : ""}
              </p>
            )}
            {tab === 1 && (
              <>
                <div className="actions">
                  <button disabled={busy} onClick={start}>
                    {busy
                      ? "Model çalışıyor…"
                      : play
                        ? "Duraklat"
                        : tick && tick < batch.length * 6
                          ? "Devam et"
                          : "Başlat"}
                  </button>
                  <button
                    disabled={busy}
                    className="light"
                    onClick={() => {
                      reset();
                      O(0);
                    }}
                  >
                    Sıfırla
                  </button>
                  20 görüntü · mikro parti simülasyonu
                </div>
                <article className="line">
                  <div className="steps">
                    {stages.map((s, j) => (
                      <span key={s} className={now && j === step ? "on" : ""}>
                        {j === 4 && now && !now.picked ? "İkinci istek yok" : s}
                      </span>
                    ))}
                  </div>
                  <div className="rail">
                    {now && (
                      <img
                        alt="Çelik yüzeyi"
                        style={{ left: ((step + 0.5) / 6) * 100 + "%" }}
                        src={step >= 4 && now.high ? now.high : now.low}
                      />
                    )}
                  </div>
                  <div className={"belt " + (play ? "moving" : "")} />
                  <h2>
                    {now
                      ? "#" +
                        now.id +
                        " · " +
                        (step >= 5
                          ? labels[now.final]
                          : step >= 2
                            ? labels[now.first]
                            : "Önizleme")
                      : "Hat hazır"}
                  </h2>
                  <p>
                    {now && step >= 2
                      ? "İlk güven " +
                        pct(Math.max(...now.p)) +
                        " · " +
                        (step >= 3 ? now.reason : "İlk inceleme")
                      : "Animasyon, parti kararlarının sıralı gösterimidir."}
                  </p>
                </article>
                <Cards
                  items={[
                    ["Tamamlanan", done.length + " / 20"],
                    [
                      "Doğruluk",
                      done.length
                        ? pct(
                            done.filter((x) => x.final === x.y).length /
                              done.length,
                          )
                        : "—",
                    ],
                    ["Aktarım", num(sum("bytes")) + " B"],
                    [
                      "Tasarruf",
                      done.length ? pct(1 - sum("bytes") / sum("h")) : "—",
                    ],
                    [
                      "Yeniden inceleme",
                      done.length
                        ? pct(done.filter((x) => x.picked).length / done.length)
                        : "—",
                    ],
                    [
                      "Parti bütçesi",
                      now ? num(now.used) + " / " + num(now.limit) + " B" : "—",
                    ],
                    ["Tahmini parti ağı", now ? num(now.ms) + " ms" : "—"],
                    ["Kalan", now ? num(now.limit - now.used) + " B" : "—"],
                  ]}
                />
                <article>
                  <h2>Karar kaydı</h2>
                  <table>
                    <thead>
                      <tr>
                        <th>Örnek</th>
                        <th>İlk</th>
                        <th>Güven</th>
                        <th>Karar</th>
                        <th>Son</th>
                        <th>Etiket</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...done].reverse().map((x) => (
                        <tr key={x.id}>
                          <td>{x.id}</td>
                          <td>{labels[x.first]}</td>
                          <td>{pct(Math.max(...x.p))}</td>
                          <td>{x.reason}</td>
                          <td>{labels[x.final]}</td>
                          <td>{labels[x.y!]}</td>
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
                  <h2>Tek görüntü incelemesi</h2>
                  <p>
                    Tek öğede tam PNG ancak %100 bütçeye sığar. Karşılaştırma
                    için iki model de çalıştırılır. Seçilmeyen PNG aktarım
                    hesabına girmez.
                  </p>
                  <fieldset disabled={busy}>
                    <Pick
                      label="Örnek kimliği"
                      value={sample}
                      options={info.samples}
                      set={(v) => {
                        J(+v);
                        L(undefined);
                      }}
                    />
                    <button onClick={() => analyze()}>İncele</button>
                    <label>
                      PNG / JPEG · 4 MB
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) analyze(file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </fieldset>
                </article>
                {busy && <p>Modeller çalışıyor…</p>}
                {lab && (
                  <>
                    <Cards
                      items={[
                        ["Nihai sınıf", labels[lab.final]],
                        [
                          "Gerçek etiket",
                          lab.y === null ? "Bilinmiyor" : labels[lab.y],
                        ],
                        ["Beklenen kazanç", lab.g.toFixed(5)],
                        ["Entropi", lab.entropy.toFixed(4)],
                      ]}
                    />
                    <article>
                      <h2>
                        {lab.reason} · {num(lab.bytes)} B
                      </h2>
                      <p>
                        Ek maliyet {num(lab.h)} B · kalan{" "}
                        {num(lab.limit - lab.used)} B · ağ tahmini {num(lab.ms)}{" "}
                        ms
                      </p>
                    </article>
                    <section className="pair">
                      {[lab.p, lab.r].map((probs, j) => (
                        <article key={j}>
                          <h2>
                            {j
                              ? "PNG · 200×200"
                              : "JPEG · " + infoProfile(profile)}{" "}
                            · {num(j ? lab.h : lab.l)} B
                          </h2>
                          <img
                            className="sample"
                            src={j ? lab.high : lab.low}
                            alt="Kusur dokusu"
                          />
                          {probs.map((v, k) => (
                            <div className="prob" key={k}>
                              {labels[k]} <progress max="1" value={v} />
                              {pct(v)}
                            </div>
                          ))}
                        </article>
                      ))}
                    </section>
                  </>
                )}
              </>
            )}
            {tab === 4 && current && (
              <>
                <fieldset>
                  <Pick
                    label="Seed"
                    value={seed}
                    options={[42, 17, 73]}
                    set={(v) => {
                      U("low");
                      F(+v);
                    }}
                  />
                  <Pick
                    label="Model"
                    options={models
                      .filter((x) => x.seed === seed)
                      .map((x) => x.name)}
                    value={model}
                    set={U}
                  />
                </fieldset>
                <Cards
                  items={[
                    ["Seçim", current.best],
                    ["Eğitim", current.fit.toFixed(2) + " s"],
                    ["Tahmin", current.ms.toFixed(3) + " ms / örnek"],
                    ["Disk", num(current.size / 1e6) + " MB"],
                  ]}
                />
                <article>
                  <h2>AutoGluon · iç doğrulama</h2>
                  <p>
                    Seed 17 için regresyon, 42 ve 73 için fix − harm. Düşük
                    kayıp tercih edilir. RSS {num(current.rss / 1e6)} MB.
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Kayıp</th>
                        <th>Fit (s)</th>
                        <th>Tahmin (s)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.board.map((x) => (
                        <tr key={x.model}>
                          <td>{x.model}</td>
                          <td>{(-x.score_val).toFixed(5)}</td>
                          <td>{x.fit_time.toFixed(3)}</td>
                          <td>{x.pred_time_val.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              </>
            )}
            {tab === 5 && (
              <article>
                <h2>Ana deney · seed 42</h2>
                <p>
                  %20 ek bütçede IGBR − entropi/bayt farkı −1,11 yüzde puanı.
                  %95 aralık −3,33 ile +1,11. Üstünlük gösterilemedi.
                </p>
                <Pick
                  label="Grafik"
                  value={fig}
                  options={[
                    "matrix",
                    "class",
                    "curve",
                    "pareto",
                    "comparison",
                    "savings",
                    "rate",
                    "gain",
                    "ablation",
                    "stress",
                    "ci",
                    "cpu",
                  ]}
                  set={G}
                />
                <img className="chart" src={path + fig + ".png"} alt={fig} />
                <div className="actions">
                  {[
                    "summary.csv",
                    "summary.json",
                    "intervals.csv",
                    "calibration.csv",
                    "classic.csv",
                    "models.json",
                  ].map((f) => (
                    <a key={f} download href={path + f}>
                      {f}
                    </a>
                  ))}
                </div>
              </article>
            )}
            {tab === 6 && (
              <article>
                <h2>InspectWise · araştırma yöntemi</h2>
                <p>
                  NEU-DET · 1.800 görüntü · kusursuz sınıf bulunmuyor. Eğitim,
                  kalibrasyon, yöntem doğrulama ve test oranları %60 / 10 / 10 /
                  20. Grup ayrımı üç tohumda korunur.
                </p>
                <h3>JPEG → AutoGluon → seçim → PNG</h3>
                <p>
                  Kat dışı tahminlerden g = P(düzeltme) − P(bozma) öğrenilir.
                  Her mikro partide Σ gᵢxᵢ en büyük yapılır. Σ baytᵢxᵢ ≤ bütçe
                  ve xᵢ ∈ {"{0,1}"}. Tüm adaptif kararlarda 4 B uzunluk bilgisi
                  eklenir.
                </p>
                <p>
                  Göreli başarı fikri{" "}
                  <a href="https://arxiv.org/abs/2307.02764">Diff-01</a>{" "}
                  çalışmasında yer alır. Burada gerçek dosya maliyeti ile ortak
                  bütçede sınanır. Ağ gecikmesi simülasyondur.
                </p>
                <a href="https://github.com/SelverSudeOzdemir/InspectWise">
                  GitHub ↗
                </a>
              </article>
            )}
          </>
        )}
      </main>
    </div>
  );
}
function infoProfile(p: string) {
  return p === "low" ? "64×64" : p === "alt" ? "96×96" : "128×128";
}

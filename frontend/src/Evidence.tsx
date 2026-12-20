import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Line,
  Legend,
} from "recharts";
import {
  pct,
  bytes,
  points,
  num,
  nameOf,
  fmt,
  reference,
  path,
  qualities,
  type Model,
  type Info,
  type Metric,
  type Stats,
} from "./inspection";

export type Evidence = {
  info: Info;
  results: Metric[];
  models: Model[];
  stats: Stats;
  v1: Metric[];
  test: { p: number; holm: number };
};
export const file = path + "file/";
export function csv(text: string) {
  const [head, ...rows] = text.trim().split(/\r?\n/);
  return rows.map((row) =>
    Object.fromEntries(
      row.split(",").map((s, i) => [head.split(",")[i], isNaN(+s) ? s : +s]),
    ),
  );
}
export function Tiles({ items }: { items: [string, string][] }) {
  return (
    <div className="tiles">
      {items.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Pick({
  name,
  val,
  list,
  set,
  render = String,
}: {
  name: string;
  val: string | number;
  list: (string | number)[];
  set: (x: string) => void;
  render?: (x: string) => string;
}) {
  return (
    <label>
      {name}
      <select value={val} onChange={(e) => set(e.target.value)}>
        {list.map((k) => (
          <option key={k} value={k}>
            {render(String(k))}
          </option>
        ))}
      </select>
    </label>
  );
}
function Trend({ data }: { data: Evidence }) {
  const { info, results } = data;
  const ks = info.ds === "ks";
  const plot = info.budgets.map((b) => {
    const get = (method: string) => {
      const x = results.find(
        (r) =>
          r.seed === 42 &&
          r.mode === "clean" &&
          r.budget === b &&
          r.method === method,
      )!;
      return 100 * (ks ? x.balanced : x.accuracy);
    };
    return { b, v: get("V2"), ref: get(info.baseline), m: get("Medium") };
  });
  return (
    <article>
      <h3>{ks ? "Dengeli doğruluk" : "Doğruluk"} ve ek bütçe</h3>
      <ResponsiveContainer width="100%" height={235}>
        <LineChart data={plot} margin={{ left: 6, right: 22, top: 15 }}>
          <CartesianGrid vertical={false} stroke="#dfe9ef" />
          <XAxis dataKey="b" unit="%" />
          <YAxis
            width={54}
            tickFormatter={(n) => "%" + num(n)}
            domain={["auto", "auto"]}
          />
          <Tooltip
            formatter={(v) => "%" + fmt(Number(v))}
            labelFormatter={(b) => "Ek bütçe %" + b}
          />
          <Legend />
          <Line
            name="V2"
            dataKey="v"
            stroke="#008072"
            strokeWidth={3}
            isAnimationActive={false}
          />
          <Line
            name={info.baseline}
            dataKey="ref"
            stroke="#506cbf"
            isAnimationActive={false}
          />
          <Line
            name="Doğrudan orta"
            dataKey="m"
            strokeDasharray="6 4"
            stroke="#b76a09"
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <small>
        Yatay eksen ek aktarım üst sınırıdır. Doğrudan orta kalite tek dosya
        gönderir.
      </small>
    </article>
  );
}
export function Overview({
  data,
  budget,
  start,
}: {
  data: Evidence;
  budget: number;
  start: () => void;
}) {
  const { info, results, v1 } = data,
    ks = info.ds === "ks";
  const group = results.filter(
    (x) => x.seed === 42 && x.mode === "clean" && x.budget === budget,
  );
  const v = group.find((r) => r.method === "V2")!,
    ref = ks
      ? group.find((r) => r.method === info.baseline)!
      : v1.find((r) => r.budget === budget)!;
  const diff = reference(v, ref, ks);
  const total = v.L + v.M + v.H;
  return (
    <>
      <div className="purpose">
        <div>
          <h2>Hangi yüzey için daha fazla ayrıntı gerekli?</h2>
          <p>
            InspectWise, endüstriyel yüzey görüntülerinde hangi kalite
            seviyesinin incelenmesi gerektiğini AutoML tahminleri ve aktarım
            bütçesine göre belirleyen bir araştırma sistemidir.
          </p>
        </div>
        <button onClick={start}>Hattı incele →</button>
      </div>
      <Tiles
        items={[
          ["Doğruluk", pct(v.accuracy)],
          ["Makro F1", fmt(v.macro, ks ? 4 : 5)],
          ["Dengeli doğruluk", pct(v.balanced)],
          ks ? ["Kusur yakalama", pct(v.recall)] : ["Kusur türleri", "6 sınıf"],
        ]}
      />
      <div className="overviewgrid">
        <article className="intro">
          <h3>Aktarım tasarrufu</h3>
          <div className="heroStat">{pct(v.saving)}</div>
          <p>Tümünü JPEG Q90 ile göndermeye göre</p>
          {[
            [
              "Doğrudan yüksek kalite",
              group.find((r) => r.method === "JPEG")!.avg,
            ],
            ["InspectWise V2", v.avg],
          ].map(([title, cost], j) => (
            <div className="measure" key={j}>
              <div className="between">
                {title}
                <b>{bytes(+cost)}</b>
              </div>
              <div>
                <i style={{ width: (j ? 100 * (1 - v.saving) : 100) + "%" }} />
              </div>
            </div>
          ))}
          <small>Görüntü başına gerçek yük · {num(total)} görüntü</small>
        </article>
        <article>
          <h3>
            {ks ? "Entropi kontrolü (stop50)" : "InspectWise V1"} ile
            karşılaştırma
          </h3>
          <p>
            Aynı %{budget} ek sınırda,{" "}
            {ks
              ? "0,50 entropi eşiği kullanan kontrole"
              : "iki seviyeli sisteme"}{" "}
            göre
          </p>
          <div className="deltas">
            <div>
              <strong>{points(diff.difference)}</strong>
              <span>{ks ? "Dengeli doğruluk" : "Doğruluk"} farkı</span>
            </div>
            <div>
              <strong>{pct(Math.abs(diff.saving))}</strong>
              <span>{diff.saving >= 0 ? "Daha az" : "Daha fazla"} veri</span>
            </div>
          </div>
          <p>
            {ks
              ? "Doğrudan orta kaliteyle kusur yakalama " +
                pct(group.find((r) => r.method === "Medium")!.recall) +
                ". Genel üstünlük gösterilmedi."
              : "NEU sonuçları keşifseldir. V1 ile karşılaştırmada sınıflandırıcılar da değişti."}
          </p>
        </article>
      </div>
      <div className="overviewgrid">
        <Trend data={data} />
        <article>
          <h3>Karar dağılımı</h3>
          {[v.L, v.M, v.H].map((n, i) => (
            <div key={i} className={"measure q" + i}>
              <div className="between">
                {qualities[i]} kalite{" "}
                <b>
                  {num(n)} · {pct(n / total)}
                </b>
              </div>
              <div>
                <i style={{ width: (100 * n) / total + "%" }} />
              </div>
            </div>
          ))}
          <p>
            {bytes(v.used)} / {bytes(v.limit)} ek yük · {v.fix} düzeltme,{" "}
            {v.harm} bozma
          </p>
        </article>
      </div>
    </>
  );
}
const metrics = {
  accuracy: "Doğruluk",
  macro: "Makro F1",
  balanced: "Dengeli doğruluk",
  recall: "Kusur yakalama",
  bytes: "Toplam aktarım",
  rate: "Yeniden inceleme",
  fix: "Düzeltilen",
  harm: "Bozulan",
};
type Key = keyof typeof metrics;
const conditions: Record<string, string> = {
  clean: "Özgün görüntü",
  noise: "Gürültü",
  motion: "Hareket bulanıklığı",
  blur: "Bulanıklık",
  dark: "Düşük parlaklık",
  bright: "Yüksek parlaklık",
  shift: "Sınıf dağılımı",
  contrast: "Düşük kontrast",
  q: "JPEG Q15",
  alt: "96 px Q40",
  RF: "Sabit orman",
  noCalibration: "Kalibrasyonsuz",
};
export function Compare({
  data,
  budget,
  B,
}: {
  data: Evidence;
  budget: number;
  B: (n: number) => void;
}) {
  const { info, results } = data;
  const [mode, G] = useState("clean"),
    [seed, F] = useState(42),
    [key, U] = useState<Key>("accuracy");
  const rows = results.filter(
    (x) => x.seed === seed && x.mode === mode && x.budget === budget,
  );
  const format = (x: Metric) =>
    key === "bytes"
      ? bytes(x.bytes)
      : key === "macro"
        ? fmt(x.macro, 4)
        : ["fix", "harm"].includes(key)
          ? num(x[key]!)
          : pct(x[key]);
  const sorted = rows
    .filter((r) => r.method !== "oracle")
    .sort(
      (a, b) =>
        (a[key]! - b[key]!) *
        (["harm", "bytes", "rate"].includes(key) ? 1 : -1),
    );
  const best = sorted.filter((r) => r[key] === sorted[0][key]);
  const maximum = Math.max(0.00001, ...sorted.map((x) => x[key]!));
  const display = sorted.filter(
    (x, i) =>
      i < 3 ||
      [
        "V2",
        "Low",
        "Medium",
        "JPEG",
        info.baseline,
        "entropy",
        "entropy/B",
      ].includes(x.method),
  );
  const oracle = rows.find((x) => x.method === "oracle");
  return (
    <>
      <fieldset>
        <Pick
          name="Ek bütçe"
          val={budget}
          list={mode === "clean" ? info.budgets : [20]}
          set={(s) => B(+s)}
          render={(s) => "%" + s}
        />
        <Pick
          name="Sıra tohumu"
          val={seed}
          list={[42, 17, 73]}
          set={(s) => {
            F(+s);
            G("clean");
          }}
        />
        <Pick
          name="Koşul"
          val={mode}
          list={[
            ...new Set(
              results.filter((r) => r.seed === seed).map((x) => x.mode),
            ),
          ]}
          render={(s) => conditions[s] || s}
          set={(s) => {
            G(s);
            B(20);
          }}
        />
        <Pick
          name="Ölçüt"
          val={key}
          list={Object.keys(metrics).filter(
            (x) => info.ds === "ks" || x !== "recall",
          )}
          render={(s) => metrics[s as Key]}
          set={(s) => U(s as Key)}
        />
      </fieldset>
      <article>
        <h3>{metrics[key]} · seçili yöntemler</h3>
        <p>
          {["harm", "bytes", "rate"].includes(key) ? "En düşük" : "En yüksek"}{" "}
          kayıt · {best.map((x) => nameOf(x.method)).join(", ")} ·{" "}
          {format(best[0])}
        </p>
        {display.map((r) => (
          <div
            className={"barrow " + (r.method === "V2" ? "focusrow" : "")}
            key={r.method}
          >
            <span title={r.method}>{nameOf(r.method)}</span>
            <div>
              <i style={{ width: (100 * r[key]!) / maximum + "%" }} />
            </div>
            <b>{format(r)}</b>
          </div>
        ))}
        <small>
          Doğrudan L, M, H yöntemleri her görüntüyü tek seviyede gönderir. Ek
          bütçe yalnız adaptif kararlara uygulanır. Eşit üst sınır, eşit harcama
          anlamına gelmez.
        </small>
      </article>
      <article>
        {info.ds === "neu" && mode === "clean" && seed === 42 && (
          <p>
            İki seviyeli V1 · aynı ek bütçe sınırında{" "}
            {pct(data.v1.find((r) => r.budget === budget)!.accuracy)} doğruluk ·{" "}
            {bytes(data.v1.find((r) => r.budget === budget)!.bytes)}. V2, üç
            kalite arasında öğrenilmiş kazanıma göre seçim yapar.
          </p>
        )}
        <h3>Deney kayıtları</h3>
        <p>
          Entropi belirsizliği yüksek görüntüleri, entropi/bayt ise ek maliyete
          göre belirsizliği önceliklendirir. V2 üç kaliteyle çalışır. V1 ilkesi
          satırında yeni sınıflandırıcılar kullanılır.
        </p>
        <table>
          <thead>
            <tr>
              {[
                "Karar algoritması",
                "Doğruluk",
                "F1",
                "Dengeli",
                "Kusur yakalama",
                "Bayt",
                "Tasarruf",
                "Tekrar",
                "Düzeldi",
                "Bozuldu",
                "Karar ms",
              ].map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((x) => (
              <tr key={x.method} className={x.method === "V2" ? "hi" : ""}>
                <td>
                  {nameOf(x.method)}
                  <small> · {x.method}</small>
                </td>
                <td>{pct(x.accuracy)}</td>
                <td>{fmt(x.macro, 4)}</td>
                <td>{pct(x.balanced)}</td>
                <td>{pct(x.recall)}</td>
                <td>{num(x.bytes)}</td>
                <td>{pct(x.saving)}</td>
                <td>{pct(x.rate)}</td>
                <td>{num(x.fix)}</td>
                <td>{num(x.harm)}</td>
                <td>{num(x.policy_ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {oracle && (
          <p>
            Teorik referans · Oracle {pct(oracle.accuracy)} doğruluk. Gerçek
            etiketleri önceden bilir ve kullanılabilir bir algoritma değildir.
          </p>
        )}
      </article>
      {mode === "clean" && seed === 42 && (
        <>
          <Trend data={data} />
          <article>
            <h3>Doğruluk ve gerçek aktarım · dokuz bütçe</h3>
            <img
              className="chart"
              src={file + info.ds + "_pareto.png"}
              alt="Ortalama bayt ve başarı dağılımı"
            />
            {info.ds === "neu" && (
              <a href={file + "v1_matched.csv"} download>
                V1 eşit bütçe kayıtlarını indir
              </a>
            )}
          </article>
        </>
      )}
    </>
  );
}
export function Models({ data }: { data: Evidence }) {
  const [model, U] = useState("L");
  const r = data.models.find((x) => x.name === model)!;
  const weights = Object.assign({}, ...r.weights);
  return (
    <>
      <article>
        <h3>AutoML modeli nasıl seçti?</h3>
        <div className="flow">
          {[
            "Görüntü",
            "Özellikler",
            "Model eğitimi",
            "Doğrulama",
            "Otomatik seçim",
            "Tahmin",
          ].map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <small>
          Kayıtlı eğitim · düşük logaritmik kayıp tercih edilir. Modeller bu
          ekranda yeniden eğitilmez.
        </small>
      </article>
      <div className="actions">
        {qualities.map((n, i) => (
          <button
            className={model === "LMH"[i] ? "" : "light"}
            key={n}
            onClick={() => U("LMH"[i])}
          >
            {n} kalite
          </button>
        ))}
        <Pick
          name="Model kaydı"
          val={model}
          list={data.models.map((m) => m.name).sort()}
          set={U}
        />
      </div>
      <Tiles
        items={[
          ["Özellik", num(r.n)],
          ["Eğitim", num(r.fit) + " sn"],
          ["Tahminleyici boyutu", num(r.size / 1e6) + " MB"],
          ["Aday kayıtları", num(r.board.length)],
        ]}
      />
      <article>
        <h3>Ağırlıklı model birleşimi</h3>
        <p>
          {r.best} ·{" "}
          {Object.entries(weights)
            .map(([m, w]) => m + " " + pct(Number(w)))
            .join(" · ")}
        </p>
        <table>
          <thead>
            <tr>
              <th>Model ailesi ve sürümü</th>
              <th>Doğrulama kaybı</th>
              <th>Eğitim (sn)</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
            {r.board.map((b) => (
              <tr key={b.model}>
                <td>{b.model}</td>
                <td>{fmt(-b.score_val, 5)}</td>
                <td>{fmt(b.fit_time, 3)}</td>
                <td>
                  {b.model === r.best.replace("_FULL", "")
                    ? "Seçildi"
                    : weights[b.model]
                      ? "Birleşime katıldı"
                      : "Değerlendirildi"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <small>
          Boyut ve özellik sayısı seçili kalite kaydının tamamına aittir. Alt
          model boyutları ayrı ölçülmedi.
        </small>
      </article>
      <article>
        <h3>Geçiş modelleri · geliştirme verisi</h3>
        <img
          className="chart"
          src={file + data.info.ds + "_ranking.png"}
          alt="Geçişlerde ortalama kesinlik"
        />
        <a href={file + data.info.ds + "_cal.csv"} download>
          Kalibrasyon
        </a>{" "}
        ·{" "}
        <a href={file + data.info.ds + "_times.csv"} download>
          Özellik ve model süreleri
        </a>
      </article>
    </>
  );
}
const figs: Record<string, string> = {
  performance: "Doğruluk",
  balanced: "Dengeli doğruluk",
  macro: "Makro F1",
  recall: "Kusur yakalama",
  versions: "V1 ve V2",
  changes: "Düzeltme ve bozma",
  saving: "Veri tasarrufu",
  pareto: "Başarı ve veri maliyeti",
  usage: "Kalite dağılımı",
  ranking: "Kazanım sıralaması",
  matrix: "Karışıklık matrisi",
  classes: "Sınıf bazlı performans",
  ablation: "Bileşen etkisi",
  interval: "Güven aralığı",
  network: "Ağ simülasyonu",
  stress: "Dayanıklılık",
  training: "Eğitim süreleri",
  latency: "İşlem süreleri",
};
export function Findings({ data }: { data: Evidence }) {
  const { stats, info, test, results } = data;
  const ks = info.ds === "ks";
  const [fig, H] = useState("matrix");
  const med = results.find(
    (x) =>
      x.seed === 42 &&
      x.mode === "clean" &&
      x.budget === 20 &&
      x.method === "Medium",
  )!;
  return (
    <>
      <article>
        <h3>
          %20 ek bütçe ·{" "}
          {ks ? "bağımsız birincil karşılaştırma" : "keşifsel karşılaştırma"}
        </h3>
        <p>
          {ks ? "Dengeli doğruluk" : "Doğruluk"} farkı · InspectWise V2 −{" "}
          {info.baseline}
        </p>
        <Tiles
          items={[
            ["Fark", points(stats.effect)],
            [
              "%95 güven aralığı",
              fmt(100 * stats.lower) + " – " + fmt(100 * stats.upper),
            ],
            ["Tam permütasyon p", fmt(test.p, 5)],
            ["Holm p", fmt(test.holm, 3)],
          ]}
        />
        <p>
          {ks
            ? "Fark yalnız önceden seçilen kontrol karşısında anlamlı. On üç karşılaştırma için Holm düzeltmesi sonrasında anlamlılık korunmadı."
            : "V1 test kümesi daha önce görüldü. Fark istatistiksel olarak doğrulanmadı."}
        </p>
        {ks && (
          <div className="caution">
            V2, {num(stats.cm[1][0] + stats.cm[1][1])} kusurdan {stats.cm[1][1]}{" "}
            tanesini yakaladı, {stats.cm[1][0]} tanesini kaçırdı. Doğrudan orta
            kalite {pct(med.recall)} ile daha yüksek yakalama oranı sağladı.
          </div>
        )}
      </article>
      <article>
        <Pick
          name="Akademik grafik · sıra tohumu 42"
          val={fig}
          set={H}
          list={Object.keys(figs).filter(
            (k) => k !== (ks ? "versions" : "recall"),
          )}
          render={(s) => figs[s]}
        />
        <img
          className="chart"
          src={file + info.ds + "_" + fig + ".png"}
          alt={figs[fig]}
        />
        <div className="actions">
          {[
            "metrics.csv",
            "metrics.json",
            "stats.json",
            "models.json",
            "ranking.csv",
            "sensitivity.csv",
          ].map((k) => (
            <a key={k} href={file + info.ds + "_" + k} download>
              ↓ {k}
            </a>
          ))}
        </div>
      </article>
    </>
  );
}
export function About() {
  return (
    <>
      <article>
        <h3>Hangi ayrıntı, ek veriye değer?</h3>
        <p>
          AutoML her kalite için birden fazla sınıflandırıcıyı karşılaştırır.
          Kamera önce küçük bir JPEG gönderir. Sistem, inceleme hatasını
          düzeltme ve doğru bir tahmini bozma olasılıklarını değerlendirir.
        </p>
        <div className="flow">
          {[
            "Düşük kalite",
            "İlk tahmin",
            "Fayda tahmini",
            "Bayt sınırı",
            "Kalite seçimi",
            "Nihai sınıf",
          ].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        <h3>Beklenen net doğruluk kazanımı</h3>
        <div className="formula">P(düzeltme) − P(bozma)</div>
        <p>
          İki olay tahmini arasındaki fark, ek ayrıntının beklenen katkısını
          gösterir. Negatif bir değer ürünün kusurlu olduğu anlamına gelmez.
        </p>
        <h3>Parti için kalite seçimi</h3>
        <div className="formula">Σ ek dosya boyutu ≤ ek bütçe</div>
        <p>
          KolektorSDD2 için pozitif kazanım / bayt önceliği (greedy) uygulanır.
          NEU için regresyonla tahmin edilen toplam kazanımı en yükseğe çıkaran
          çoktan seçmeli sırt çantası çözümü kullanılır. Sıralı karar ve ek risk
          cezaları deneysel seçeneklerdir.
        </p>
      </article>
      <article>
        <h3>Deney tasarımı ve sınırlar</h3>
        <p>
          Üç katın her birinde dışarıda bırakılan örneklerden kazanım hedefleri
          öğrenildi. NEU keşifsel altı sınıflı görevdir. Kolektor için ayrı
          modeller eğitildi. Tek kontrol karşılaştırması üretim güvenliği
          garantisi sağlamaz.
        </p>
        <p>
          Göreli doğruluk yaklaşımı{" "}
          <a href="https://arxiv.org/abs/2307.02764">Diff-01</a> çalışmasında
          yer alır. Burada üç kalite ve tam dosya yeniden iletimi ortak parti
          sınırında karşılaştırılır.
        </p>
        <a href="https://doi.org/10.1016/j.apsusc.2013.09.002">NEU</a> ·{" "}
        <a href="https://www.vicos.si/resources/kolektorsdd2/">KolektorSDD2</a>{" "}
        · <a href="https://arxiv.org/abs/2003.06505">AutoGluon</a> ·{" "}
        <a href="https://github.com/SelverSudeOzdemir/InspectWise">GitHub</a>
      </article>
    </>
  );
}

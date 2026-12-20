export type Info = {
  method: string;
  baseline: string;
  ds: string;
  labels: string[];
  methods: string[];
  samples: number[];
  budgets: number[];
  speeds: number[];
};
export type Metric = {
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
export type Level = {
  pred: number;
  entropy: number;
  p: number[];
  bytes: number;
  model: string;
  img: string;
  size: string;
};
export type Event = {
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
export type Model = {
  name: string;
  best: string;
  fit: number;
  n: number;
  size: number;
  weights: object[];
  board: { model: string; score_val: number; fit_time: number }[];
};
export type Stats = {
  cm: number[][];
  lower: number;
  upper: number;
  p: number;
  effect: number;
};
export const path = "/api/v2/";
export const num = (x: number) =>
  x.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
export async function request(url: string, options?: RequestInit) {
  const r = await fetch(path + url, options);
  if (!r.ok)
    throw new Error(
      (await r.json().catch(() => ({}))).detail || "İstek başarısız",
    );
  return r;
}
export const fmt = (n: number, d = 2) =>
  n.toLocaleString("tr-TR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
export const pct = (n: number | null) => (n == null ? "—" : "%" + fmt(100 * n));
export const bytes = (n: number) => num(n) + " B";
export const points = (n: number) =>
  (n > 0 ? "+" : "") + fmt(n * 100) + " puan";
export const qualities = ["Düşük", "Orta", "Yüksek"],
  jpeg = [30, 60, 90];
export const trLabels = (labels: string[]) =>
  labels.map(
    (l) =>
      (
        ({
          crazing: "Kılcal çatlak",
          inclusion: "Kapanım",
          patches: "Leke",
          pitted_surface: "Çukurlaşma",
          "rolled-in_scale": "Hadde tufalı",
          scratches: "Çizik",
        }) as Record<string, string>
      )[l] || l,
  );
const names: Record<string, string> = {
  V2: "InspectWise V2",
  V1: "InspectWise V1 · iki seviye",
  Low: "Her zaman düşük",
  Medium: "Her zaman orta",
  JPEG: "Yüksek · JPEG Q90",
  PNG: "Yüksek · PNG",
  Source: "Kaynak dosya",
  stop50: "Entropi eşiği 0,50",
  stop25: "Entropi eşiği 0,25",
  entropy: "En belirsiz önce",
  "entropy/B": "Belirsizlik / bayt",
  confidence: "En düşük güven",
  entropyKP: "Entropi optimizasyonu",
  multiEntropy: "Çok seviyeli entropi",
  "multiEntropy/B": "Çok seviyeli entropi / bayt",
  cascade: "Kademeli entropi",
  mediumOnly: "Yalnız ortayı iste",
  greedy: "Kazanım / bayt önceliği",
  reg: "Net kazanım regresyonu",
  pair: "İki olay modeli",
  tri: "Üç sonuçlu model",
  weighted: "Dengeli kazanım",
  risk: "Ek risk cezası × 0,5",
  risk2: "Ek risk cezası × 1",
  hybrid: "Karma · düşük ağırlık",
  hybrid2: "Karma · yüksek ağırlık",
  seq25: "Sıralı · %25 rezerv",
  seq50: "Sıralı · %50 rezerv",
  classCost: "Sınıf maliyeti",
  shrink: "Daraltılmış kazanım",
  rank: "Öğrenilmiş sıralama",
  random: "Rastgele",
  oracle: "Teorik sınır · Oracle",
  "IGBR-style": "V1 ilkesi · V2 modelleri",
  gainOnly: "Yalnız kazanım",
  "gain/B": "Yüksek kalite kazanımı / B",
  noM: "Orta kalite yok",
  noRisk: "Ek risk cezası yok",
  noSequence: "Sıralı karar yok",
  noCostOrder: "Maliyet sırası yok",
  noUncertainty: "Belirsizlik terimi yok",
  noOptimize: "Açgözlü seçim",
  RF: "Sabit rastgele orman",
  noCalibration: "Kalibrasyon yok",
};
export const nameOf = (k: string) => names[k] || k;
export function explain(r: Event) {
  const k = r.method,
    lev = level(r);
  const rule: Record<string, string> = {
    greedy: "Pozitif net kazanımı bayt başına sıralar.",
    reg: "Parti için regresyonla tahmin edilen toplam kazanımı tam optimizasyonla en yüksek yapar.",
    stop25: "Entropisi 0,25 altında olanları eler.",
    stop50: "Entropisi 0,50 altında olanları eler.",
    confidence: "Güveni düşük görüntüleri önce yüksek kaliteye taşır.",
    entropy: "Belirsizliği yüksek görüntüleri önce yüksek kaliteye taşır.",
  };
  const intro = rule[k] || nameOf(k) + " kuralı partiye uygulandı.";
  if (lev)
    return (
      intro +
      " " +
      (r.route === "L→M→H"
        ? "Orta, ardından yüksek kalite"
        : qualities[lev] + " kalite") +
      " için " +
      bytes(r.extra) +
      " ayrıldı."
    );
  if (r.limit < Math.min(r.quality[1].bytes, r.quality[2].bytes))
    return "Ek dosyalar toplam bütçe sınırını aşıyor. İlk tahmin korundu.";
  if (
    ["greedy", "reg", "pair", "tri", "weighted"].includes(k) &&
    r.utility.every((v) => v <= 0)
  )
    return "Her iki seçenek için de karar skoru sıfır veya negatif. İlk tahmin korundu.";
  return intro + " Parti seçiminde bu ürüne ek aktarım ayrılmadı.";
}
export const level = (r: Event) =>
  r.route.endsWith("H") ? 2 : r.route.endsWith("M") ? 1 : 0;
export function displayedLevel(r: Event | undefined, step: number) {
  if (!r || step < 5) return 0;
  return step === 5 && r.route === "L→M→H" ? 1 : level(r);
}
export const phases = [
  "Giriş",
  "Tarama",
  "İlk aktarım",
  "AutoML",
  "Karar",
  "Ek aktarım",
  "Sonuç",
  "Çıkış",
];
export function playback(rows: Event[], tick: number) {
  const count = Math.min(rows.length, Math.floor(tick / phases.length));
  const done = rows.slice(0, count);
  const active = rows[Math.min(count, rows.length - 1)];
  const step = count === rows.length ? 7 : tick % phases.length;
  const filter = (f: (r: Event) => boolean) => done.filter(f).length;
  const sum = (f: (r: Event) => number) => done.reduce((n, r) => n + f(r), 0);
  const sent = sum((r) => r.bytes),
    high = sum((r) => r.quality[2].bytes),
    used = sum((r) => r.extra);
  const correct = filter((r) => r.final === r.y);
  return {
    done,
    count,
    step,
    active,
    sent,
    used,
    correct,
    known: count > 0 && done.every((r) => r.y != null),
    saving: high ? 1 - sent / high : null,
    fix: filter((r) => r.quality[0].pred !== r.y && r.final === r.y),
    harm: filter((r) => r.quality[0].pred === r.y && r.final !== r.y),
    levels: ["L", "M", "H"].map((k, i) =>
      filter((r) => (i === 0 ? r.route === "L" : r.route.includes(k))),
    ),
  };
}
export function reference(a: Metric, b: Metric, ks: boolean) {
  return {
    difference: ks ? a.balanced - b.balanced : a.accuracy - b.accuracy,
    saving: 1 - a.bytes / b.bytes,
  };
}

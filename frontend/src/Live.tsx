import { useState, useRef, useEffect } from "react";
import {
  type Event,
  type Info,
  bytes,
  fmt,
  pct,
  jpeg,
  qualities,
  level,
  phases,
  explain,
  nameOf,
  request,
  trLabels,
} from "./inspection";
import { Pick, Tiles } from "./Evidence";
import { Conveyor } from "./Conveyor";
import { Photo, Probabilities } from "./Line";
import "./live.css";

type Row = Omit<Event, "quality"> & {
  quality: (Event["quality"][number] & {
    temperature: number;
    threshold: number | null;
  })[];
  predictor_ms: number[];
  fix_prob: number[];
  regression: number[];
};
type Result = {
  rows: Row[];
  method: string;
  ds: string;
  runs: {
    method: string;
    items: { first: number; final: number; route: string; bytes: number }[];
    ms: number;
    bytes: number;
  }[];
};

function Thumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState(""),
    [size, setSize] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return (
    <>
      <img
        src={url || undefined}
        alt=""
        onError={() => setSize("Önizleme açılamadı")}
        onLoad={(e) =>
          setSize(
            e.currentTarget.naturalWidth + "×" + e.currentTarget.naturalHeight,
          )
        }
      />
      <div>
        <b>{file.name}</b>
        <small>
          {size} · {bytes(file.size)}
        </small>
      </div>
    </>
  );
}

function download(data: Result, labels: string[], truth: string[]) {
  const output = {
    ...data,
    labels,
    userLabels: truth.map((t) => t || null),
    rows: data.rows.map((r) => ({
      ...r,
      quality: r.quality.map(({ img, ...q }) => q),
    })),
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(output, null, 2)], { type: "application/json" }),
  );
  a.download = "inspectwise-demo.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Report({
  data,
  files,
  labels,
}: {
  data: Result;
  files: File[];
  labels: string[];
}) {
  const { rows, runs } = data;
  const [tick, setTick] = useState(0),
    [playing, play] = useState(true),
    [truth, setTruth] = useState<string[]>(rows.map(() => ""));
  const len = phases.length,
    end = rows.length * len - 1,
    index = Math.floor(tick / len),
    step = tick % len,
    r = rows[index],
    first = r.quality[0],
    final = r.quality[level(r)];
  const total = rows.reduce((a, v) => a + v.bytes, 0),
    ref = rows.reduce((a, v) => a + v.quality[2].bytes, 0);
  useEffect(() => {
    if (!playing) return;
    if (tick === end) {
      play(false);
      return;
    }
    const timer = setTimeout(() => setTick((t) => t + 1), 480);
    return () => clearTimeout(timer);
  }, [tick, playing, end]);
  function select(i: number) {
    play(false);
    setTick(i * len + len - 1);
  }
  const report = useRef<HTMLDivElement>(null);
  useEffect(() => {
    report.current?.scrollIntoView({ block: "start" });
  }, []);
  const steps = [
    "Görüntü alındı",
    "Düşük kalite oluşturuldu",
    "L aktarıldı",
    "İlk AutoML tahmini",
    "Kazanç hesaplandı · " + r.route,
    r.extra ? "Ek inceleme · " + bytes(r.extra) : "Ek aktarım gerekmedi",
    "Nihai tahmin · " + labels[r.final],
    "Çıkış",
  ];
  const known = truth.filter(Boolean).length;
  return (
    <div className="liveReport" ref={report}>
      <div className="between">
        <h3>Analiz tamamlandı · {files.length} görüntü</h3>
        <button onClick={() => download(data, labels, truth)}>
          Demo JSON indir
        </button>
      </div>
      <Tiles
        items={[
          ["Simüle edilen yük", bytes(total)],
          ["Q90 tasarrufu", pct(1 - total / ref)],
          ["Ek bütçe kullanımı", bytes(r.used)],
          ["Kalan", bytes(r.limit - r.used)],
          ["Backend · parti", fmt(r.elapsed) + " ms"],
          ["Ağ simülasyonu", fmt(r.network) + " ms"],
        ]}
      />
      <p>
        AutoGluon · parti içindeki sınıflandırma süreleri{" "}
        {r.predictor_ms
          .map((ms, i) => "LMH"[i] + " " + (ms ? fmt(ms) + " ms" : "çalışmadı"))
          .join(" · ")}
        . Bu süreler backend toplamına dahildir.
      </p>
      <article className="rig">
        <div className="between">
          <b>
            Sonuç oynatımı · {index + 1}/{rows.length} · {steps[step]}
          </b>
          <button
            className="light"
            onClick={() => {
              if (tick === end) setTick(0);
              play(!playing);
            }}
          >
            {playing ? "Duraklat" : tick === end ? "Tekrar oynat" : "Devam et"}
          </button>
        </div>
        <Conveyor
          row={r}
          step={step}
          run={playing}
          labels={labels}
          duration={playing ? 350 : 0}
        />
        <small>
          Yükleme tamamlandı. Hat, hesaplanmış adımları görselleştirir. AutoML
          sonrasında iki kazanım tahmini hesaplanır. L kabul edilirse ek aktarım
          yoktur.
        </small>
      </article>
      <fieldset>
        <Pick
          name="İncelenen görüntü"
          list={rows.map((_, i) => i)}
          val={index}
          set={(s) => select(+s)}
          render={(s) => +s + 1 + " · " + files[+s].name}
        />
        <Pick
          name="İsteğe bağlı kullanıcı etiketi"
          list={["", ...labels]}
          val={truth[index]}
          set={(s) => {
            select(index);
            setTruth(truth.map((t, i) => (i === index ? s : t)));
          }}
          render={(s) => s || "Gerçek etiket bilinmiyor"}
        />
      </fieldset>
      <div className="why">
        <strong>
          {labels[first.pred]} → {labels[r.final]} · {r.route} ·{" "}
          {first.pred === r.final ? "Tahmin korundu" : "Tahmin değişti"}
        </strong>
        {explain(r)} Toplam {bytes(r.bytes)}.{" "}
        {truth[index]
          ? "Kullanıcı etiketi · " + truth[index]
          : "Gerçek etiket bilinmiyor"}
        .
      </div>
      <div className="choices lab">
        {r.quality.map((q, j) => (
          <article key={j} className={"q" + j}>
            <h3>
              {qualities[j]} · Q{jpeg[j]}
            </h3>
            <Photo
              title={qualities[j] + " · #" + (index + 1)}
              q={q}
              onOpen={() => play(false)}
            />
            <p>
              {q.size} · {bytes(q.bytes)}
            </p>
            <b>
              {q.p
                ? labels[q.pred] +
                  " · " +
                  (j === level(r) ? "Nihai" : "İncelendi")
                : "Yalnız önizleme"}
            </b>
            {q.p && (
              <>
                <Probabilities q={q} labels={labels} />
                <small>
                  Entropi {fmt(q.entropy, 4)} · T {fmt(q.temperature, 5)} ·{" "}
                  {q.threshold == null
                    ? "En yüksek olasılık"
                    : "Kusur eşiği " + pct(q.threshold)}
                </small>
              </>
            )}
          </article>
        ))}
      </div>
      <article>
        <h3>Karar monitörü · {nameOf(r.method)}</h3>
        {data.ds === "ks" ? (
          <p>
            Kalibrasyon sonrası kusur olasılığı ilgili eşiğe eşit veya
            üzerindeyse kusurlu seçilir. Bu nedenle %50 altında da kusurlu
            sonucu alınabilir.
          </p>
        ) : (
          <p>
            En yüksek olasılıklı sınıf seçilir. NEU V2 toplam regresyon
            kazancını ortak bütçe altında en yüksek yapar.
          </p>
        )}
        <table>
          <thead>
            <tr>
              {[
                "L’den geçiş",
                "Ek maliyet",
                "Düzeltme",
                "Bozma",
                "Net fark",
                "Regresyon",
                "Kazanç / B",
                "Temel skor",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[0, 1].map((i) => (
              <tr key={i}>
                <td>{qualities[i + 1]}</td>
                <td>{bytes(r.quality[i + 1].bytes)}</td>
                <td>{pct(r.fix_prob[i])}</td>
                <td>{pct(r.risk[i])}</td>
                <td>{fmt(r.gain[i], 6)}</td>
                <td>{fmt(r.regression[i], 6)}</td>
                <td>
                  {(
                    (r.method === "reg" ? r.regression[i] : r.gain[i]) /
                    r.quality[i + 1].bytes
                  ).toExponential(3)}
                </td>
                <td>{fmt(r.utility[i], 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Net fark = düzeltme − bozma. Kolektor V2 pozitif net farkı bayt başına
          sıralar. Regresyon yönteminde bayt oranı regresyon tahmininden,
          diğerlerinde net farktan hesaplanır. Alternatifler kendi eşik, maliyet
          ve sıralama kurallarını temel skora uygulayabilir.
        </p>
        <small>
          {first.model} → {final.model} · Ek sınır {bytes(r.limit)}. Gönderici M
          ve H dosya uzunluklarını 8 B ile bildirir. HTTP yüklemesi ve üç
          önizleme bu simülasyona dahil değildir.
        </small>
      </article>
      {runs.length > 0 && (
        <article>
          <h3>Aynı parti · ayrı politika çalıştırmaları</h3>
          <p>
            İlk ve son sınıf seçili görüntüye aittir. Toplamlar tüm partiyi
            kapsar. Sabit kaliteler tek dosya kullanır.{" "}
            {data.ds === "neu" &&
              "V1 kendi 64×64 JPEG ve özgün PNG protokolünü, 4 B metadata ve PNG tabanlı ek sınırı kullanır."}
          </p>
          <table>
            <thead>
              <tr>
                <th>Yöntem</th>
                <th>İlk</th>
                <th>Son</th>
                <th>Yol</th>
                <th>Ürün</th>
                <th>Parti</th>
                <th>Q90 tasarrufu</th>
                <th>İşlem ms</th>
                {known > 0 && <th>Kullanıcı doğruluğu (n={known})</th>}
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => {
                const x = run.items[index];
                return (
                  <tr key={run.method}>
                    <td>{nameOf(run.method)}</td>
                    <td>{labels[x.first]}</td>
                    <td>{labels[x.final]}</td>
                    <td>{x.route}</td>
                    <td>{bytes(x.bytes)}</td>
                    <td>{bytes(run.bytes)}</td>
                    <td>{pct(1 - run.bytes / ref)}</td>
                    <td>{fmt(run.ms)}</td>
                    {known > 0 && (
                      <td>
                        {pct(
                          run.items.filter(
                            (v, i) => truth[i] === labels[v.final],
                          ).length / known,
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </article>
      )}
    </div>
  );
}

export function Live() {
  const [files, setFiles] = useState<File[]>([]),
    [ds, D] = useState("ks"),
    [method, M] = useState("V2"),
    [budget, B] = useState(20),
    [speed, N] = useState(5),
    [compare, C] = useState(false);
  const [info, S] = useState<Info>(),
    [busy, W] = useState(false),
    [error, E] = useState(""),
    [data, A] = useState<Result>();
  const input = useRef<HTMLInputElement>(null),
    panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    request("info?ds=" + ds)
      .then((r) => r.json())
      .then((x) => {
        if (active) S(x);
      })
      .catch((e) => {
        if (active) E(e.message);
      });
    return () => {
      active = false;
    };
  }, [ds]);
  function clear() {
    A(undefined);
    E("");
  }
  function add(list: FileList | null) {
    if (!list || busy) return;
    clear();
    const next = [...files, ...Array.from(list)];
    if (next.length > 20) return E("En fazla 20 görüntü seçebilirsiniz.");
    if (
      next.some(
        (f) =>
          !["image/png", "image/jpeg"].includes(f.type) || f.size > 4000000,
      )
    )
      return E("JPEG veya PNG seçin. Dosya başına sınır 4 MB.");
    setFiles(next);
  }
  async function run() {
    clear();
    W(true);
    try {
      const body = new FormData();
      files.forEach((f) => body.append("files", f));
      const params = new URLSearchParams({
        ds,
        method,
        budget: String(budget),
        speed: String(speed),
        compare: String(compare),
      });
      const response = await request("inference/upload?" + params, {
        method: "POST",
        body,
      });
      A(await response.json());
    } catch (e) {
      E("Analiz tamamlanamadı. " + (e as Error).message);
    } finally {
      W(false);
    }
  }
  return (
    <div className="live" ref={panel}>
      <div className="between">
        <b>Live Inference Lab · Yerel CPU</b>
        <button
          className="light"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else
              panel.current
                ?.requestFullscreen?.()
                .catch(() => E("Tam ekran açılamadı."));
          }}
        >
          Tam ekran / çık
        </button>
      </div>
      <p>
        Yeni yüklemelerde modeller yeniden tahmin üretir. Üretim hattı
        geliştirme örneklerini oynatır. Akademik bulgular dondurulmuş test
        kayıtlarıdır.
      </p>
      <div
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        <input
          hidden
          type="file"
          ref={input}
          multiple
          accept="image/png,image/jpeg"
          disabled={busy}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <strong>Görüntüleri buraya bırakın</strong>
        <span>
          1–20 JPEG veya PNG · dosya başına 4 MB ve 4 MP · en az 32 px · oran en
          çok 8:1
        </span>
        <button disabled={busy} onClick={() => input.current?.click()}>
          Dosya seç
        </button>
      </div>
      {files.length > 0 && (
        <>
          <div className="between">
            <b>
              {files.length} görüntü ·{" "}
              {bytes(files.reduce((s, f) => s + f.size, 0))} kaynak dosya
            </b>
            <button
              disabled={busy}
              className="light"
              onClick={() => {
                clear();
                setFiles([]);
              }}
            >
              Tümünü temizle
            </button>
          </div>
          <div className="queue">
            {files.map((file, i) => (
              <div key={i}>
                <Thumbnail file={file} />
                <button
                  disabled={busy}
                  aria-label={"Kaldır " + file.name}
                  onClick={() => {
                    clear();
                    setFiles(files.filter((_, j) => i !== j));
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="overviewgrid">
        {["ks", "neu"].map((k) => (
          <button
            disabled={busy}
            key={k}
            aria-pressed={ds === k}
            onClick={() => {
              if (ds !== k) {
                clear();
                S(undefined);
                D(k);
              }
            }}
          >
            <strong>{k === "ks" ? "KolektorSDD2" : "NEU"}</strong>
            {k === "ks"
              ? "Belirli yüzeylerde kusurlu veya kusursuz ayrımı"
              : "Altı metal kusuru türü. Kusursuz sınıfı yoktur."}
          </button>
        ))}
      </div>
      <p className="caution">
        Eğitim alanı dışındaki fotoğraflarda güvenilirlik doğrulanmadı. Otomatik
        alan dışı tespiti yoktur.
      </p>
      {info && (
        <>
          <fieldset disabled={busy}>
            <Pick
              name="Algoritma"
              list={info.methods}
              val={method}
              set={(s) => {
                clear();
                M(s);
              }}
              render={nameOf}
            />
            <Pick
              name="Ek bütçe"
              list={info.budgets}
              val={budget}
              set={(s) => {
                clear();
                B(+s);
              }}
              render={(s) => "%" + s}
            />
            <Pick
              name="Ağ · Mbps"
              list={info.speeds}
              val={speed}
              set={(s) => {
                clear();
                N(+s);
              }}
              render={(s) => fmt(+s, 1)}
            />
            <label className="check">
              <input
                type="checkbox"
                checked={compare}
                onChange={(e) => {
                  clear();
                  C(e.target.checked);
                }}
              />
              Politikaları karşılaştır
            </label>
            <button disabled={!files.length} onClick={run}>
              Analizi başlat
            </button>
            <button className="light" onClick={clear}>
              Sonuçları temizle
            </button>
          </fieldset>
          <p>
            {files.length > 1
              ? "Parti modunda tüm ilk tahminler birlikte değerlendirilir."
              : "Tek görüntü aynı algoritmanın n=1 durumudur. H için %100 gerekir."}{" "}
            Ek sınır, toplam Q90 boyutunun %{budget} kadarıdır. Sınıflar ·{" "}
            {trLabels(info.labels).join(", ")}.
          </p>
        </>
      )}
      {busy && <p role="status">Yerel model yanıtı bekleniyor…</p>}
      {error && <p role="alert">{error}</p>}
      {data && info && (
        <Report data={data} files={files} labels={trLabels(info.labels)} />
      )}
    </div>
  );
}

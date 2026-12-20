# Kurulum ve yeniden üretim

macOS ARM64 üzerinde Python 3.12.1, Node 20.20.2, npm 10.8.2 ve önceden kurulu libomp 21.1.7 kullanıldı. Veri ve öğrenilmiş dosyalar Git'e dahil edilmez. Yetkili yerel kopya varsa aynı göreli dizinlere salt güvenilen kaynaklardan yerleştirin. Pickle ve joblib dosyaları kod çalıştırabilir.

## Var olan yerel ortam

```sh
scripts/run -c 'from v2.final import lock; lock()'
scripts/run -m uvicorn backend.main:app --host 127.0.0.1 --port 8012
```

İkinci terminalde aşağıdakini çalıştırın.

```sh
INSPECTWISE_API=http://127.0.0.1:8012 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5182 --strictPort
```

V2 http://127.0.0.1:5182/v2 ve V1 http://127.0.0.1:5182/ adresinde. Swagger http://127.0.0.1:8012/docs adresinde. Ağırlıklar ve veriler yoksa aşağıdaki ayrı kopya sürecini uygulayın.

## Yalnız yeni, ayrı yeniden üretim kopyasında

Aşağıdaki deney komutları aynı adlı raporlar üretebilir. Araştırma aslı üzerinde çalıştırmayın. Arşiv indirmeden önce [KSDD2 lisansını](dataset_selection.md) ve [NEU kayıtlarını](../progress.md) inceleyin. NEU lisans belirsizliğinde izinli yerel kopyayı kullanın.

```sh
sh scripts/setup.sh
mkdir -p data/v2 models/v2 experiments/v2
curl -fLsS https://go.vicos.si/kolektorsdd2 -o data/v2/ks.zip
curl -fLsS https://www.kaggle.com/api/v1/datasets/download/kaustubhdikshit/neu-surface-defect-database -o data/neu.zip
shasum -a 256 data/v2/ks.zip data/neu.zip
```

Her iki özeti lock.json ile karşılaştırın. Farklı sürümde durun. V1 için sırasıyla aşağıdakileri çalıştırın.

```sh
scripts/run inspectwise/data/prepare.py
scripts/run inspectwise/features/core.py
scripts/run scripts/profile_test.py
scripts/run scripts/train.py
scripts/run scripts/evaluate.py
```

V2 için boş yerel çıktı dizinleriyle başlayın. Dış kat ve kalite önbellekleri yalnız aynı ayarlar için geçerlidir. Yarım bir AutoGluon dizininde geçerli run.json yoksa yetkili çalışma kopyasında onu ayrı yedek klasörüne taşıyın. Mevcut deney kilidi yeni eğitimle aynı olamaz. Aşağıdaki kilit taşıma adımı yalnız yeni yeniden üretim kopyasında kullanılmalıdır.

```sh
scripts/run -m v2.data
scripts/run -m v2.pilot
scripts/run -m v2.train
scripts/run -m v2.experiment neu
scripts/run -m v2.experiment ks
mv -n docs/v2/lock.json docs/v2/published-lock.json
scripts/run -m v2.final
scripts/run scripts/v2_stats.py neu
scripts/run scripts/v2_stats.py ks
scripts/run scripts/v2_inference.py
scripts/run scripts/v2_latency.py
scripts/run scripts/v2_plots.py
scripts/run scripts/v2_supplement.py
```

Eğitim ve zamanlamanın birebir aynı olması beklenmez. Yeni kilit yeni çalışmaya aittir. V1 karar kaydı V2'nin V1 kıyası için gerekir. İki veri kümesinin testleri artık gözlendi. Yeni seçimler bağımsız tekrar değildir.

## Doğrulama

```sh
scripts/run -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
cd frontend && node research.mjs
```

Chrome ve yukarıdaki iki canlı süreç tarayıcı senaryosu için gereklidir. .cache/v2-clean altındaki izole kopyaya pip ve npm ile kurulum yapıldı. Ayrı kopyaya yerel izinli veri, eğitim ve karar kayıtları alındı. 34 Python ve 4 Vitest testi ile TypeScript ve üretim derlemesi geçti. Bu kontrol sıfırdan ikinci tam eğitim değildir.

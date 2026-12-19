# Aşama 2 | Yerel geliştirme ortamı

19 Aralık 2026 · başlangıç main ecffd48

## Donanım ve kurulum

Mac14,2 MacBook Air, Apple M2, 8 CPU çekirdeği, 16 GiB fiziksel bellek, macOS 27.2.1 (26B131). Kurulum başında veri bölümünde 73 GiB kullanılabilir alan ölçüldü. memory_pressure serbest sistem belleği göstergesi %72 idi. Bu anlık gösterge eğitimde kullanılabilecek kesin RAM miktarını vermez.

Python 3.11 bulunmadığı için mevcut ARM64 CPython 3.12.1 kullanıldı. Homebrew libomp 21.1.7 zaten kuruluydu. Sistem Python'una paket kurulmadı. Node 20.20.2 ve npm 10.8.2 mevcut kurulumdan kullanıldı. Yeni bağımlılıklar .venv ve frontend/node_modules içindedir.

İlk pip ve npm denemelerinde ağ adları çözülemedi. İzinli ağ erişimiyle aynı proje ortamında kurulum sürdürüldü. Donanım sorgusu da ilk kısıtlı çalıştırmada engellendi ve izinli çalıştırmada doğrulandı. İlk boş paket dosyalarını oluştururken zsh joker karakteri eşleşmedi. Dizin adları açıkça belirtilerek işlem tamamlandı.

## Tekrar kurulum

Proje kökünde, aynı Python ve Node sürümleriyle çalıştırın. Python kilidi bu macOS ARM64 ortamında üretildi. Diğer platformlarda doğrulanmadı. İlk kurulum ağ gerektirir.

```sh
sh scripts/setup.sh
sh scripts/check.sh
```

Doğrudan Python bağımlılıkları requirements.in içinde, kurulan sürümler requirements.txt içinde tutulur. Kurulum betiği pip 26.3.1 kullanır. Frontend için package.json ve package-lock.json birlikte saklanır. npm ci mevcut frontend/node_modules dizinini yeniden oluşturur. Sadece kontrol için check.sh yeterlidir.

## Geliştirme

Ayrı terminallerde proje kökünden başlatın.

```sh
.venv/bin/python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
npm --prefix frontend run dev -- --host 127.0.0.1
```

API sağlık kontrolü http://127.0.0.1:8000/health ve OpenAPI arayüzü http://127.0.0.1:8000/docs adreslerinde bulunur. Frontend için Vite çıktısındaki yerel adresi kullanın. Sağlık kontrolü yalnız uygulamanın yanıtını gösterir. React başlangıç sayfası henüz API çağrısı yapmaz.

## Modül sınırları

- backend FastAPI girişini, frontend React ve TypeScript başlangıç ekranını barındırır.
- inspectwise altında data, features, models, algorithms, evaluation ve simulation ileriki aşamalar için boş Python paketleridir.
- configs/pilot.toml kurulum deneyini yapılandırır. scripts/pilot.py çalıştırıldığında sklearn Wine verisini yerel paketten okur. NEU verisi kullanılmaz.
- tests Python kontrollerini, frontend/src/App.test.tsx React bileşen testini içerir.
- Kök data, models ve experiments yerel veriler, eğitilmiş modeller ve ölçümler içindir. Git dışında tutulur. inspectwise/models ise kaynak kod dizinidir.

## Frontend doğrulaması

React ve React DOM 19.3.1, Recharts 3.11.3, TypeScript 5.9.3, Vite 7.3.8, Vitest 4.1.12, @types/react 19.3.4 ve @types/react-dom 19.3.0. İlk npm install denetimi 86 pakette 0 açık bildirdi. Yerel önbellekle çevrimdışı npm ci başarılı oldu. Vitest statik HTML başlık kontrolü 1/1 geçti. tsc --noEmit ve vite build başarılı oldu. Tarayıcı ve ekran boyutu testleri bu aşamanın kapsamında değil.

## Python doğrulaması ve pilot kaydı

AutoGluon Tabular 1.6.4, LightGBM 4.7.0, CatBoost 1.2.10, XGBoost 3.3.0, scikit-learn 1.9.1, NumPy 2.5.5, pandas 2.3.3, SciPy 1.18.1, OpenCV headless 5.1.0.95, Pillow 13.0.0, scikit-image 0.26.0, Matplotlib 3.11.2, Seaborn 0.13.2, FastAPI 0.168.3, Uvicorn 0.58.0, pytest 9.2.0. Toplam 69 sabit sürüm [requirements.txt](../requirements.txt) içinde. Sanal ortam 857 MiB, node_modules yaklaşık 100 MiB.

İlk pytest çalışmasında üç test geçti. Starlette TestClient kullanımdan kaldırma uyarısı nedeniyle sağlık testi HTTPX ASGITransport ile güncellendi. pip önbelleği proje içine yönlendirildi. joblib fiziksel çekirdek sorgusu kısıtlı ortamda hata verdiğinden pilotta LOKY_MAX_CPU_COUNT iki olarak ayarlandı. Son kontrolde pip check temiz, pytest 3/3 geçti. Testler sağlık ve OpenAPI, PNG dönüşümü ve LBP ile renk paleti, SciPy tamsayılı çözücü kontrollerini kapsar.

Kurulum betiği mevcut sanal ortam ve yerel npm önbelleğiyle çevrimdışı yeniden çalıştırıldı. Python için sıfırdan ikinci bir ortam kurulmadı. Ardından check.sh başarılı oldu. Son Vite derlemesi 418 ms sürdü.

Wine veri kümesi 178 örnek ve 3 sınıf içerir. Tabakalı bölme tohumu 42. AutoGluon'a verilen 142 satırın 113'ü eğitim, 29'u iç doğrulama için kullanıldı. Ayrılan 36 satır yalnız son değerlendirmeye girdi. medium_quality ile sıralı eğitim yapıldı. Tüm adayların günlüğünde cpus=2, gpus=0 doğrulandı. PyTorch kurulu olmadığı için isteğe bağlı CUDA sorgusu uyarı verdi. Seçilen beş modelde eğitim hatası oluşmadı.

|Son çalıştırma|İç doğruluk|Günlükteki fit_time (s)|
|---|---:|---:|
|LightGBM|1,00|0,197|
|CatBoost|1,00|0,407|
|XGBoost|1,00|0,149|
|RandomForest|1,00|0,288|
|ExtraTrees|1,00|0,210|
|WeightedEnsemble_L2|1,00|0,173|

İlk fit 4,425 s, son fit 1,548 s. Son seçim WeightedEnsemble_L2, XGBoost ağırlığı 1,0. Ensemble birden çok modelin katkısını göstermiyor. İki çalıştırmada da ayrılmış Wine doğruluğu 36/36 ve Macro F1 1,00. Yeniden yükleme sonrası sınıflar aynı kaldı. Olasılık matrisi 36×3 ve her satırın toplamı tolerans içinde 1. Geçici model otomatik silindi. Bu küçük deney kurulum doğrulamasıdır. NEU performansı veya eğitim süresi hakkında çıkarım yapılamaz.

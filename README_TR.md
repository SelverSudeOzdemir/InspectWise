# InspectWise

[English](README.md) · [Kurulum](docs/v2/installation.md) · [Sonuçlar](docs/v2/final_results.md) · [Demo](docs/v2/demo_guide.md)

Küçük JPEG önizlemesi yüzey ayrıntısını kaybettiğinde hangi örneklerin daha yüksek kalitede yeniden gönderilmeye değer olduğunu araştırıyoruz. FastAPI ve React uygulaması, CPU üzerinde AutoGluon Tabular ile eğitilen üç sınıflandırıcıyı kullanır.

## Gerçek görüntü analizi

[V2 uygulamasında](http://127.0.0.1:5182/v2) **Gerçek görüntü analizi** ekranından 1–20 JPEG veya PNG yükleyin. Yerel CPU önce bütün düşük kalite görüntüleri sınıflandırır. Ortak bütçeden pay alan görüntüler yeniden incelenir. Aynı dosyalarla politika karşılaştırması yapabilir ve demo JSON dosyasını indirebilirsiniz.

[![Sentetik yüzeyde gerçek Kolektor tahmini ve üç JPEG önizlemesi](docs/assets/ui/live-qualities.png)](docs/assets/ui/live-monitor.png)

Chrome çekiminde sentetik yüzey için model orta kaliteyi seçti. Yüksek kalite yalnız önizleme olarak gösteriliyor. [NEU karar monitöründe](docs/assets/ui/live-monitor.png) aynı sentetik yüzeyin iki kopyası kullanıldı. Bu örnekler akademik ölçümlere dahil edilmedi. NEU'da kusursuz sınıfı yoktur.

[İki dakikalık demo](docs/live_inference/demo_guide.md) · [Mimari](docs/live_inference/architecture.md) · [API](docs/live_inference/api.md) · [Doğrulama](docs/live_inference/verification.md) · [Sınırlar](docs/live_inference/limitations.md)

## V2 çalışma alanı

[![KolektorSDD2 sonuçları, %20 ek bütçe](docs/assets/ui/overview.png)](docs/v2/final_results.md)

| [Üretim hattı simülasyonu](docs/v2/demo_guide.md) | [AutoML model seçimi](docs/v2/installation.md) |
|---|---|
| ![Ürün gelmeden önce hat](docs/assets/ui/line.png) | ![Kayıtlı doğrulama sonuçları](docs/assets/ui/automl.png) |

Chrome görüntülerinde hat boş, grafikler ve model kayıtları gerçek deneylerden alınmıştır. **20’li demo** geliştirme örneklerini yerel olarak oynatır. Ağ süresi simülasyondur.

## Karar mimarisi

![Karar akışı](docs/v2/architecture.png)

## Bilimsel soru ve yöntem

Daha ayrıntılı görüntü hatayı düzeltebilir veya doğru tahmini bozabilir. Fayda, düzeltme olasılığı eksi bozma olasılığıdır. Üç katlı eğitimde her görüntü için L→M, L→H ve M→H hedefleri üretilir. Amaç toplam beklenen faydayı, görüntü başına tek seçim ve ortak ek bayt sınırı altında en yükseğe çıkarmaktır. KSDD2'de olay modelleri ve pozitif fayda/bayt sırası, NEU'da regresyon ve çoktan seçmeli sırt çantası çözümü seçildi. Sıralı ve ek risk cezalı denetleyiciler deneysel adaydır.

[Diff-01](https://arxiv.org/abs/2307.02764) göreli doğruluğun öncülüdür. Katkı, gerçek dosya bedelleri altında bu fikrin üç kalite düzeyinde iki göreve uygulanması ve güçlü kontrollerle sınanmasıdır. [Literatür](docs/v2/literature_review.md) · [NEU](https://doi.org/10.1016/j.apsusc.2013.09.002) · [KSDD2](https://www.vicos.si/resources/kolektorsdd2/) · [AutoGluon](https://arxiv.org/abs/2003.06505)

## Bulgular

Ortak ek bütçe mikro partideki JPEG Q90 baytlarının %20'sidir. İlk JPEG, 8 bayt uzunluk alanı ve yeniden gönderilen dosyaların tamamı ayrıca sayılır. KSDD2 resmî testinde 1004 örnek vardır.

|Yöntem|Dengeli doğruluk|Kusur recall|Macro F1|B/görüntü|
|---|---:|---:|---:|---:|
|Geliştirmede seçilen entropi kontrolü|%82,02|%68,18|0,8177|3115|
|V2|%83,55|%70,91|0,8329|1514|
|Doğrudan orta kalite|%86,48|%80,91|0,8032|4479|

Birincil fark +1,53 puan, %95 güven aralığı +0,23 ile +3,17, tam permütasyon p=0,0485. Ek 13 karşılaştırmalı Holm analizinde düzeltilmiş p=0,533. V2 110 kusurdan 32'sini kaçırdı. Orta kalite 21 kusuru kaçırdı. Genel üstünlük veya fabrika onayı iddiası yoktur.

NEU altı kusur türü içerir. Daha önce görülen 360 görüntüde aynı ek bayt sınırıyla V1 %95,83, V2 %98,33 doğruluk sağladı. Bu keşifsel fark sınıflandırıcı değişikliklerini de içerir. KSDD2 için modeller yeniden eğitildi.

![KSDD2 dengeli doğruluk](docs/v2/ks_balanced.png)

## Yerel kullanım

Apple M2, Python 3.12.1, Node 20.20.2. Ham veriler ve ağırlıklar Git dışında. İlk kurulum, izinli verilerin edinimi ve eğitim için [kurulum belgesini](docs/v2/installation.md) izleyin. Hazır yerel dosyalarla iki ayrı terminalde çalıştırın.

```sh
scripts/run -m uvicorn backend.main:app --host 127.0.0.1 --port 8012
INSPECTWISE_API=http://127.0.0.1:8012 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5182 --strictPort
```

[V2](http://127.0.0.1:5182/v2) ve [V1](http://127.0.0.1:5182/) aynı sunucudadır. Demo geliştirme görüntülerinde hesaplanan kararları oynatır. Ağ süresi simülasyondur.

[Testler ve kurulum](docs/v2/installation.md) · [Sınırlar](docs/v2/limitations.md) · [İstatistik](docs/v2/statistical_analysis.md) · [Model kartları](docs/v2/model_cards.md) · [V1 kaydı](docs/progress.md)

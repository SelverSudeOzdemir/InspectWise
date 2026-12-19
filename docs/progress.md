# InspectWise çalışma günlüğü

19 Aralık 2026, İstanbul. Saatler yerel terminal gözlemleridir. Git işlemleri yapılmadı. Aşamalar için komutlar proje kökünden çalıştırılır.

## 3 · 15.42–15.42.43 | Veri

[NEU](https://faculty.neu.edu.cn/songkc/en/zdylm/263265/list/) ve [Song ve Yan](https://doi.org/10.1016/j.apsusc.2013.09.002) kaynaklı veri için [Kaggle NEU-DET](https://www.kaggle.com/datasets/kaustubhdikshit/neu-surface-defect-database) aynası kullanıldı. Orijinal sınıflandırma BMP dosyalarıyla bit eşitliği doğrulanmadı. JPEG görüntüler yeniden kodlanıyor. XML konumları kullanılmadı. Kaggle metadata licenseName Unknown. Yeniden dağıtım izni doğrulanmadı. Görüntü içeren çıktıları paylaşmayın. İlk DNS engeli izinli erişimle çözüldü.

```sh
mkdir -p data
curl -fL https://www.kaggle.com/api/v1/datasets/download/kaustubhdikshit/neu-surface-defect-database -o data/neu.zip
shasum -a 256 data/neu.zip
scripts/run inspectwise/data/prepare.py
```

SHA256 2ccaff85d88567c52708c2f9dc4dec10cff8650749df2984f03b38716998460f. Arşiv CRC, çözümleme, klasör ve ad kontrolü geçti. 1800 gri 200×200 örnek. Altı kusur tipinin her biri 300. Sağlam ürün yok. Bir patches piksel tekrarı korundu. 32×32 küçük görüntülerin korelasyonu ≥0,98 veya 64 bit DCT pHash Hamming uzaklığı ≤6 olan çiftler bağlı bileşenlere alındı. 1777 grup, en büyük 8. Üretim lotları bilinmiyor. Eşikler tüm benzerlikleri garanti etmez.

Eski klasör ayrımı birleştirildi. 42, 17, 73 için sınıf başına 180/30/30/60. Türevler manifest satırından ayrılmaz. data/manifest.csv içinde hash, grup, ortalama, standart sapma ve bölmeler var. data/gallery.png eğitimden sınıf başına dört görüntü içerir.

## 4 · 15.42.43–15.43.48 | Simülasyon

scripts/run inspectwise/features/core.py ardından scripts/run scripts/profile_test.py. İlk pilot çağrılarında yüksek kalite önbelleği tamamlanmamıştı. Tamamlandıktan sonra dört profil de geçti. data/{low,alt,medium,high}.csv ve .npy sırası manifest ile aynıdır. PSNR ve SSIM doğrusal büyütmeden sonra ölçüldü. Laplacian varyans farkı doku kaybı için yaklaşık gösterge. Gecikme yalnız yük üzerinden 1 ve 10 Mbit/s simülasyonudur.

|Profil|Ortalama bayt|PSNR dB|SSIM|Pilot doğruluk|Pilot log loss|
|---|---:|---:|---:|---:|---:|
|64 Q30|596,72|29,84|0,640|0,9860|0,1803|
|96 Q40|1043,67|31,54|0,733|0,9814|0,1527|
|128 Q60|1997,89|33,35|0,816|0,9860|0,1269|
|200 PNG|24744,13|∞|1|0,9953|0,0892|

42 eğitiminden grup ayrımlı 215 örnekli iç pilot, 80 Extra Trees. 64 Q30 en küçük yükle yüksek doğruluk verdi. 200 PNG en düşük kayıp nedeniyle ikinci aşama. Orta model eklenmedi. 64 Q30 için yalnız LBP ve yön histogramı %89,30 verdi. Her iki modelde tam özellikler sabitlendi. Pilot yalnız ana eğitimde yapıldı. Diğer tohumlarda bölüm örtüşmesi nedeniyle sonuçlar bağımsız tekrar sayılmaz.

## 5 · 15.43.48–15.48 yaklaşık | AutoML

scripts/run scripts/train.py. Aşama 5 ve 6 her tohum için art arda yürütüldü. 42, 17 ve 73 için 3 kat grup ayrımlı eğitim, her çağrıda eğitim içinden grup ayrımlı %20 doğrulama. Şahsi ayar araması yerine beş aile (RF, XT, GBM, CAT, XGB), son L/H ve regresyon için ikinci GBM yapısı ve AutoGluon ağırlıklı ensemble. Log loss veya MSE seçimi. Açık kapsamlı HPO yok. 2 CPU, 0 GPU. torch kontrol uyarıları sürdü. AutoGluon düşük örnek sayısında otomatik kalibrasyonu kapattı. Bağımsız sıcaklık değerlendirmesi ayrı.

110 görüntü özelliği. Dört hücrede normalize gradyan yön histogramı (sade HOG), üç ölçek LBP, GLCM, Gabor, gri histogram ve özetler. Görüntü başına sabit dönüşümler öğrenilmiş ölçekleyici kullanmaz. experiments/{seed} altında her modelin JSON kaydı, iç doğrulama sınıf metrikleri, eğitim ve doğrulama kimlikleri, boyut, fit süresi, süreç CPU saniyesi ve anlık RSS var. RSS tepe bellek değildir. Model klasörünü ve JSON'u birlikte koruyun. Aynı ayarlarla kesinti sonrası komut mevcut JSON kontrol noktalarını yeniden kullanır. Yapılandırma değişirse ayrı çalışma dizini gerekir.

## 6 · 15.44–15.48 yaklaşık | Karar

[Diff-01](https://arxiv.org/abs/2307.02764) göreli doğruluk hedefinin öncülüdür. İkili düzeltme ve bozma olasılıklarının farkı, üç sınıf farkı ve doğrudan regresyon içinden dev MSE ile seçim yapıldı. Ön protokoldeki regresyon tek seçenek olmaktan çıkarıldı. Gerçek sınıf ve ikinci tahmin yalnız kat dışı hedef üretir. Maliyet önceden kodlanmış PNG uzunluğu, ilk JPEG ile birlikte 4 bayt uzunluk alanı ödenir. Profil eğitimde sabit olduğundan değişen kaliteye uyum öğrenilmedi.

Aynı grubu bölmeden en fazla 20 örnekli partilerde gerçek tamsayı maliyet ve pozitif tahmini değer kullanılarak baskılanan maliyet-değer çiftleri elenir. Her öğe en fazla bir kez seçilir. Aynı veya daha ucuz ve daha değerli durumun tüm gelecek seçimleri yapılabileceğinden eleme optimumu korur. Küçük örneklerde tüm alt kümelerle kontrol edildi. İlk testte 15 geçti, seed 73 henüz eğitildiği için bir test atlandı. Kesin kontroller aşağıdadır.

## 7 · 15.47.48–15.48.49 | Bağımsız test

scripts/run scripts/evaluate.py ardından scripts/run scripts/report.py. experiments/lock.json SHA256 2e279c85f1be48809b0f48a7b553c3393ec8256d87c091d959134aa51374fd5c. İlk test tahmininden önce üretildi. Yerel zaman damgası dış kayıt değildir. Model dosyası değişmişse betik durur. Sonuçlar experiments/results.csv ve JSON, decisions.csv, intervals.csv, classic.csv, calibration.csv. docs/results içindeki aktarılabilir özetler ve 300 dpi grafikler rapora hazır. Görsel örnekler data/profiles.png ve data/gallery.png içinde yerel.

[Sayısal özet](results/summary.csv) tüm bütçeleri kapsar. Temiz koşulda Random 30 sıra ortalaması, sentetiklerde tek sıra. eval_ms karar ile metrik hesabının toplamıdır. low_ms, high_ms ve gain_ms önbellekten tüm partiye toplu model süreleridir. Her politikanın uçtan uca gecikmesi ölçülmedi. encode_both_ms her iki dosyanın hazırlığıdır. Simülasyon 1 veya 10 Mbit/s ile istek başına 50 veya 10 ms ekler. 2439 satırda sıfır ihlal. Sınıf sırası manifest etiketlerinin alfabetik sırası.

Seed 42 testinde 360 görüntü. %20 için IGBR %95,83, Macro F1 %95,84. 1.879.963 bayt, 1.662.547 / 1.786.510 ek bütçe. Always High'a göre %78,95 tasarruf, −0,56 yüzde puanı doğruluk. Always Low'a göre +0,56 puan, göreli +%0,58. Oracle farkı −2,78 puan. 12 olası düzeltmeden 5'i alındı, 3 doğru bozuldu. patches sınıfında tam geçiş 5 bozulma ve 2 düzeltme, pitted_surface 2 bozulma ve 4 düzeltme, inclusion 1 bozulma 3 düzeltme, scratches 3 düzeltme. Diğer iki sınıfta doğruluk değişmedi. Bildirilen ilişkiler nedensellik göstermez.

H1 −1,11 puan [%95 −3,33 ile +1,11]. H2 −0,83 puan [Bonferroni %97,5 −3,33 ile +1,67]. H3 sıfır, iki sıralamada eşleşmiş doğru sayıları aynı. Hiçbir üstünlük hipotezi desteklenmedi. 10000 eşleşmiş parti bootstrap örneklemesi, parti içi bağımlılık nedeniyle görüntü düzeyinde McNemar kullanılmadı. 17 ve 73 için H1 sırasıyla 0 ve −0,28 puan. Dev MSE seçimi 42/73 için ayrı olasılıklar, 17 için regresyon. Üç seed aynı seçim prosedürünü sınar.

Ana seed kat dışı 35 düzeltme ve 9 bozma, geliştirmede yalnız 3 ve 2. Ayrı olasılıklar MSE 0,026844, üç sınıf 0,026865, regresyon 0,027367, sıfır 0,027778. MSE sıralama yararını garanti etmiyor. Testte üç sınıf %96,67, dokusuz %96,39, olasılıksız %95,83, maliyet girdisiz %95,56. Sonuncuda gerçek maliyet fiziksel kısıtta hâlâ var. Kazanım sırası ve bayt başına kazanım %95,83. Kalibre entropi/bayt %96,94. Ana yöntemde kalibrasyon yok. Yeni test olmadan seçim değişmeyecek.

Sabit 200 ağaçlı RF ana testte düşük %93,61, yüksek %98,89. AutoML düşükte avantajlı, yüksekte geride. RF tüm eğitimde, AutoML iç doğrulama ayırarak çalıştı. Eğitim hacmi farkı etkiyi karıştırabilir. Gürültü altında IGBR %78,61, bulanıklıkta %88,06, Q15 altında %86,67. Sentetik deneyler gerçek fabrika ölçümü değildir. Yüksek frekanslı dokunun kaybı olası mekanizma, doğrudan nedensel test yapılmadı. İkinci veri kümesi eklenmedi.

### Ek tanılar

scripts/run scripts/report.py ile tekrarlanır. En düşük güvenli 36 görüntünün 24'ünde ilk tahmin zaten doğru. PNG boyutlarının değişim katsayısı %22,60. Buna rağmen kazanç/bayt sıralaması ana noktada iyileşmedi. Tüm veride en düşük ortalama SSIM crazing (0,392) iken testte bu sınıfta doğruluk geçişi yok. inclusion SSIM 0,885 olmasına rağmen 3 düzeltme var. Görüntü benzerliği ve sınıflandırma yararı aynı şeyi ölçmüyor. Eğitim pilotu kuvvetli olsa da held-out sonuçlar daha düşük kaldı. [Sınıflar](results/classes.csv), [kalite](results/quality.csv), [güven dilimleri](results/reliability.csv), [tohum dağılımı](results/seeds.csv), [Random değişkenliği](results/random.csv), [Low farkları](results/vs_low.csv).

Ana testte doğrudan PNG Macro F1 0,963718. Bakılan ana adaptif yöntemler içinde bu değeri en az baytla geçen ölçülmüş noktalar %10 bütçede Entropy ve Entropy KP (0,96386, 2866,63 B/görüntü, %88,45 tasarruf). Bu geriye dönük betimsel bulgudur. IGBR dokuz bütçede bu F1 düzeyine erişmedi. %100 bütçede dahi yalnız pozitif tahminler seçildi. Üç tohumda %20 IGBR doğruluğu ortalama %97,13 ve örnek standart sapması 1,25 puan. Entropy/B %97,59 ve 0,70 puan. Ek tohumlarda eğitim ve testler ana bölmeyle örtüşür.

## 8 · 15.48.49–15.50.27 | FastAPI

scripts/run -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

Yerel port erişimi ilk denemede engellendi. İzinli başlatma başarılı. /api/info geliştirme kimlikleri ve profil listesini verir. /api/batch sınıflandırma, karar ve simülasyonu çalıştırır. stream=true NDJSON, sample tekil karşılaştırma içindir. /api/upload 4 MB ve 4 megapiksel sınırlarıyla JPEG/PNG kabul eder. Yüklenen görüntü 200×200 griye dönüştürülür ve saklanmaz. /api/results/summary.csv, summary.json ve models.json indirme ve model kayıtları sağlar. Swagger /docs yolundadır. Yalnız güvenilen yerel model dosyalarını yükleyin. Kimlik doğrulaması ve genel ağ dağıtımı yoktur.

## 9 · 15.50.27–15.52.46 | Arayüz

npm --prefix frontend run dev -- --host 127.0.0.1 --strictPort

Vite /api isteklerini 8000 portuna iletir. İlk yerel port kısıtı izinli başlatma ile giderildi. Genel bakış, hat, inceleme, yöntem karşılaştırması, AutoML, sonuçlar ve yöntem açıklaması hazır. Hat seed 42 geliştirme verisinden 20 görüntü gösterir. Kararlar parti sonunda hesaplanıp NDJSON ile aktarılır. Oynatma hızı ağı veya hesaplama hızını değiştirmez. Önizleme baytları fiziksel ağ trafiği olarak raporlanmaz. Yalnız demo için düşük ve yüksek karşılaştırmaları ek hesaplama yapabilir. Haricî görüntülerde etiket yoktur. Önceden ölçülmüş deneyler salt okunur. Tarayıcıda dosya yüklemeleri sunucu tarafı boyut kontrolüne tabidir.

## 10 · 15.52.46–15.56 yaklaşık | Doğrulama

```sh
scripts/run -m pytest -q
scripts/run -m pip check
npm --prefix frontend test
npm --prefix frontend run build
cd frontend
node browser.mjs
```

Chrome ile son komut için iki yerel servis açık olmalıdır. İlk kısıtlı Chrome başlatma başarısız oldu. İzinli Chrome çalıştırması başarılı. Playwright Core 1.66.1 ve Prettier 3.10.3 frontend geliştirme bağımlılıklarıdır. Yerel biçimlendirmede Ruff 0.17.8 kullanıldı. Eğitim için gerekmez.

- Python 24/24 geçti. 51 model kaydı yeniden açıldı, seçili model adları ve kilit hash'leri kontrol edildi. 27 ana karar kümesinde tahmin, maliyet, pozitif kazanım ve olasılıklar denetlendi. Eksik modeller, hatalı format, aşırı boyut, hatalı parametreler ve etiket gerektiren Oracle davranışı sınandı.
- Vitest 3/3 geçti. Akışın bölünmüş UTF-8 karakteri ve eksik parti kontrolleri eklendi. İlk derlemede büyük paket uyarısı çıktı. Grafikler ayrıldı. Akış ayrıştırmasında TypeScript tip uyuşmazlığı giderildi. Son TypeScript ve production build başarılı.
- Gerçek Chrome'da 1440, 1280, 1024, 768 genişlikte 7 ekran için sayfa yatay taşma kontrolü geçti. Hat başlatma, duraklatma, devam, sıfırlama, laboratuvar ve yükleme denendi. 11 politika uygulama API'sinde 20'şer gerçek görüntüyle çalıştı. Her politika için tüm kullanıcı etkileşimleri ayrı ayrı otomatikleştirilmedi.
- docs/assets/local altında 10 gerçek tam sayfa görüntüsü var. overview1440, overview1280, overview1024, overview768, line, lab, page4, page5, page6 ve page7. Görsel içeren dosyaları izinsiz yüklememek için bu klasör gitignore kapsamındadır.

### Teslim sınırı

Kod, testler, yapılandırmalar, frontend paket kilidi ve docs/results içindeki toplu ölçümler paylaşılabilir. data, models ve experiments içerikleri yereldir. Eğitim çıktılarının varlığına bağlı testler temiz klonda dosyalar üretilene kadar atlanır. Modellerin taşınabilir paketi, farklı makinede yeniden üretim, makale ve sunum henüz hazırlanmadı. Aşama 11 ve 12 bekliyor.

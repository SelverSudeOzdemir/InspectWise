# Deney protokolü | Onay öncesi taslak

## 1. Veri ve kilitleme

NEU sınıflandırma sürümünde altı sınıfta 300'er gri 200×200 görüntü bekleniyor. Lisans, okunabilirlik, etiket, boyut ve hash kontrolünden sonra tam kopyaları, doğrulanan yakın kopyaları ve bilinen kaynak gruplarını birlikte tut. Kalite türevlerini bölmeden sonra üret. Grup bütünlüğü öncelikli olmak üzere sınıf başına eğitim 180, kalibrasyon 30, politika doğrulama 30, test 60 hedefle. Sapmaları ve manifest hash'ini kaydet.

Ana tohum 42. Ek 17 ve 73 için aynı sabit öğrenme prosedürünü ayrı çalıştır. Tüm testleri açmadan önce ayarları, kod sürümünü, adayları, birincil hipotezi ve değerlendirme kurallarını kilitle. Ek bölmelerde başka bir bölmenin model veya tahminlerini kullanma. Örtüşen testleri birleştirme. Yeni yöntem seçimi yeni bağımsız değerlendirme gerektirir.

## 2. Aktarım

İlk aday L gri JPEG 64×64 Q30, H kayıpsız PNG 200×200. Pilot için L alternatifi 96×96 Q40. Orta 128×128 Q60 yalnız ek deney. Eğitim içi pilotta kodlayıcı sürümü, parametreleri ve yeniden boyutlandırmayı sabitle. Gerçek tampon uzunluklarını, kodlama süresini, H/L oranını, orijinal boyuta geri ölçeklenmiş PSNR ve SSIM'i kaydet.

Kamera H'yi önceden kodlar ve uzunluğunu 4 bayt işaretsiz tamsayıyla bildirir. Bu işlem süresini de ölç. L ve H boyutları lᵢ ve cᵢ olsun. Uygulama yükü hesabı aşağıdadır.

- Always Low = Σ lᵢ. Always High = Σ cᵢ.
- Tüm adaptif yöntemler = Σ(lᵢ + 4) + Σ xᵢ cᵢ. İstek sinyali ve ağ başlıkları kapsam dışıdır. Delta yoktur. Her şeyi tekrar istemek Always High'dan pahalıdır.
- Etiketten bağımsız sabit karıştırmayla 20 görüntülük partiler kur. İlişkili grupları ayırma, gerekirse boyutu değiştir. Her partide B = floor(r Σ cᵢ). r yüzdeleri 0, 5, 10, 20, 30, 40, 50, 75, 100. Artanı devretme.
- Örnek ağlar 1 ve 10 Mbit/s, gidiş dönüş 50 ve 10 ms. Seri aktarım tahmini 8 × toplam bayt / bit hızı + ikinci istek varsa bir gidiş dönüş. Parti toplama ve kuyruk beklemesi hariç. Gerçek gecikme ölçümü değildir.

## 3. Öğrenme

CPU'da HOG + LBP ve bunlara GLCM, gradyan ve kontrast eklenen iki tabloyu karşılaştır. L ve H için ayrı AutoGluon Tabular aramaları yap. Yalnız çalışan model ailelerini kullan. Aday başına eşit süre sınırını küçük eğitim pilotunda belirle. İç doğrulama log loss ile özellik seti, model ve ensemble seç. Sabit 200 ağaçlı Random Forest aynı özelliklerle kontrol olsun.

Eğitim içinde üç grup dengeli dış kat kullan. Her turda dönüşümleri, özellik seçimini ve AutoML aramasını yalnız diğer iki katta yap. İç doğrulamada da grupları koru. Tutulan kat için eşleşmiş L ve H tahminleri üret. Her kimliğin yalnız bir kat dışı kaydı olduğunu doğrula. Bu kayıtlardan g üret. Sonra L ve H süreçlerini tüm eğitimde yeniden çalıştır.

Karar tablosuna yalnız ham L olasılıkları, maksimum, ilk iki farkı, doğal log entropisi, tahmin sınıfı, L doku özetleri, l ve iletilen c girer. Kimlik, etiket, H tahmini ve H pikselleri yasak. AutoML regresyonu g üzerinde iç grup doğrulama MSE ile seç. Tahmini [−1,1] aralığına sınırla. Sıfır tahmininin MSE'sini de raporla. Nadir ±1 sayısını ve skor dilimlerinde gerçekleşen ortalamayı incele.

Kalibrasyon bölümünde sadece nihai sınıf olasılıkları için sıcaklık uydur. Ham olasılıkları ve kalibre sürümü ayrı değerlendir. Ana politikalarda ham skor kullanarak kat dışı girdilerle tutarlılığı koru. Kalibre entropi ek kontroldür. Yöntem doğrulamada bütçe ve hata analizi yap. Alternatif üç sınıflı hedef gerekirse yalnız geliştirmede dene ve değişikliği kilitlemeden önce belgele.

## 4. Karar kuralları

Aynı modeller ve parti sırasıyla iki sabit referansa ek olarak rastgele sıra (0–29 tohum ortalaması), düşük maksimum güven, yüksek entropi, entropi/bayt, tahmini kazanım, kazanım/bayt ve InspectWise çalıştır. Sıralamada sığmayanı atlayıp devam et. Eşitlikte sabit parti sırasını kullan. Kazanım yöntemlerinde sıfır ve negatifleri ele.

InspectWise için ikili knapsack çöz. Aynı çözücüde entropi toplamını da maksimize ederek skor etkisini ayır. Küçük partilerde tam sayımla kontrol et. Çözücü durumu, optimalite açığı ve süreyi sakla. Greedy optimum garantisi taşımaz. Oracle yalnız değerlendirmede g=+1 örneklerini artan maliyetle alır. Her düzeltme bir birim olduğundan bu işlem aynı bütçede en çok düzeltmeyi verir.

Her karar için ilk sınıf, güven, entropi, skor, maliyet, seçim gerekçesi, seçili küme sonrası kalan bütçe ve nihai sınıfı kaydet. Gerçek etiketi değerlendirmede birleştir. Her partide harcanan ek bayt ≤ B ve doğru sayısı farkı = düzeltme − bozma olmalı. Sıfır bütçede L tahminleri değişmemeli.

## 5. Analiz

[H1–H3](research_proposal.md) için ana tohumda eşleşmiş doğruluk farkını yüzde puanla ver. %95 yüzdelik güven aralığı için aynı partileri iki yöntemde birlikte 10.000 kez yerine koyarak örnekle ve her tekrarda toplam doğrulukları yeniden hesapla. Az parti nedeniyle aralıklar yaklaşık ve eğitilmiş modellere koşulludur. H1 için alt sınır pozitif olmadıkça üstünlük iddia etme. H2 ve H3 için Bonferroni ile ayrı %97,5 aralıklar kullan. Parti içi bağımlılık nedeniyle görüntü düzeyi McNemar ana test olmayacak. Tohumlar arası ortalama ve standart sapma betimseldir.

Accuracy, macro F1, macro precision/recall, sınıf recall/F1, karışıklık matrisi, log loss, çok sınıflı Brier ve 10 eşit aralıklı güven grafiği ver. Düzeltme, bozma, yeniden isteme oranı, ihlal sayısı, izin verilen ve kullanılan bayt, görüntü başına bayt, CPU çıkarım ve eğitim süresi, bellek ve model boyutunu kaydet. Leaderboard ve hiperparametreleri sakla.

Tasarruf = 100 × (1 − toplam / Always High baytı). Göreli doğruluk değişimi = 100 × fark / referans doğruluğu, payda sıfırsa tanımsız. Gerçek harcamaya göre Pareto eğrisi çiz. Always High macro F1 değerine ulaşan ölçülmüş en ucuz noktayı bildir. Ulaşılmazsa ekstrapolasyon yapma.

Ablasyonlarda skor, maliyet sıralaması, çözücü, doku, olasılık ailesi ve AutoML bileşenlerini tek tek değiştir. Bayt sıralaması kaldırıldığında da bütçeyi uygula. Ek deneylerde JPEG ve çözünürlüğü ayrı değiştir, kontrast ×0,8, parlaklık +15, Gaussian gürültü σ=10 ve bulanıklık σ=1 uygula. Piksel aralığı 0–255. Çekim bozunumlarını iki profile de önce uygula ve yeniden kodla. Sınıf kayması için her seferinde bir sınıfı yarıya indirip partileri yeniden kur. Bunlar sentetik duyarlılık analizleridir.

Dört günlük planda önce ana bölme ve sızıntı kontrolleri, sonra ek tohumlar ve ablasyonlar gelir. İkinci veri kümesi, çevrimiçi karar ve üçüncü kalite düzeyi isteğe bağlıdır.

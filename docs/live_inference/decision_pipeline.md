# Karar ve maliyet hesabı

1. Gönderici benzetimi gri görüntüden V2 codec ile üç JPEG üretir. L kısa kenar 64 px Q30, M kısa kenar 128 px Q60, H özgün boyut Q90. M ve H uzunlukları iki dört baytlık alanla bildirilir. Önizleme, sınıflandırma çağrısı gerektirmez.
2. Tüm L JPEG'leri çözüldükten sonra vector ve frame fonksiyonları eğitimdeki sırayla çalışır. run.json içindeki özellik sayısı kullanılır. AutoGluon predict_proba çıktısı sıcaklık ölçeklemesinden geçer. Kalibrasyon, logaritmik olasılıkları T ile bölüp softmax uygular.
3. Kolektor'da kalibre edilmiş kusur olasılığı seviyenin eşiğine eşit veya büyükse sınıf 1 seçilir. Yüklü ağırlıklarda L ve M %10, H %7,5. Örneğin L için %12 kusur olasılığı eşiği aşar. NEU altı olasılığın en büyüğünü seçer.
4. Gain modeli L olasılıkları, belirsizlik, özellikler ve gerçek JPEG uzunluklarıyla iki geçişi puanlar. Kolektor V2 pozitif düzeltme eksi bozma tahminini ek bayta bölerek sıralar. NEU V2 doğrudan regresyon kazancını çoktan seçmeli sırt çantası algoritması ile eniyiler. Olay olasılıklarının farkı NEU'nun karar skoru değildir.
5. Ek sınır = floor(toplam H baytı × yüzde / 100). Tek görüntüde de aynı formül kullanılır. H ancak %100 ile sığar. Bütçenin yeterli olması seçim garantisi vermez. Partide tüm L sonuçları birlikte değerlendirilir. Ürün sırası çevrim içi karar sırası değildir.
6. Satın alınan görüntüler sınıflandırılır. Sıralı politikalarda M satın alındıktan sonra M→H değerlendirilebilir. Ürün maliyeti L + 8 B + talep edilen tam dosyaların toplamıdır. Tasarruf = 1 − toplam yük / toplam H. Negatif değer ek yükü gösterir. Ağ süresi = toplam bayt × 0,008 / Mbps.
7. Karşılaştırma ana karardan sonra bağımsız çalışır. Seçili yöntem V2 veya entropy ise kendi satırı tekrar kullanılır. Doğrudan L, M ve H yalnız kendi dosyalarını sınıflandırır. NEU V1 IGBR, 64×64 Q30 JPEG, özgün PNG, 4 B metadata ve PNG toplamına bağlı kendi bütçesini kullanır. Tablodaki tasarruf paydası tüm satırlarda V2 Q90'dır. Aynı yüzde farklı mutlak bütçeler üretebilir.

HTTP ile yüklenen orijinaller ve tarayıcıya dönen önizlemeler endüstriyel aktarım hesabının dışındadır. Süreye animasyon eklenmez.

# V2-01 · Kanıt ve yorum

NEU 42 testinde 343/360 doğru L kararı tavanı +4,72 puana indiriyor. H yalnız 12 hatayı kurtarıyor, 8 doğruyu bozuyor. Birleşik tavan 355/360. Patches 2 düzeltmeye karşı 5 bozma. Kat dışı 35/1080 düzeltme, 9/1080 bozma, geliştirmede 3 ve 2 olay var. Çift modelin dev MSE avantajı üç sınıfa karşı sadece 0,000021. Testte düzeltme AP değeri 0,126, entropi/bayt için 0,286. İlk 36 seçimde net +1 ve +4. MSE tek başına iyi bir sıralama kanıtı sağlamıyor.

Sıcaklık ayarı düşük log loss değerini 0,194→0,154 iyileştirirken H için 0,107→0,141 kötüleştirdi. PNG boyutları CV 0,226 ama %20'de gain ile gain/bayt aynı doğruluğu verdi. Aynı testte farklı sıralı stres denemesinde 5/10/20/40 boyutlarında net 1/1/0/0. Bu tek sıra nedensellik göstermez. V1 bootstrap bütün bağlı karar partilerini birlikte örnekledi, eğitim değişkenliğini kapsamadı.

Tam öznitelikler L iç pilotunda %89,30→98,60, H'de %98,14→99,53. H testte %96,39 iken sabit RF %98,89. V1 AutoML iç doğrulama için %20 ayırdı, RF tüm eğitimde çalıştı. Veri hacmi, log loss seçimi ve küçük doğrulama kümesinde aşırı uyum olası açıklamalar. V1 grup denetimleri geçti. Benzerlik eşikleri bilinmeyen üretim lotlarını garanti etmez. Ana pilot seçimi tüm katlarda sabit kullanıldı, bu yüzden kat dışı skorlar tamamen iç içe seçim tahmini değildir.

# V2-10/19 · Sonuçlar

Resmî KSDD2 testi 1004 örnek, 110 pozitif. Seed 42, %20 JPEG90 ek sınırı. Birincil karşılaştırma yalnız geliştirmede seçilen stop50. [Veri](ks_metrics.csv) · [Pareto](ks_pareto.csv) · [Grafik](ks_performance.png).

|Yöntem|Doğruluk %|Macro F1|Dengeli %|Pozitif recall %|B / görüntü|
|---|---:|---:|---:|---:|---:|
|L|91,83|0,8074|83,46|72,73|710|
|M|90,84|0,8032|86,48|80,91|4479|
|H JPEG|85,66|0,7337|83,58|80,91|37458|
|PNG|80,48|0,6881|83,86|88,18|90811|
|stop50|92,83|0,8177|82,02|68,18|3115|
|Entropi/B|91,14|0,8027|85,06|77,27|7930|
|V2|93,43|0,8329|83,55|70,91|1514|

V2 1519744 B, izin verilen 7521454 ek baytın 798481'i. JPEG90'a göre %95,96, PNG'ye göre %98,33, kaynak dosyaya göre %99,41 tasarruf. stop50'ye göre %51,41 daha az veri. %20 dışındaki ölçümler keşifseldir. %5'te V2 aynı dengeli doğruluğu 1258 B/görüntü ile verdi. %0'da %83,46. %5–100 aralığında V2 %83,55'te kaldı. %90 dengeli hedefe V2 ulaşmadı.

Kusur kaçırmanın bedeli önemli. 860 TN, 34 FP, 32 FN, 78 TP. stop50 için 857/37/35/75. M için 21 FN ve 71 FP. Varsayımsal FN cezası 5 olursa V2 kaybı 194/1004 ve M 176/1004. Bu çarpanlar fabrika verisi değildir. Düşük bütçe dışındaki kullanımlarda M güçlü bir alternatiftir.

[NEU](neu_metrics.csv) keşifsel. Aynı 907796 B ek sınır ve aynı parti sırasıyla [V1 tekrar](v1_matched.csv) %95,83 doğruluk ve 0,95847 Macro F1, 986949 B. V2 %98,33 ve 0,98333, 495467 B. +2,50 puan, yaklaşık %2,61 göreli artış ve %49,80 daha az toplam veri. V1'in asıl bütçesi PNG tabanlıdır. Farklı sınırla tekrarı orijinal %78,95 tasarruf sonucunu değiştirmez. Uçtan uca fark sınıflandırıcı ve politika etkilerini içerir. Aynı V2 sınıflandırıcılarıyla entropi/B %98,89 ve 2999 B/görüntü. %10'da V2 %98,33 ve 1156 B/görüntü elde etti. %5'te %97,78. 17/73 sıralamalarında %20 V2 skoru her iki görevde de aynı kaldı.

V2 KSDD2'de 18 düzeltme, 2 bozma. Kabul L/M/H 872/125/7. NEU 9 düzeltme, 1 bozma ve 330/5/25. [KSDD2 geçişleri](ks_transitions.csv) ve [NEU geçişleri](neu_transitions.csv) satırları 0/1/2 sırasıyla L/M/H, sütunlar gerçekleşen doğruluk farkıdır. Hata kayıtlarında id yalnız ilgili test dizisinin sıfır tabanlı sırasıdır. Sayısal çıktıların rep ortalaması alınmıştır. Random 10 sıralama içerir. 1128 ham değerlendirme satırında bütçe ihlali görülmedi. Doğrudan profiller adaptif sınırla kısıtlanmaz.

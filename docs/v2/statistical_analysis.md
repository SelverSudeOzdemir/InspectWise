# V2-12 · İstatistiksel değerlendirme

KSDD2 tek birincil farkı, V2 eksi stop50 dengeli doğruluğu. Seed 42, %20, 51 mikro parti. Her tekrarda partiler bütün olarak çekilip sınıf paydaları tekrar hesaplandı. 10000 eşleşmiş bootstrap sonucu +1,531 puan [%95 +0,226 ile +3,170]. 11 örnekte yalnız V2, 5'inde yalnız stop50 doğru. Aynı partideki bütün farkları birlikte işaret değiştiren 10000 permütasyon için iki yönlü p=0,04870. Sıfır olmayan 15 parti katkısının 32768 işaret düzeni tam sayımla p=0,04846. Tamsayı ağırlıklar kusurlu için 894, kusursuz için 110. Karşılaştırılan iki yöntemin parti bazında değiştirilebilirliği varsayılır. Nokta tahmini önceden tanımlanan 1 puanı geçse de alt sınır 1 puanın altında.

Birincil hipotez dar tanımıyla desteklendi. [13 kontrolü birlikte ele alan ikincil Holm analizi](ks_sensitivity.csv) aynı karşılaştırma için p=0,533. Aile düzeyinde üstünlük yok. Sıralama tohumları 17/73 yeniden eğitim değildir. Aynı test kimlikleri tekrar sayılmadı. Eğitim belirsizliği ve bilinmeyen üretim lotları kapsanmadı. NEU 18 parti, +0,556 puan [%95 0 ile 1,389], tam p=0,5. Bu görevde bağımsız doğrulama iddiası yok.

Tekrar için scripts/run scripts/v2_stats.py ks ve scripts/run scripts/v2_inference.py. Birincil ve ikincil sonuçlar [özet](ks_stats.json) ve [diğer görev](neu_stats.json) içinde.

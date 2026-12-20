# V2-08 · Kontrollü tarama

42, CPU 2. [Pilot](pilot.csv) Extra Trees, bootstrap örneklemeli sürüm, dengeli sürüm ve üç grup katıyla RF+ET lojistik stacking. KSDD2 H dengeli doğrulukları sırasıyla %75,00, %76,47, %73,53 ve %77,94. Bu küçük pilot sonucu tam stacking eğitimi için yeterli görülmedi. AutoGluon son araması RF 140 dengeli/dengesiz, GBM 90 veya 130 tur (ikinci aday 12 yaprak), XT 140, CAT ve XGB 100. Geniş preset taraması veya derin embedding yapılmadı.

Geliştirmede 20'li parti ve beş bütçe. 5,10,20,40 boyutlarında %20'de dört temsilî yöntem de sınandı. [Parti süreleri](ks_batch_ms.csv) tüm geliştirme değerlendirmesi için ms. Çok seviyeli entropi MCKP 20'de 16,01 ms, 40'ta 60,30 ms. 20 ortak karşılaştırma için korundu. Geliştirme koşulları veri kümesi başına 132 satır. [KSDD2](ks_dev.csv), [NEU](neu_dev.csv).

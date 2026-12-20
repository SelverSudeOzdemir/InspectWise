# Model kartları

Yerel sürüm V2, Apple M2 ARM64, Python 3.12.1, AutoGluon Tabular 1.6.4, iki CPU, sıfır GPU. Güvenilen yerel dosyalarla çalıştırın. Üretim hattı güvenlik kararı için onaylı değildir.

|Görev ve bölmeler|L/M/H seçili özellik|İç seçim ve tam eğitim zamanı (s)|Yaklaşık MB|Test %20|
|---|---|---|---|---|
|NEU 1080/180/180/360|156/156/202|13,45 / 12,00 / 14,74|13,93 / 10,27 / 9,69|%98,33 accuracy|
|KSDD2 1631/350/350/1004|156/202/156|5,42 / 6,00 / 5,11|8,07 / 6,79 / 6,96|%83,55 dengeli doğruluk|

Her üç seviyede WeightedEnsemble_L2_FULL. Sınıflandırıcı arama uzayı ve ağırlıklar [NEU](neu_models.json), [KSDD2](ks_models.json). Kazanım başlıkları Extra Trees. NEU reg, KSDD2 iki olasılık farkı. KSDD2 sıcaklıkları L/M/H 0,959/0,995/1,042, pozitif eşikler 0,10/0,10/0,075. NEU argmax. Oranlar nüfus olasılığı garantisi sağlamaz. Alan dışı yüklemelerde gerçek etiket üretilmez.

Dosya bazlı SHA-256 [kilit](lock.json) içindedir. Göreli yol ve içerik özetlerinin sıralı birleşiminden oluşturulan model klasörü özetleri [NEU](neu_checksums.csv) ve [KSDD2](ks_checksums.csv) dosyalarında. Seçim düzeni [algoritma](algorithm_design.md), kısıtlar [sınırlar](limitations.md).

20'li geliştirme partilerinde ilk yüklemeden sonraki üç çağrı [ölçümü](latency.csv) dosya okuma, kodlama, öznitelik, karar, seçilen tahmin ve önizleme oluşturmayı kapsar. HTTP/DOM dahil değildir. infer_ms dosya okuma ve sonuç paketleme hariç toplu işlem süresidir.

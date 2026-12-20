# Doğrulama kaydı

Başlangıç noktası `feature/live-image-inference` dalındaki `e5bd4eb`. ARM64 yerel CPU, scripts/run ile iki iş parçacığı sınırları. Yeni eğitim çalıştırılmadı. Aşağıdaki tekil duvar saati ölçümleri tekrarlı performans tahmini değildir.

## Gerçek çağrılar

Test, yüklenen PNG'leri kayıpsız biçimde geliştirme örneklerinden üretti. İki veri kümesinde de 42 tohumlu sıranın 21–40. örnekleri kullanıldı. Referans mevcut batch çağrısıdır. Test her AutoGluon nesnesinin predict_proba çağrısını sayıp aynı nesnenin gerçek işlevine iletir. Çerçeve genişliği, seçilen seviyeler, kalibre olasılıklar, eşik, karar, JPEG uzunlukları ve bütçe denetlenir.

| %20 bütçede 20 ürün | L/M/H satırları | Toplam B | Ek B / sınır B | Backend ms | L/M/H predict_proba ms |
|---|---|---:|---:|---:|---|
| KolektorSDD2 | 20/3/1 | 64.435 | 49.839 / 150.053 | 335,181 | 21,026 / 5,472 / 4,386 |
| NEU | 20/1/1 | 22.808 | 11.109 / 46.935 | 234,692 | 24,535 / 6,743 / 5,954 |

Tek renkli 100×100 JPEG ile %0 ve %5 sınırlarında her iki kümede yalnız L çağrıldı. %100 ile iki kümede de L→H seçildi ve 458 B sınır tam kullanıldı. Tekrarlanan istekte rota ve nihai sınıf korundu. Karşılaştırma seçeneğiyle ek çalışmalar ana karardan sonra yürüdü.

## Chrome

Tarayıcıda oluşturulan 320×200 sentetik yüzeyin tek yüklemesinde Kolektor L→M seçti. Backend 549,453 ms, L 78,714 ms, M 6,922 ms, H çağrılmadı. Aynı sentetik dosyanın iki kopyasıyla NEU %100 sınırında iki H seçti. Backend 374,779 ms, L 47,401 ms, H 9,171 ms, M çağrılmadı. Toplam 23.140 B, Q90 referansı 21.886 B. Bu örnekte tasarruf negatiftir. Bunlar yeni çıkarımlardır, bilimsel test kayıtlarıyla birleştirilmez.

elapsed V2 model paketine erişim, JPEG üretimi, özellikler, sınıflandırma, kalibrasyon ve karar süresini kapsar. HTTP, giriş dosyası doğrulaması, önizleme yanıtı, ilave politikalar ve animasyon hariçtir. predictor_ms L/M/H çağrılarının bu toplam içindeki süreleridir. Model yükleme veya önbellek etkileri olabilir.

## Tekrarlama

```sh
scripts/run -m pytest -qs
scripts/run scripts/v2_verify.py
npm --prefix frontend test
npm --prefix frontend run build
```

[Sunucuları başlatın](demo_guide.md). Chrome kurulu olmalıdır.

```sh
cd frontend
node live.mjs
node research.mjs
```

V1 betiği 5173 bekler. Aynı backend'e işaret eden Vite'ı 5173 ile açıp frontend dizininden node browser.mjs çalıştırın. Bu doğrulamada port çakışmasını önlemek için 8037 ve 5197 kullanıldı. Tarayıcı betiklerinin geçici kopyalarında adresler buna göre ayarlandı.

- 46 Python ve 10 Vitest testi geçti. TypeScript ve Vite üretim derlemesi başarılı.
- Live Chrome senaryosu yükleme, bozuk dosya, kaldırma, tekli ve çoklu tahmin, karşılaştırma, tam ekran, kullanıcı etiketi, JSON, sıfırlama ve akademik ekrana dönüşü geçti. 1440, 1280, 1024 ve 768 px genişliklerde sayfa taşması görülmedi.
- Mevcut V1 ve V2 tarayıcı senaryoları geçti. V2 doğrulayıcı iki kümede toplam 24 tahminleyici ve 1.128 kaydı doğruladı.
- Başlangıç SHA-256 listesi models, docs/results, docs/v2, configs, data, experiments ve v2 altındaki pyc ve log dışındaki dosyaları kapsar. 3.431 dosyanın tamamı eşleşti. Bunların 370'i CSV veya JSON. Yerel kontrol komutu `shasum -a 256 -c .cache/live/start`. Liste ve günlükler portföye eklenmez.

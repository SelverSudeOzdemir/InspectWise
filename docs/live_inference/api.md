# Yükleme API'si

`POST /api/v2/inference/upload` için multipart/form-data kullanın. Her görüntüyü aynı `files` anahtarıyla ekleyin. Sıra korunur. Dosya adları uygulama tarafından saklanmaz. Örnekteki yolları kendi yerel görüntülerinizle değiştirin.

```sh
curl --fail-with-body 'http://127.0.0.1:8012/api/v2/inference/upload?ds=neu&method=V2&budget=20&speed=5&compare=true' \
  -F 'files=@yuzey.png;type=image/png' \
  -F 'files=@parca.jpg;type=image/jpeg'
```

| Sorgu | Değer |
|---|---|
| ds | ks veya neu, zorunlu |
| method | V2 varsayılan. Alternatifleri GET /api/v2/info?ds=ks yanıtındaki methods verir. Oracle kabul edilmez. |
| budget | 0, 5, 10, 20, 30, 40, 50, 75 veya 100. Varsayılan 20 |
| speed | 0.5, 1, 5, 10 veya 20 Mbps. Varsayılan 5 |
| compare | Varsayılan false. true ile ana karardan sonra karşılaştırma çalışır. |

Yanıtın scope alanı demo değerini taşır. rows dizisinde id birden başlar. y her zaman null olur. quality dizisi L, M, H sırasındadır. img gerçek JPEG önizlemesidir. Çalıştırılmamış seviyede pred, p ve entropy null kalır. final sınıf indeksidir. Sınıf sırası aynı modelin info yanıtındaki labels dizisidir. fix_prob, risk, gain, regression ve utility dizileri ilk L→M ve L→H seçeneklerini izler.

bytes ve extra ürün başınadır. limit, used, elapsed ve network parti değerleri her satırda tekrarlanır, toplanmamalıdır. Zamanlar milisaniyedir. runs ayrı karşılaştırmaları içerir. Ekrandan indirilen JSON görüntü verisini çıkarır, sınıf sözlüğünü ve isteğe bağlı kullanıcı etiketlerini ekler.

1–20 tek kare PNG/JPEG, dosya başına 4.000.000 bayt, 4.000.000 piksel, en kısa kenar 32 px, azami oran 8:1. Multipart toplamı en fazla 81.000.000 bayt. Content-Length gerekir. Form hataları 400, uzunluk eksikliği 411, aşım 413, geçersiz seçim veya içerik 422, meşgul servis 429, yüklenemeyen model 503 döndürür.

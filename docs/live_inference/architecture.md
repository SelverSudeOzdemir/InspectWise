# Yerel çıkarım mimarisi

React uygulamasında /v2 altında **Gerçek görüntü analizi** sekmesini açın. Üç kullanımın veri kaynakları ayrıdır.

| Ekran | Girdi | Çıktı |
|---|---|---|
| Akademik bulgular | Dondurulmuş deneyler | Kayıtlı test ölçümleri |
| Canlı üretim hattı | Geliştirme havuzundan 20 örnek | Toplu hesaplanan kararların sıralı gösterimi |
| Gerçek görüntü analizi | Kullanıcının seçtiği 1–20 dosya | Her istekte yeni CPU tahminleri ve isteğe bağlı demo JSON |

`frontend/src/Live.tsx` önizleme için tarayıcının nesne URL'lerini kullanır. Sekmeden ayrılınca yerel dosya seçimi ve sonuç durumu kaldırılır. Sonuçları önce indirin. Etiketler yalnız tarayıcıdaki rapora eklenir.

`backend/live.py` dosyaları doğrular, griye dönüştürür ve ortak V2 çıkarımını çağırır. FastAPI form bağlamı kapanınca geçici dosyalar kapanır. Sunucu dosya adını yol olarak kullanmaz. Günlükte yöntem, küme, sınıflandırılan satır sayıları ve süre vardır. Yükleme karşılığı önbelleğe alınmaz. Yerel model ve yapılandırma dosyaları güvenilir kaynaktan gelmelidir.

`backend/research.py` içindeki canlı dal, mevcut codec, özellik sırası, sınıflandırıcılar, kalibrasyon ve politika uygulamasını paylaşır. Eğitim ve kayıtlı deney üretimi çağrılmaz. `bundle(ds)` süreç başına modelleri önbellekte tutar. V2 kilidi ortak, yükleme kapasitesi süreç başına bir istektir. V1 karşılaştırması ayrıca V1 kilidini alır. Uygulamayı tek worker ile yerelde çalıştırın.

[API](api.md) · [Karar hesabı](decision_pipeline.md) · [Doğrulama](verification.md) · [Sınırlar](limitations.md) · [Sunum](demo_guide.md)

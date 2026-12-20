# İki dakikalık canlı çıkarım sunumu

Mevcut yerel kurulumda proje kökünden iki terminal açın. Python ortamı, npm paketleri ve yerel varlıklar için [kurulum rehberini](../v2/installation.md) kullanın. Yeni eğitim gerekmiyor.

```sh
cd ~/InspectWise
scripts/run -m uvicorn backend.main:app --host 127.0.0.1 --port 8012
```

```sh
cd ~/InspectWise
INSPECTWISE_API=http://127.0.0.1:8012 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5182 --strictPort
```

[V2](http://127.0.0.1:5182/v2) · [V1](http://127.0.0.1:5182/) · [API](http://127.0.0.1:8012/docs). Her terminalde Ctrl+C ile kapatın. Sunumdan önce kendi kullanım hakkınız olan bir yüzey görüntüsü hazırlayın. Karşılaştırma süresi ve tahminler görüntüye göre değişir.

| Süre | Gösterim |
|---|---|
| 00–15 sn | Gerçek görüntü analizi sekmesinde fotoğrafı bırakın. Orijinal boyut ve dosya büyüklüğünü gösterin. |
| 15–30 sn | KolektorSDD2 ve NEU görevlerini açıklayın. KolektorSDD2, V2 ve %20 seçin. Politikaları karşılaştır seçeneğini açıp analizi başlatın. |
| 30–45 sn | Hesaplama sunucuda tamamlandıktan sonra oynatımın başladığını belirtin. İlk tahmini ve kalibre edilmiş kusur eşiğini okuyun. |
| 45–60 sn | Karar monitöründe düzeltme, bozma ve ek maliyeti gösterin. Tek görüntüde H ancak %100 ile sığar. Ek dosya istenmemesi geçerli bir sonuçtur. |
| 60–78 sn | Üç kaliteyi karşılaştırın, birine tıklayıp büyütün. Yalnız önizleme yazan görüntü ana kararda sınıflandırılmadı. |
| 78–98 sn | Karşılaştırma tablosunda bayt ve tahmin farklarını okuyun. Etiket yoksa doğruluk yorumu yapmayın. |
| 98–110 sn | Demo JSON dosyasını indirin. Birden fazla dosyada ortak bütçenin nasıl paylaşıldığını açıklayın. |
| 110–120 sn | Tam ekrandan çıkıp Akademik bulgular sekmesine geçin. Üstteki veri kümesini doğrulayın. Buradaki test sonuçlarının yeni yüklemelerden bağımsız olduğunu gösterin. |

NEU V1 karşılaştırmasını göstermek için model kartından NEU seçip aynı akışı tekrarlayın. Sekmeden ayrılmadan önce sonuçları indirin.

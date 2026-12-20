# V2-14/15 · Demo

[Başlatma](installation.md). Kök V1. V2 sayfasında sağ üstten KSDD2 veya NEU seçilir. Bunlar ayrı deneylerdir. Genel bakışta %20 bütçe seçin. KSDD2'de 872 L, 125 M, 7 H kararını ve kaçırılan 32 kusuru tartışın.

1. Canlı hatta Başlat ile geliştirmeden 20 görüntü alın. NDJSON yanıtı toplu hesaplanan kararları taşır. Animasyonu duraklatın ve kazanç, risk, ek bayt ve karar kalitesini inceleyin. Ağ profili yalnız serileştirme tahminini etkiler.
2. NEU seçildiğinde aynı kimliklerle aynı ek bayt sınırında V1 kıyası görünür. V1 hesapları ayrı ek maliyettir. V1 modeli KSDD2 sınıflarını tanımaz.
3. Laboratuvarda veri örneği seçin veya PNG/JPEG yükleyin. Tek örnekte H için %100 gerekir. Haricî dosya en fazla 4 MB, 4 MP, en az 32 piksel, en-boy oranı en çok 8. İlk görüntü griye çevrilir. Laboratuvar tüm kaliteleri ayrıca hesaplar. Güven, gerçek doğruluk değildir.
4. Algoritma karşılaştırmasında sıra tohumu ve koşul seçin. Bozulma deneyleri yalnız %20'de kayıtlı. Doğrudan M, kontrol ve adayın kaçırma oranını kıyaslayın. RF ve noCalibration ayrı koşullardır.
5. AutoML laboratuvarında doğrulama kayıpları ve ensemble ağırlıklarını açın. Akademik bulgulardan grafikleri ve CSV'leri indirin. Yöntem sayfasında Diff-01 bağlantısı vardır.

## İki dakikalık ekran kaydı

| Süre | Ekran ve anlatım |
|---|---|
| 00–12 sn | Genel bakışta KolektorSDD2 ve %20 ek bütçeyi gösterin. JPEG Q90 tasarrufu ile kusur yakalama oranını ayrı okuyun. Bunlar kilitli test sonuçlarıdır. |
| 12–22 sn | Hattı incele → Tam ekran → 20’li demo. Hesaplama uzarsa kayıtta bekleme kısmını kısaltın. V2, %20, 5 Mbps ve 1× seçilir. Oynatmayı 2× yapın. |
| 22–41 sn | İlk ürünün kamera, ilk JPEG, AutoML ve çıkış aşamalarını izleyin. Düşük kalite kabulünde ek dosya gitmez. Sayaçlar çıkıştan sonra artar. |
| 41–61 sn | Dokuzuncu üründe (#1875) orta kaliteyi inceleyin. Karar görünürken duraklatın. Düzeltme, bozma ve bayt maliyetini okuyun. Devam edin. |
| 61–80 sn | On üçüncü üründe (#1430) yüksek kaliteyi gösterin. Ürünün görüntüsüne basıp büyütün. Kapatıp devam edin. Oynatma hızı model süresini değiştirmez. |
| 80–100 sn | Çıkış kaydında hataları da gösterin. Tahmin ve gerçek etiketi ayırın. Simüle edilen ağ süresini ve kalan bütçeyi okuyun. |
| 100–120 sn | Sunumdan çıkın. AutoML laboratuvarında ağırlıkları, akademik bulgularda stop50 farkını ve Holm sınırlamasını gösterin. |

Zamanlar yaklaşık olup duraklatma anını ürün numarasına göre ayarlayın. Demo, sunucunun tohum 42 ile karıştırdığı geliştirme havuzunun 21–40. sırasını aynen kullanır. Üç karar yolunu göstermek için bu parti seçildi. Etikete veya başarıya göre ürün atlanmaz. NEU seçilirse altıncı ürün yüksek, on ikinci ürün orta kalite ister. Demo performans değerlendirmesi değildir. Sıfırla ilk partiye döner. Yeni parti sıradaki 20 görüntüyü alır.

Yerel görüntüler `docs/assets/local/redesign/after/` altındadır. Veri içeren çekimleri yayımlamayın. İki sunucuyu kendi terminallerinde Ctrl+C ile durdurabilirsiniz.

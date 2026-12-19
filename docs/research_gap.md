# Araştırma boşluğu

[Matris](literature_review.md) anahtarları aşağıdaki karşılaştırmaların kaynaklarını gösterir.

## En yakın öncül

[Cascade, özellikle Diff-01](https://arxiv.org/pdf/2307.02764) ikinci modelin birinciye göre koşullu doğruluk avantajını öğrenme fikrini zaten ele alıyor. İşaretli hedefi yeni bir algoritma olarak sunmak savunulamaz. Diff-Prob ise doğru sınıfa verilen olasılık farkından yararlanır. İki model de yanlışken bu fark pozitif olabilir. Bu nedenle doğruluk hedefi ile olasılık hedefi farklı sıralamalar üretebilir.

Örneğin iki görüntünün ilk hata olasılığı aynı olsa bile birinde ayrıntı kaybı, diğerinde iki modelin ortak sınıf karışıklığı baskın olabilir. İlkine daha fazla kaynak ayırmak mantıklıdır. Ancak karar anındaki verinin bu ayrımı taşıyıp taşımadığı ölçülmelidir.

## Hangi bileşenler biliniyor?

- Dense ve RA, toplu işlem bütçesini zor girdilere yönlendiriyor. RA özellikle düşük çözünürlükten ayrıntıya geçiyor. InspectWise'ta ikinci aşama ayrı bir dosya ister. İşlem sayısı sabit kalsa bile dosya boyutu dokuya göre değişebilir.
- PNC ve Limit, kenar ile sunucu arasında önemli içeriği önce gönderiyor. Onlarda önceki aktarım kullanılabilir. Burada ikinci istekte PNG'nin tamamı ödenir. Bu yüzden aynı tasarruf oranlarını beklemek veya yayınlar arası doğrudan sıralama yapmak geçersizdir.
- Cost ve EDDI, ölçüm satın almanın değerini değerlendiriyor. Burada tek bir ek ölçüm seçeneği ve görüntüler arasında paylaşılan bütçe var. Select örnek reddine izin verirken burada her örnek için karar zorunlu.
- Song ve Metal, çelik dokusu ve metal incelemede AutoML için dayanak sağlıyor. AG model seçimi, Cal güven analizi için yöntem kaynağı. Bu bileşenlerin tek başına kullanılması özgünlük sağlamaz.

## Dar katkı iddiası

İncelenen kayıtlarda NEU üzerinde kat dışı AutoML tahminleri, tam yeniden iletim, değişken gerçek bayt bedeli ve ortak mikro parti sınırını aynı deneyde birleştiren birebir uygulama doğrulanmadı. Kapsam dışında eşdeğer çalışma bulunabilir.

Asıl soru, Diff-01 benzeri bir skorun maliyetler değiştiğinde güçlü belirsizlik politikalarına kıyasla yararlı kalıp kalmadığıdır. Aynı çözücüye farklı skorlar, aynı skora farklı çözücüler verilecek. PNG boyutları birbirine yakınsa maliyet ağırlığının etkisi küçük kalabilir. Boyut değişim katsayısı ve seçilen kümelerin örtüşmesi bu yorumu sınayacak.

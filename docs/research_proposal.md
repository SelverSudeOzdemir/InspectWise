# InspectWise

**Endüstriyel Yüzey Kusurlarının Sınıflandırılmasında AutoML Tabanlı, Belirsizlik ve Veri Aktarım Maliyeti Odaklı Adaptif Yeniden İnceleme Yöntemi**

*InspectWise: An AutoML-Based Adaptive Reinspection Framework for Bandwidth-Constrained Industrial Surface Defect Classification*

## Problem ve amaç

Kamerada saklanan asıl görüntüye erişim pahalıdır. Sunucu önce küçük bir kopya alır. Amaç sınırlı ek aktarımı, altı kusur tipinde beklenen doğru karar sayısını artıracak biçimde dağıtmaktır. Yeniden inceleme aynı çekimin tam sürümüne erişimdir. Yeni çekim veya insan incelemesi yoktur.

## Yöntem önerisi

IGBR çalışma adı korunabilir. Makalede “beklenen net doğruluk kazanımı” terimi kullanılacak. L ve H düşük ve yüksek kalite tahminleri, Y gerçek sınıf, Z ilk karar bilgisi olsun.

- g = 1[H=Y] − 1[L=Y]. Düzeltme +1, bozma −1, diğer durumlar 0.
- E[g|Z] = P(düzeltme|Z) − P(bozma|Z). Bu eşitlik için modellerin bağımsız olması gerekmez.
- Her partide xᵢ ∈ {0,1} için Σ ĝᵢ xᵢ en büyük yapılır. Σ cᵢ xᵢ ≤ B. Seçilenlerde H, diğerlerinde L kullanılır.

Hedef beklenen doğru sayısıdır. Macro F1 doğrudan optimize edilmez. Gerçek kazanım tahmin hataları nedeniyle negatif olabilir. [Öncüller ve katkı sınırı](research_gap.md).

## Sorular ve önceden önerilen hipotezler

1. Aynı ek bütçede öğrenilmiş net değer belirsizliği geçiyor mu? **H1, birincil**. %20 bütçede InspectWise doğruluğu entropi/bayt sıralamasından yüksektir. H0 farkın sıfır veya negatif olmasıdır. %20, sıkı fakat sıfırdan uzak bir çalışma noktası olarak deney öncesinde önerildi.
2. Avantaj skordan mı geliyor? **H2**. %20'de aynı knapsack çözücüsünde kazanım skoru entropiden daha yüksek doğruluk verir.
3. Boyutu hesaba katmak yararlı mı? **H3**. %20'de kazanım/bayt sıralaması yalnız kazanımla sıralamayı doğrulukta geçer.
4. Hangi kusurlar düzeliyor veya bozuluyor? Sınıf başına geçiş sayıları ve recall farkları keşifsel raporlanacak. Always High düzeyine erişmek için gereken toplam bayt da incelenecek.

## Önerilen çıktı ve sınırlar

Katkı, eşleşmiş kat dışı hedefler ve denetlenebilir aktarım hesabıyla karar politikalarını karşılaştıran tekrarlanabilir bir deneydir. [Protokol](experimental_protocol.md) olumsuz sonuçları da kapsar. Küçük veri, nadir bozma olayları, bilinmeyen üretim lotları ve sentetik ağ dış geçerliliği sınırlar. Kusursuz sınıf yoktur. Fabrika güvenliği, kusur varlığı veya gerçek zamanlı çalışma hakkında sonuç çıkarılamaz. Başarı ölçülmedi.

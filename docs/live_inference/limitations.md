# Kullanım sınırları

- NEU'da kusursuz sınıfı yoktur. KolektorSDD2 belirli endüstriyel yüzeyleri temsil eder. İki model de eğitim alanı dışındaki fotoğraflar için doğrulanmadı. Otomatik OOD tespiti yoktur.
- Olasılık, tahminin doğru olduğunu garanti etmez. Kullanıcı etiketleri doğrulanmaz. Karşılaştırmadaki doğruluk yalnız etiket girilen örnekleri kapsar. Bu sayılar resmî değerlendirmeye eklenmez.
- Girdi griye dönüştürülür. Yön bilgisi içeren fotoğraflarda tarayıcı önizlemesiyle ham piksel yönü farklı olabilir.
- CPU zamanı donanım, önbellek ve parti içeriğine göre değişir. İlk yükleme masrafı ve karşılaştırma sırası süreleri etkiler. Ölçümler kontrollü hız kıyaslaması değildir.
- Yüklemeler fiziksel kamera akışı oluşturmaz. Tüm sonuçlar dönünce hat aynı kararları oynatır. Ağ hesabı yalnız serileştirme süresini kapsar.
- Yerel tek kullanıcı kullanımını hedefler. Büyük partilerde önizlemeler ve JSON yanıtı bellek tüketir. Uygulamayı internete doğrudan açmayın. Harici URL indirme veya eğitim yoktur.
- Yerel kurulum mevcut model paketleri, manifestler ve V2 seçim kayıtlarını gerektirir. NEU V1 karşılaştırmasında V1 varlıkları da gereklidir. GitHub kopyası özel ağırlık ve veri kümelerini içermez.

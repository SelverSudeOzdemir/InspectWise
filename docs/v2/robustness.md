# V2-10 · Sentetik dayanıklılık

42 ve %20. [KSDD2](ks_stress.png), [NEU](neu_stress.png). Her bozulma aynı örneklere tek başına uygulandı. noise σ10, motion yatay 9 piksel, blur 7×7 σ1, contrast 128 etrafında ×0,7, bright/dark ±20. q yalnız L Q15, alt L kısa kenar 96 Q40. shift sınıf 0'ın sıralı her ikinci görüntüsünü çıkarır. PNG ve kaynak maliyet referansları orijinaldir. 0,5 / 1 / 5 / 10 / 20 Mbit/s ve eşit veri paylı değişken kapasite simülasyonu yalnız serileştirme süresini içerir. [KSDD2 ağ](ks_network.csv), [NEU ağ](neu_network.csv).

NEU doğruluğu temiz %98,33, hareket bulanıklığı %79,17 ve kontrast %77,78. KSDD2 temiz dengeli %83,55, parlaklık artışında %81,86, Gaussian gürültüde %83,61. KSDD2 parlaklık artışında düz accuracy %75,50'ye düştü. Karşılaştırmalar eşleşmiş betimseldir. Bozunumlar ayrı bağımsız gözlemler değildir.

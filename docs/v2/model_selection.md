# V2-09 · Seçim izi

Önce doğrulama bölümü, seed 42. %5, 10, 20, 30, 40 bütçelerinin eşit ağırlıklı ortalaması. KSDD2 dengeli doğruluk, NEU accuracy. Eşitlikte Macro F1 ve düşük bayt. Süre ve risk ayrıca raporlanır. Geliştirme aşamasında ilk aday listesinde greedy tanı amaçlıydı. Daha iyi bayt verimi görülünce greedy adaylara, erken durma eşikleri ve yalnız M belirsizlik kontrollerine testten önce eklendi.

KSDD2 üç sınıf ve greedy %88,39 dengeli doğruluk, 0,8981 Macro F1. Greedy 1654 B, üç sınıf 2350 B/örnek. stop50 %87,91 ile seçilen kontrol. NEU'da birden fazla politika geliştirmede tavana ulaştı. Maliyet kuralıyla reg ve stop25 seçildi. Test sonrasında seçim yapılmadı. Kararlar [ks](ks_choice.json) ve [neu](neu_choice.json) dosyalarında kilitlendi. Uygulama giriş ekranı V1 olarak kalır.

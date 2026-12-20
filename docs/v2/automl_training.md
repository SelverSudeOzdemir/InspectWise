# AutoML · CPU

scripts/run -m v2.train. 42 ile dışta üç kat, içte beş katın ilki model doğrulama. Katlar kaynak gruplarını korur. Her kaliteye özgü özellik boyutu eğitim içi dengeli doğruluk ve log loss ile seçilir. AutoGluon Tabular 1.6.4 log loss ile RF, Extra Trees, LightGBM, CatBoost, XGBoost ve ağırlıklı ensemble değerlendirir. İki CPU, sıralı eğitim. CUDA sorgusundaki torch uyarısı V1'deki gibi sürüyor.

Dış modellerin kendi iç doğrulaması var. Son modeller refit_full ile kullanılabilir eğitimin tümüne döner. RF kontrolü aynı eğitim görüntüleri ve özellikler üzerinde 200 ağaçla öğrenilir. RF karşılaştırmasında V2 karar katmanı, eşikler ve kalibrasyon korunur. RF'ye özel yeniden ayarlama yapılmadığı için bu sabit boru hattında ikamedir.

İki veri kümesinde 18 kat modeli ve 6 nihai AutoGluon çağrısı. NEU 128,68 s ve KSDD2 47,89 s toplam kayıtlı fit bloğu, pilotları içerir. Yeniden eğitim CPU kaynaklarına ve kütüphane rastgeleliğine göre değişebilir. Tüm eğitim süreleri aynı anda harcanan duvar saati değildir. [NEU](neu_models.json) ve [KSDD2](ks_models.json) dosyalarında arama uzayı, leaderboard, ağırlıklar, seçimler ve süreler mevcut.

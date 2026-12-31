# Değişiklik ve Hata Notları

## Orijinal geliştirici

Bu projenin orijinal yazarı **Jack Herrington**'dır (github.com/jherr/depth-of-field, MIT lisansı).
Aşağıdaki hatalar ve iyileştirme önerileri orijinal koda yapılan bir incelemeden çıkmıştır; amaç
projeyi küçültmek değil, hangi noktaların düzeltilmesi gerektiğini kayda geçirmektir.

## Orijinal koddaki hatalar

Aşağıdaki tablo ilk incelemenin tarihsel kaydıdır. Güncel durum için hemen alttaki düzeltme kaydına bakın.

| # | Dosya | Hata | Etki | Doğrulama |
|---|-------|------|------|-----------|
| 1 | `src/App.tsx` (~satır 326) | Uzak sınır 360 inç (9.14 m) üstündeyse "∞" gösteriliyor, değer sonlu olsa bile. | Yanlış okuma. Örnek: 50 mm f/1.8, tam kare, konu 8 m. Uzak sınır 9.59 m, ama uygulama ∞ gösteriyor. | Elle hesaplandı: H ≈ 47.94 m. |
| 2 | `src/PhotographyGraphic.tsx` ve `App.tsx` mesafe kaydırıcısı | Kaydırıcı 10–400 inç; sürükleme (`Math.min(farDistanceInInches, …)`) 360 inç ile sınırlı. İki kontrol farklı aralıkta. | Sürükleme ile kaydırıcı aynı değeri vermiyor. | Kod okuması. |
| 3 | `src/App.tsx` otomatik pozlama | `autoIso` hesaplanmış ISO yerine ham `iso` ile çalışıyor (`correctShutter(ev, aperture, iso)`). | Otomatik modda pozlama hesabı gösterilen ISO ile uyuşmayabilir. | Kod okuması. |
| 4 | `src/App.tsx` özel sensör | Genişlik ve yükseklik 0 girilirse CoC 0 olur ve DoF formüllerinde sıfıra bölme oluşur. | Sonsuz veya NaN sonuçlar. | Kod okuması. |
| 5 | `src/utils/units.ts` `toImperial` | Kesir yuvarlaması fitten sonra yapılıyor. 11.96 inç → `0' 12.0"`. | Yanlış biçim. | Hesap. |
| 6 | `src/PhotographyGraphic.tsx` | `onMouseLeave` ve dokunmatik olay yok; fare SVG dışına çıkınca sürükleme takılabiliyor. | Mobilde kullanılamaz sürükleme. | Kod okuması. |
| 7 | `src/App.tsx` | Kısayol tooltip'i devre dışı butonu sarıyor; devre dışı öğelerde tooltip çalışmıyor. | Küçük UX hatası. | Kod okuması. |
| 8 | `src/i18n.ts` | `void CAT_KEYS;` ölü kod. | Okunabilirlik. | Kod okuması. |
| 9 | `src/App.tsx` | Bazı `aria-label` ve `alt` değerleri İngilizce sabit (`"Toggle color mode"`, `"Fisheye lens"`, `"100-400 lens"` vb.). | Çok dilli arayüzde erişilebilirlik tutarsız. | Kod okuması. |
| 10 | `src/App.tsx` giriş kutuları | Sabit `#ccc` kenarlık; koyu temada kontrast zayıf. | Görsel. | Kod okuması. |
| 11 | `.github/workflows/deploy.yml` | Dağıtım yalnızca build yapıyor; lint ve testler çalışmıyor. | Kırık kod yayına çıkabilir. | Dosya okuması. |
| 12 | Testler | 4 test var, optik hesaplar (DoF, hiperfokal, pozlama) için test yok. | Regresyon riski. | Dosya sayımı. |
| 13 | `src/App.responsive.test.tsx` | Playwright tarayıcısı kurulu değilse test düşüyor. | Yerel ortamda testler yeşil değil. | `npm test` çıktısı. Ortama bağlı, kod hatası değil. |
| 14 | `src/utils/units.ts` `toMetric` | Her zaman santimetre; metre gösterilmiyor. | Uzun mesafelerde okunabilirlik. | Kod okuması. |

## 2D optik doğruluk güncellemesi (31 Aralık 2026)

- **Düzeltildi:** #1 ve #2: tek fiziksel hesap motoru; çizim sınırı sayısal sonucu, sınıflandırmayı ve CSV'yi etkilemez. Mesafe grafiği ve kaydırıcı aynı 10–400 inç aralığını kullanır. Hiperfokal sınır tam olarak H'de sonsuza ulaşır.
- **Düzeltildi:** #3: fotoğrafın A modu, otomatik pozlama komutu ve HUD aynı efektif ISO değerini kullanır; standart 1/125 gibi enstantane etiketleri doğru yazılır.
- **Düzeltildi:** #4: özel sensör aralığı 0,1–500 mm; geçersiz değerler hesaplamaya girmez. Özel sensör boyutları paylaşım bağlantısı ve kayıtlı kurulumda korunur. Orta format ön ayarları için nominal film alanları ve köşegen/1500 CoC kuralı kullanılır. Gerçek kamera kapıları farklılık gösterebilir.
- **Düzeltildi:** #5 ve #14: fit/inç yuvarlamasında 12 inç taşması giderildi; 1 metre üzerindeki metrik mesafeler metre olarak gösterilir. Fiziksel olarak geçersiz odak mesafesi `—` gösterir; CSV geçersiz sınırları boş bırakır.
- **Kısmen düzeltildi:** #6: fare grafiğin dışına çıktığında tutuk sürükleme sonlanır; özel dokunmatik ve klavye etkileşimleri hâlâ geliştirme konusudur.
- **Düzeltildi:** #11 önceki CI değişikliğiyle zaten çözülmüştü; #12 için optik, birim, paylaşım, pozlama ve tarayıcı regresyonları eklendi. Test komutu Node 24 ile kök ve iç klasörleri kapsayan deseni kullanır. #13 için Chromium kurulumu gerekir; CI bunu yapar.
- **Açık:** #7–#10, daha geniş dil/erişilebilirlik çalışması, kamera veri kaynaklarının tek tek doğrulanması ve ileri ürün fikirleri. 3D, ayrı proje kapsamındadır.
- Bağımlılıklar (önceki, 2D optik doğruluk aşamasının tarihsel denetim sonucu; güncel durum için aşağıdaki güvenlik güncellemesine bakın): #2 numaralı uyumlu lockfile güncellemesi bu aşamada korundu. 31 Aralık 2026 npm denetimi: tüm bağımlılıklar 47 bulgudan 8'e (1 kritik, 7 orta), üretim bağımlılıkları 7 orta düzey bağımlılık zinciri kaydından 0'a indi. Bu aşamada kalanlar geliştirme araçlarıydı (Vite, esbuild, minimatch ve ilişkili paketler); aşağıdaki güvenlik güncellemesi bu bulguları giderdi. Geliştirme sunucusunu ağa açmayın; GitHub Pages statik üretim çıktısından oluşur.
- MIT lisansı ve Jack Herrington'ın özgün yazar atfı korunur. Bu güncellemede 3D kaynak kodu veya varlığı kullanılmadı.

## Geliştirme araçları güvenlik güncellemesi (31 Aralık 2026)

- Vite 5 → **6.4.6** (güncel yamalı minimal ana sürüm), TypeScript ESLint parser/plugin 7 → **8.79.0**, tsx → **4.23.18**. Üretim React/Chakra sürümleri değiştirilmedi; mevcut React eklentisi Vite 6 ile uyumlu. Node 24 ve TypeScript 5.9 ile denetlendi.
- Uyumlu lockfile güncellemesinden kalan Vite/esbuild/minimatch açıklarını giderir; Vite'ın esbuild sürümü 0.25.12, tsx'in esbuild sürümü 0.28.2'dir.
- Temiz `npm ci` sonrasında `npm audit`: 0; `npm audit --omit=dev`: 0 (31 Aralık 2026 denetim görüntüsü). Bu, o tarihteki bilinen npm açıkları için sonuçtur; gelecekteki güvenlik açığı yokluğu garantisi değildir.
- Geliştirme sunucusunu ağa açmama önerisi geçerlidir. ESLint 8'in kullanımdan kalkmış olması ayrı bakım planında ele alınmalıdır; bu yama konfigürasyon göçü gerektirmeden denetlenen açıkları giderir.

Not: Kullanıcı incelemesinde verilen "596 kB paket boyutu" ve "2197 px sayfa yüksekliği" değerleri
bu sürümde doğrulanmadı.

## Yapılan geliştirmeler (Çağdaş İNAL)

### Cihaz veritabanı (`src/gear.ts`)
- Insta360: Ace Pro 2, Ace Pro, Ace, GO Ultra, Luna Ultra, Link 2 (webcam) eklendi.
- DJI: Osmo Pocket 4, Osmo Pocket 4P eklendi.
- Tüm değerler resmi kaynaklardan (insta360.com, onlinemanual.insta360.com, dji.com destek sayfaları) doğrulandı.
- Pocket 4P için 1/1.28" sensör gerekiyordu; buna ilişkin CoC girişi `App.tsx`'e eklendi.
- Insta360 Link 2 Pro eklendi: 1/1.3" sensör, f/1.9, 24 mm eşdeğer (Insta360 resmi sayfaları; eşdeğer odak DE sayfasından).
- Atlananlar: Logitech Brio 4K (sensör boyutu yayımlanmamış). Link 2 log profili doğrulanamadı.
- Doğrulanmamış değerler: üreticinin yayımlamadığı eşdeğer odaklar (ör. DJI Osmo Action 5 Pro 12 mm, Insta360 X3/X4/X5/X6 360° değerleri) artık satır adında "tahmini" ile işaretli. Uygulama menüsünde bu metin görünür.
- Akıllı telefon ön ayarı için iPhone 17 Pro'nun ana kamerası (24 mm eşdeğer, f/1.78, Apple) doğrulandı ama Apple sensör boyutunu yayımlamıyor. Pixel 10 Pro ana kamerası 1/1.3", f/1.68 (Google resmi sayfası) doğrulandı; telefon cihazları henüz veritabanına eklenmedi.

### Drone kadrajı
- `src/drone.ts`: İrtifa ve gimbal eğimine göre konu mesafesi ve yerdeki kare aralığı hesaplanır.
- `src/drone.test.tsx`: 6 birim testi.
- `src/DroneCalculator.tsx`: Mesafe kaydırıcısının altına eklenen panel. Hesaplanan mesafe tek tıkla uygulanabilir.
- Kaydırıcı en fazla 10.2 m olduğu için daha uzak konular sınırlanır ve uyarı gösterilir.

### Ön ayarlar, paylaşım ve kayıt
- `Drone` ön ayarı eklendi (1/1.3", f/1.7, 6.67 mm; DJI Mini 4 Pro sınıfı).
- `src/setupState.ts`: mesafe, odak, diyafram ve sensör değerleri URL'de (`?d=&f=&n=&s=`) tutulur; sayfa açılışında URL, yoksa son kayıt (`localStorage`, anahtar `dof-setup`) okunur. Geçersiz değerler atılır.
- `src/setupState.test.tsx`: 4 test (gidiş-dönüş, geçersiz değer, eksik anahtar, bilinmeyen sensör).

### Çok dilli metinler (`src/i18n.ts`)
- Drone panel metinleri 12 dilde (`DRONE_TEXT`).
- Dil seçicide Türkçe en üstte.

### Açılış
- Kayıtlı dil seçimi yoksa uygulama Türkçe açılır; tarayıcı dili artık dikkate alınmaz.
- `index.html`: `lang="tr"`.
- `package.json`: `contributors` alanına Çağdaş İNAL eklendi. `author` alanı orijinal geliştiricide kaldı.

### Kod notları
- Yukarıdaki açık hatalardan 1, 4, 5 ve 6 numaralı olanların yanına `KNOWN ISSUE` yorumu eklendi. Davranış değişmedi.

## Tarihsel doğrulama (ilk inceleme)

- `tsc --noEmit`: temiz.
- Birim testleri: drone (6), setupState (4), selectStyles (1), PhotographyGraphic (2) geçiyor. `App.responsive.test.tsx` Playwright tarayıcısı olmadığı için başarısız (ortam kaynaklı, koddan değil).
- Production build: başarılı.
- Hata listesindeki maddeler henüz düzeltilmedi.

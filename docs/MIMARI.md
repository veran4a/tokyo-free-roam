# Kod düzeni

Oyun derleme gerektirmez. `oyna.html`, tarayıcının kendi modül desteğiyle `src/main.js` dosyasını yükler. Three.js 0.169.0 jsDelivr üzerinden gelir. Bütün yollar görelidir, bu yüzden sayfa bir alt klasörde de çalışır.

| Klasör | İçerik |
| --- | --- |
| `src/core` | Durum, ayarlar, girdi, kayıt, kamera, oyun döngüsü, GPS, drift puanı, otomatik sürücü, performans testi |
| `src/physics` | Araç fiziği: lastik, süspansiyon, aktarma, hava direnci, sürüş yardımları |
| `src/vehicles` | 12 aracın özellikleri, gövde biçimleri, boya, jantlar, kokpit |
| `src/customization` | Parça listeleri ve parçaların fiziğe etkisi |
| `src/world` | Harita planı, yollar, şehir ve doğa üretimi, zemin sorguları, akış, kırılabilir nesneler, garaj |
| `src/traffic` | Trafik gövdeleri ve sürücü yapay zekâsı |
| `src/graphics` | Renderer, dokular, malzemeler, gökyüzü, son işleme, parçacıklar |
| `src/audio` | Kodla üretilen motor, çevre ve efekt sesleri |
| `src/ui` | Menü, garaj, ayarlar, gösterge, harita, fotoğraf modu |
| `tests` | Tarayıcısız testler ve gerçek Chrome ile kabul testleri |

## Nasıl çalışır

**Fizik.** Araç saniyede 240 sabit adımla hesaplanır, ekrandaki konum adımlar arasında ara değerle çizilir. Kare hızı sürüşü değiştirmez. Her tekerin kendi süspansiyonu, kayma açısı ve yükü vardır. Havada yol sürtünmesi uygulanmaz.

**Zemin.** Çizilen yol ile fiziğin sorduğu yükseklik aynı işlevden gelir (`world/ground.js`). Sorgu aracın yüksekliğini de alır, böylece köprü altı ve üstü ayrı ayrı bulunur.

**Dünya.** Şehir ızgarası ve doğa karoları sabit tohumla üretilir, aynı yer her oyunda aynıdır. Üretim Web Worker içinde yapılır. Ana iş parçacığı karo başına küçük parçalar halinde ekran kartına yükler. Uzaklaşan karoların belleği bırakılır.

**Yüzen merkez.** Oyuncu uzaklaştıkça çizim merkezi onunla taşınır. Fizik ve kayıt dünya koordinatı kullanır.

**Yol ağı.** `world/roadnet.js` şehir sokaklarını, üst yolu, rampaları ve kır yollarını tek ağda toplar. GPS, küçük harita ve trafik aynı ağı kullanır.

**Çizim sırası.** Islak zemin yansıması, araç yansıması, gölge, ana sahne, AO, sis ve hacimsel ışık, alan derinliği, bloom, renk eşleme, kenar yumuşatma.

**Kayıt.** IndexedDB kullanılır. Açılamazsa localStorage devreye girer. Okunan her değer denetlenir, eksik ya da bozuk alan varsayılana döner.

## Testler

Tarayıcısız testler (Deno 2 gerekir):

```
deno test -A --no-lock --import-map=tests/harita.json tests/
```

Gerçek Chrome ile kabul testleri. Önce depo klasöründe bir yerel sunucu açılır:

```
python -m http.server 8124
deno run -A --no-lock tests/tarayici/kabul.js
deno run -A --no-lock tests/tarayici/kabul.js surus drift kopru
```

`oyna.html?test=1` adresi oyunun iç nesnelerini testler için açar. Normal açılışta bu kapalıdır.

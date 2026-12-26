# Tokyo Serbest Sürüş

[Oyunu tarayıcıda aç](https://veran4a.github.io/tokyo-free-roam/)

![Islak bir Tokyo caddesinde kırmızı spor araba](kapak.jpg)

Tokyo'dan ormana, dağa, kırsala ve sahile kesintisiz uzanan bir serbest sürüş oyunu. Yarış, görev ve kilitli içerik yok. Şehir, araçlar, dokular ve sesler kodla üretilir.

- 12 araç, dış parça, boya, jant ve performans modifiyesi
- Trafik ışıklarına uyan 8 tür trafik aracı
- Haritada rota çizen GPS ve keşfedilen yerlere hızlı seyahat
- Gece, gündüz ve 8 hava durumu
- Drift puanı, kırılabilir çevre, isteğe bağlı görsel hasar
- Fotoğraf modu ve performans testi

## Tuşlar

| Tuş | İşlev | Tuş | İşlev |
| --- | --- | --- | --- |
| W A S D veya oklar | Sürüş | Tab | Büyük harita |
| Boşluk | El freni | R | Aracı yola koy |
| Sol Shift | Nitro | L / K | Far / uzun far |
| C | Kamera | Z / X / J | Sinyaller / dörtlü |
| B | Geriye bak | H | Korna |
| E / Q | Manuel vites | I | Motoru aç, kapat |
| P | Fotoğraf modu | V | Rengi değiştir |
| U | Göstergeyi gizle | M | Sesi kapat |
| F5 | Kaydet | Esc | Menü |

Bütün tuşlar ayarlardan değiştirilebilir. Oyun kolu desteklenir. Etrafa bakmak için fareyle sürükle. Sürüş sırasında fare oyuna kilitlenir, Esc serbest bırakır; bunu Ayarlar → Sürüş bölümünden kapatabilirsin.

## Bilgisayarında çalıştırma

En kolayı yukarıdaki bağlantıdır, kurulum gerektirmez. Dosyaları indirdiysen `oyna.html` çift tıklamayla açılmaz, çünkü tarayıcılar modülleri dosyadan yüklemez. Klasörde bir yerel sunucu aç ve `http://localhost:8000` adresine git:

```
python -m http.server 8000
```

WebGL2 destekleyen güncel bir tarayıcı ve internet bağlantısı gerekir, çünkü Three.js 0.169.0 jsDelivr üzerinden yüklenir.

[Kod düzeni ve testler](docs/MIMARI.md) · [Yapılacaklar](ROADMAP.md)

# Piyasa Ajanım: Telefon Uygulaması (sunucusuz sürüm)

Bu sürümde Cloudflare yok. Klasördeki 7 dosyayı ücretsiz bir siteye (GitHub Pages) yüklüyorsun, sonra telefonunda
açıp ana ekrana ekliyorsun. Uygulama gerçek bir mağaza uygulaması değil, ana ekrandan tam ekran açılan bir web uygulamasıdır.

## Kurulum (yaklaşık 10 dakika, bilgisayardan)

**1. GitHub hesabı aç.** github.com adresinde "Sign up" ile ücretsiz hesap aç (hesabın varsa giriş yap).

**2. Yeni depo oluştur.** Sağ üstteki **+** işareti → **New repository**.
- Repository name: `piyasa`
- **Public** seçili olsun (ücretsiz planda yayın için gerekli). Kodda kişisel bilgin yok; eklediğin semboller yalnızca telefonunda saklanır.
- **Create repository** düğmesine bas.

**3. Dosyaları yükle.**
- Zip'i önce **ayıkla** (sağ tık → Tümünü ayıkla).
- Açılan boş depo sayfasında **uploading an existing file** bağlantısına tıkla (yoksa **Add file → Upload files**).
- Ayıkladığın klasörün **içindeki 7 dosyayı** (OKU-BENI.md hariç: index.html, app.js, sw.js, manifest.webmanifest ve 3 png) seçip sayfaya sürükle. Klasörün kendisini değil, içindeki dosyaları yükle; `index.html` en dışta görünmeli.
- Yükleme bitince alttaki yeşil **Commit changes** düğmesine bas.

**4. Yayınla.** Depoda **Settings → Pages** bölümüne git.
- **Source / Build and deployment:** "Deploy from a branch"
- **Branch:** `main`, klasör `/ (root)` → **Save**
- 1-2 dakika bekle, sayfayı yenile. Üstte `https://KULLANICIADIN.github.io/piyasa/` gibi bir adres çıkar.

**5. Telefonda aç ve ana ekrana ekle.**
- **iPhone:** Safari'de adresi aç → alttaki **Paylaş** → **Ana Ekrana Ekle**.
- **Android:** Chrome'da adresi aç → sağ üst **⋮** → **Uygulamayı yükle** (ya da **Ana ekrana ekle**).

Adım adım ekranlar zamanla değişebilir; menü adları farklıysa bana ekran görüntüsü gönder.

## Nasıl çalışır?
- Veriler (Yahoo Finance fiyatları, Google News başlıkları) ücretsiz genel aracı servislerden geçerek gelir
  (codetabs, allorigins, corsproxy). Bunlar benim kontrolümde değil; yavaşlayabilir, istek sınırına takılabilir veya bir gün kapanabilir.
- Uygulama istekleri yavaşlatır, çalışan servisi hatırlar, çalışmayanı atlar. İlk açılışta veriler birkaç saniye (yedek servise düşerse bir iki dakika) sürebilir.
- Her 5 dakikada bir kendini yeniler; sağ üstteki yenile düğmesi ile elle de yenileyebilirsin.
- İnternet yokken son görülen veriyle açılır ("eski veri olabilir" uyarısı çıkar).
- Bu aracı servislere yalnızca herkese açık piyasa/haber adresleri gider; kişisel bilgin gönderilmez.

## Sorun giderme
| Belirti | Çözüm |
|---|---|
| "Veriler alınamadı" | Birkaç dakika bekleyip yenile düğmesine bas. Sürerse başka bir ağda (Wi-Fi/mobil veri) dene. |
| Sayfa 404 veriyor | Dosyalar klasör içinde kalmış olabilir. `index.html` deponun en dışında olmalı. Pages ayarını (main, root) kontrol et. |
| Güncelleme görünmüyor | Dosyaları değiştirince uygulamayı tamamen kapatıp aç; gerekirse bir kez daha yenile. |
| Çok yavaş | Ayarlar → Veri kaynağı bölümünde son çalışan servise bak. allorigins yedek olduğunda ilk yükleme ~1-2 dk sürebilir. |

## Kalıcı çözüm istersen
Kendi aracı sunucun varsa (örneğin Cloudflare Worker, ileride) Ayarlar → Veri kaynağı alanına adresini `{url}` yer tutucusuyla yazabilirsin.

## Hatırlatma
Analiz kural tabanlıdır, senaryo yüzdeleri kaba tahmindir. Yatırım tavsiyesi değildir.

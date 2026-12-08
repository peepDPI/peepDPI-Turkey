<div align="center">
  <img src="./src/assets/peeplogo.png" alt="peepDPI Logo" width="112" height="112" />
  <h1>peepDPI</h1>
  <p>
    <strong>Türkiye için modern, minimalist siyah-beyaz Rust &amp; Tauri masaüstü DPI atlatma uygulaması.</strong>
  </p>
  <p>
    🌍 <em>Looking for the international English edition? Check out <a href="https://github.com/peepDPI/peepDPI-Global"><strong>peepDPI-Global</strong></a>!</em>
  </p>
  <p>
    <a href="https://github.com/peepDPI/peepDPI-Turkey/releases/latest">
      <img src="https://img.shields.io/github/v/release/peepDPI/peepDPI-Turkey?style=flat-square&color=000000&label=S%C3%BCr%C3%BCm" alt="Latest Release" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Windows%20x64-18181b?style=flat-square" alt="Windows x64" />
    <img src="https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%20v2-18181b?style=flat-square" alt="Rust + Tauri v2" />
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/Lisans-All%20Rights%20Reserved%20(View--Only)-18181b?style=flat-square" alt="License" />
    </a>
  </p>
  <br />
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dashboard-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/dashboard-light.png" />
    <img src="./docs/screenshots/dashboard-dark.png" alt="peepDPI Kontrol Paneli" width="880" />
  </picture>
</div>

---

## peepDPI Nedir?

**peepDPI**, Türkiye'deki internet servis sağlayıcılarının (ISS) uyguladığı **DPI (Derin Paket İnceleme)** ve **DNS zorlamasını** atlatan GoodbyeDPI Türkiye (`0.2.3rc3-turkey`) motorunu siyah CMD pencereleriyle uğraşmadan tek tıkla yönetmenizi sağlayan yerel bir Windows masaüstü uygulamasıdır.

> **Önemli:** peepDPI bir **VPN değildir**. İnternet hızınızı düşürmez ve oyunlarda gecikmeye (ping artışına) yol açmaz.

---

## Ekran Görüntüleri

| Kontrol Paneli (Koyu Mod) | Kontrol Paneli (Açık Mod) |
| :---: | :---: |
| ![Kontrol Paneli Koyu Mod](./docs/screenshots/dashboard-dark.png) | ![Kontrol Paneli Açık Mod](./docs/screenshots/dashboard-light.png) |

| Profiller, Özel Parametreler & DNS | Çoklu Hedef & Özel Profil Testi |
| :---: | :---: |
| ![Profiller ve DNS](./docs/screenshots/profiles-dark.png) | ![Otomatik Profil Testi](./docs/screenshots/autotest-dark.png) |

| Windows 11 Şifreli DNS (DoH) | Tanı, Defender Yardımcısı & Acil Kurtarma |
| :---: | :---: |
| ![Windows 11 Şifreli DNS](./docs/screenshots/adapter-dns-dark.png) | ![Tanı ve Acil Kurtarma](./docs/screenshots/diagnostics-dark.png) |

| Otomasyon, Global Kısayol & Ağ Yenileme | Ayar Yedekleme (JSON) & Fabrika Sıfırlama |
| :---: | :---: |
| ![Otomasyon ve Global Kısayol](./docs/screenshots/settings-dark.png) | ![Ayar Yedekleme ve Sıfırlama](./docs/screenshots/settings-backup-dark.png) |

| Temiz Sürüm Notları Görüntüleyicisi | Hata Bildir (Sıfır Telemetri) |
| :---: | :---: |
| ![Sürüm Notları](./docs/screenshots/changelog-dark.png) | ![Hata Bildir](./docs/screenshots/bug-report-dark.png) |

---

## Özellikler

- **Tek Örnek Kilidi (Single-Instance), Zengin Sistem Tepsisi & Canlı Sağlık Monitörü (`v1.0.9`):** Uygulama sistem tepsisindeyken tekrar açıldığında çoğalmak yerine mevcut pencereyi anında öne getirir ve çıkışta hayalet ikon bırakmaz; sol tıkla pencereyi aç/gizle, sağ tık menüsünden Mini-Widget ve Hızlı Bağlantı Testi, 3 seçenekli kapanış davranışı (`Tepsi / Her Zaman Sor / Kapat`) ve Kontrol Panelinde canlı monokrom ping grafiği + günlük koruma süresi.
- **Discord Ses (RTC) Teşhisi & Tarayıcı QUIC (HTTP/3) Optimizasyonu (`v1.0.9`):** Voice Gateway, Media, Ses Sunucusu DNS ve gerçek UDP STUN (RFC 5389) testiyle ses kanalı kopmalarını teşhis eder; Chrome, Edge, Brave, Opera ve Vivaldi için tek tıkla geri alınabilir `QuicAllowed = 0` politikası sunar.
- **Minimalist Siyah & Beyaz Tasarım, Özel Başlık Çubuğu, Kompakt Mini-Widget, Tam TR/EN Dil Desteği & Pencere Konumu Hatırlama:** Açık Mod, Koyu Mod ve Windows Sistem Temasıyla birebir uyumlu çerçevesiz pencere çubuğu; başlık çubuğundan tek tıkla açılan her zaman üstte sabitlenebilir (`Always-on-Top`) `360×192` **Mini-Widget modu**, Türkçe / İngilizce (`TR / EN / Sistem`) anında dil geçişi ve çoklu monitör güvenli pencere boyutu/konumu hatırlama.
- **Wi-Fi / Ağ Bazlı Otomatik Profil Kuralları, Uygulama Algılayıcı (Process Watcher) & Akıllı Yedek Profil (Smart Failover):** Bağlandığınız Wi-Fi (SSID) veya Ethernet ağına göre otomatik profil geçişi/durdurma (`*` joker karakter destekli); yerel Win32 API üzerinden `discord.exe` / `robloxplayerbeta.exe` açılınca otomatik başlatma ve `vgc.exe` / `VALORANT` / `faceitclient.exe` gibi oyun/anti-cheat çalışırken korumayı geçici duraklatma veya Blacklist moduna alma; bağlantı düşerse yedek profil zincirinizdeki çalışan ilk profile otomatik geçme (Smart Failover).
- **Tek Tık "Discord Update Failed" Teşhis & Onarım Aracı:** `discord.com`, `updates.discord.com`, `gateway.discord.gg` ve `cdn.discordapp.com` uç noktalarını paralel yoklar; DNS önbelleğini temizler, çakışan süreçleri kapatır ve Discord güncelleyicisiyle çalışan profili otomatik doğrulayıp aktif eder.
- **İsteğe Bağlı İSS Algılama & Akıllı Profil Önerisi:** Sıfır telemetri ilkesiyle yalnızca siz tıkladığınızda internet servis sağlayıcınızı (Türk Telekom, Turkcell Superonline, TurkNet, Vodafone, Kablonet vb.) algılar ve hattınız için en uyumlu başlangıç profilini tek tıkla seçmenizi sağlar.
- **DNS Hız Testi (DNS Benchmark):** Cloudflare (`1.1.1.1`), Yandex (`77.88.8.8:1253` & `:53`), Google (`8.8.8.8`), AdGuard (`94.140.14.14`) ve Quad9 (`9.9.9.9`) gecikmelerini paralel ölçüp en hızlı DNS sunucusunu tek tıkla Windows 11 DoH, Adaptör DNS veya Dahili DNS olarak uygular.
- **3 Adımlı İlk Kurulum Sihirbazı:** İlk açılışta (ve istenirse Ayarlar'dan tekrar açılabilen) ortam kontrolü, çoklu hedef otomatik profil testi ve isteğe bağlı başlangıç/DoH ayarlarıyla 1 dakikada bağlantı rehberi.
- **7 Hazır Türkiye & Superonline Profili + Özel Profil Oluşturucu:** Standart Türkiye + Alternatif 1–6 profillerinin yanı sıra kendi parametrelerinizle özel profiller oluşturup yönetebilirsiniz.
- **Domain Listesi / Blacklist (`--blacklist`), `.txt` İçe/Dışa Aktarım & Uzak HTTPS Liste Eşitleme:** Yalnızca seçili alan adlarına DPI atlatma uygular; hazır **Discord, Roblox, Pastebin & Medya** paketleri, `.txt` içe/dışa aktarım ve herkese açık HTTPS domain listelerinden tek tıkla birleştirme/güncelleme.
- **Dahili DNS Yönlendirme Seçici:** Yandex DNS (Port 1253 — varsayılan), Cloudflare, Google, AdGuard veya Özel IPv4/IPv6 + Port.
- **İki Çalışma Modu & Akıllı Otomasyon:**
  - **Anlık Mod + Dinamik Sistem Tepsisi İkonu & Global Kısayol:** Gizli süreçle çalışır; tepsi ikonu bağlı, pasif ve test durumlarına göre monokrom durum rozetiyle canlı değişir. Özelleştirilebilir global kısayolla (varsayılan `Ctrl+Alt+P`) pencere arka plandayken tek hamlede bağlanıp kesebilirsiniz.
  - **UAC'siz Başlangıç, Watchdog, Uyku/Ağ Otomatik Yenileme & Bildirimler:** Görev Zamanlayıcı ile Windows açılışında tepside sessiz başlar, motor beklenmedik kapanırsa Watchdog ile toparlar, bilgisayar uykudan uyandığında veya Wi-Fi/Ethernet ağı değiştiğinde WinDivert filtresini otomatik tazeler ve isteğe bağlı Windows bildirimleriyle haber verir.
  - **Windows Servisi Modu:** Çekirdek dosyaları kalıcı `%ProgramData%\peepDPI` dizinine yerleştirerek otomatik başlayan servis kurar; klasör taşınsa dahi servis bozulmaz. Tek tıkla `GoodbyeDPI`, `WinDivert` ve `WinDivert14` servislerini tamamen temizler.
- **Ayarları Yedekle / Geri Yükle (JSON) & Fabrika Ayarlarına Sıfırlama:** Tüm özel profilleri, Blacklist listesini, DNS ve global kısayol tercihlerini tek `.json` dosyası olarak dışa/içe aktarabilir (güvenlik doğrulamalı) ve onaylı tek tıkla fabrika varsayılanlarına dönebilirsiniz.
- **Çoklu Hedef & Özel Profil Destekli Akıllı Profil Testi:** Hazır ve özel profilleri sırayla başlatıp seçtiğiniz birden fazla hedefe (Discord, Roblox, Pastebin, YouTube, GitHub veya özel URL'ler) paralel bağlanarak en yüksek skorlu ve en hızlı profili bulur.
- **Windows Adaptör DNS & Şifreli DNS (DoH) Değiştirici:** Aktif Wi-Fi/Ethernet adaptörüne tek tıkla standart DNS veya Windows 11'de yerleşik **DNS-over-HTTPS (Cloudflare, Google, AdGuard, Quad9)** şifrelemesi uygular, DHCP'ye sıfırlar ve DNS önbelleğini temizler.
- **Sistem Tanı, Defender Dışlama Yardımcısı & Tek Tıkla Acil Ağ Kurtarma:** Yönetici yetkisi, WinDivert dosya bütünlüğü, Kaspersky/antivirüs çakışması denetimi; kullanıcı onaylı Windows Defender klasör dışlama yardımcısı ve 5 adımlı Acil Ağ Kurtarma aracı.
- **Telemetrisiz Uygulama İçi Hata Bildirimi:** Sıfır telemetri ilkesiyle çalışır; sistem hatasına göre başlık ve açıklamayı otomatik hazırlar, logları yalnızca kullanıcı izniyle maskelenmiş biçimde ekler.
- **Temiz Sürüm Notları Görüntüleyicisi & Otomatik Güncelleyici:** Güncelleme notları doğrudan bu deponun [Releases](https://github.com/peepDPI/peepDPI-Turkey/releases) bölümünden canlı çekilip düzenli ve katlanabilir kartlarla sunulur; yeni sürümler `SHA256SUMS.txt` ile bütünlüğü doğrulanır, tüm ayar ve profilleriniz korunarak otomatik güncellenir ve yeniden başlatılır.

---

## Dokümantasyon, Güvenlik ve Hata Bildirimi

- **Wiki Rehberi:** Kurulum, ISS profilleri, Blacklist/DNS ve sorun giderme için **[peepDPI Wiki](https://github.com/peepDPI/peepDPI-Turkey/wiki)** sayfasına (veya depo içindeki [wiki/](./wiki/Home.md) klasörüne) bakınız.
- **Güvenlik Politikası:** Güvenlik açıklarını herkese açık Issue yerine özel bildirim kanalından iletmek için **[SECURITY.md](./SECURITY.md)** dosyasını inceleyiniz.
- **Hata Bildirimi:** Bu depoda yalnızca **peepDPI uygulaması içindeki "Hata Bildir"** menüsünden oluşturulan hata raporları kabul edilir; dışarıdan manuel açılan kayıtlar otomatik olarak kapatılır.

---

## İndirme ve Kurulum

Resmi kurulum dosyalarını **yalnızca** GitHub Releases sayfasından indirin:

👉 **[En Son Sürümü İndir (Releases)](https://github.com/peepDPI/peepDPI-Turkey/releases/latest)**

- **Kurulum Paketi (Önerilen):** `peepDPI_x.x.x_x64-setup.exe` — Türkçe kurulum sihirbazıyla `Program Files` altına kurar.
- **Taşınabilir Sürüm (Portable):** `peepDPI_x.x.x_x64_portable.zip` — Kurulum yapmadan klasöre çıkarıp `peepdpi.exe` dosyasını çalıştırabilirsiniz.
- **Bütünlük Doğrulama:** Her sürümle birlikte `SHA256SUMS.txt` yayımlanır.

> **Yönetici Yetkisi (UAC):** WinDivert çekirdek sürücüsü ve Windows servis yönetimi nedeniyle uygulama Yönetici yetkisi gerektirir.

---

## Sık Karşılaşılan Durumlar

- **Antivirüs / Windows Defender Yanlış Alarmı (False Positive):** `WinDivert.dll` ve `WinDivert64.sys` çekirdek seviyesinde ağ paketleriyle çalıştığı için bazı antivirüsler uyarı verebilir. Dosyalar açık kaynaklıdır ve bu depoda incelemeye açıktır. Gerekirse kurulum klasörünü dışlamalara ekleyebilirsiniz.
- **Kaspersky Uyumsuzluğu:** Kaspersky antivirüs yazılımı (devre dışı bırakılsa bile) WinDivert trafiğini engelleyebilir. peepDPI içindeki **Tanı & Loglar** sekmesi bu durumu otomatik tespit edip uyarır.
- **Bazı Sitelerde Yavaşlama:** TTL kullanan profillerde yavaşlama yaşarsanız TTL içermeyen **Alternatif 2** veya **Alternatif 4** profillerini seçebilir ya da **Otomatik Test** sekmesini çalıştırabilirsiniz.

---

## Lisans ve Telif Hakkı — LÜTFEN OKUYUN

**Copyright © 2026 Emir Can (`1emircanturan`). Tüm Hakları Saklıdır (All Rights Reserved).**

Bu depo **Kaynak Erişilebilir (Source-Available / View-Only)** olarak yayımlanmaktadır:

- ✅ **İzin Verilenler:** Kaynak kodları güvenlik ve şeffaflık denetimi için okuyabilir; resmi [Releases](https://github.com/peepDPI/peepDPI-Turkey/releases) sayfasındaki derlenmiş sürümleri **yalnızca kişisel ve ticari olmayan** amaçla kullanabilirsiniz.
- ❌ **Kesinlikle Yasak Olanlar:** Telif hakkı sahibinin önceden alınmış açık **yazılı izni olmadan** bu projenin kaynak kodunun, arayüzünün, logosunun veya kurulum dosyalarının **kopyalanması, dağıtılması, yeniden yüklenmesi, değiştirilip yayımlanması (türev ürün / rebrand) veya herhangi bir ticari faaliyette kullanılması KESİNLİKLE YASAKTIR.**

Ayrıntılı Türkçe ve İngilizce lisans metni için **[LICENSE](./LICENSE)** dosyasına, paketle birlikte gelen açık kaynaklı üçüncü parti bileşenler (`GoodbyeDPI` — Apache-2.0, `WinDivert` — LGPL-3.0) için **[THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md)** dosyasına bakınız.

import type { GithubRelease } from "./types";

export const APP_VERSION = "1.2.0";
export const IS_GLOBAL_EDITION = import.meta.env.VITE_EDITION === "global";
export const GITHUB_REPO_SLUG = IS_GLOBAL_EDITION
  ? "peepDPI/peepDPI-Global"
  : "peepDPI/peepDPI-Turkey";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;

// Newest first. When adding a release, insert its entry at the top of this list.
const ALL_RELEASES: GithubRelease[] = [
  {
    tagName: "v1.2.0",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.0 — zapret Engine and Discord Voice"
      : "peepDPI v1.2.0 — zapret Motoru ve Discord Sesli Sohbet",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **New engine: zapret (experimental).** The zapret and zapret2 engines were added next to GoodbyeDPI. The profile list has 4 new profiles tagged \"Experimental\": \"Fake + Auto TTL\" and \"Fake + TTL 5\" for zapret and zapret2.",
          "- **Discord voice chat support:** zapret profiles also handle Discord voice chat traffic. In our test, \"zapret — Fake + Auto TTL\" ran both Discord messaging and voice chat without problems.",
          "- **No extra setup:** while a zapret profile runs, DNS queries are redirected to your selected DNS setting, just like with GoodbyeDPI profiles. The \"Built-in DNS\" setting applies to zapret profiles too.",
          "- **Auto Profile Test** also tries the zapret profiles, so you can see which one works on your connection.",
          "- zapret profiles currently run in **Instant Mode** only, on 64-bit Windows. Keep using GoodbyeDPI profiles for the Windows service.",
          "- Your GoodbyeDPI profiles, the default profile and your settings are unchanged.",
          "",
          "### Fixes",
          "- The update check now orders beta versions correctly, so beta users are offered the stable release as an update.",
          "",
          "So far we have tested the zapret profiles on a single ISP. Please report on GitHub which profile works on your connection; we will improve the profiles based on that.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Yeni motor: zapret (deneysel).** GoodbyeDPI'ın yanına zapret ve zapret2 motorları eklendi. Profiller listesinde \"Deneysel\" etiketli 4 yeni profil var: zapret ve zapret2 için \"Sahte Paket + Otomatik TTL\" ile \"Sahte Paket + TTL 5\".",
          "- **Discord sesli sohbet desteği:** zapret profilleri Discord'un sesli sohbet trafiğini de işler. Testimizde \"zapret — Sahte Paket + Otomatik TTL\" profiliyle Discord'un hem mesajlaşması hem sesli sohbeti sorunsuz çalıştı.",
          "- **Ek ayar gerekmez:** zapret profili çalışırken DNS sorguları, GoodbyeDPI profillerinde olduğu gibi seçili DNS ayarınıza yönlendirilir. \"Dahili DNS\" ayarı zapret profillerinde de geçerlidir.",
          "- **Otomatik Profil Testi** zapret profillerini de dener; hattınızda hangisinin çalıştığını oradan görebilirsiniz.",
          "- zapret profilleri şimdilik yalnızca **Anlık Mod**'da ve 64 bit Windows'ta çalışır. Windows servisi için GoodbyeDPI profillerini kullanmaya devam edin.",
          "- GoodbyeDPI profilleriniz, varsayılan profil ve ayarlarınız değişmedi.",
          "",
          "### Düzeltmeler",
          "- Güncelleme denetimi beta sürümlerini doğru sıralar; beta sürüm kullananlara kararlı sürüm güncelleme olarak önerilir.",
          "",
          "zapret profillerini şimdiye kadar tek bir internet sağlayıcısında test edebildik. Hangi profilin sizin sağlayıcınızda çalıştığını GitHub üzerinden bildirirseniz profilleri buna göre geliştireceğiz.",
        ].join("\n"),
    publishedAt: "2026-12-16T19:35:22Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.0`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.2.0-beta.2",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.0-beta.2 — Built-in DNS for zapret"
      : "peepDPI v1.2.0-beta.2 — zapret için Dahili DNS",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New (Beta 2)",
          "- **zapret profiles now get past DNS blocking on their own:** while a zapret profile runs, GoodbyeDPI runs next to it for DNS redirection only, using your selected DNS setting. You no longer need to set up Encrypted DNS (DoH). The \"Built-in DNS\" setting now applies to zapret profiles too.",
          "- **Profiles that did not work were replaced:** the \"Standard\" and \"Split Only\" profiles, which could not open Discord in our tests, were removed. They are replaced by \"Auto TTL\" and \"TTL 5\" profiles for zapret and zapret2. If you had selected a removed profile, you are moved to the \"Auto TTL\" profile of the same engine automatically.",
          "- In our test on a DNS-blocked connection, the zapret \"Auto TTL\" and \"TTL 5\" profiles opened Discord and every site we tried without any extra setup.",
          "- zapret profiles currently run in **Instant Mode** only, on 64-bit Windows.",
          "",
          "### About this beta",
          "This is a **beta** version and is not delivered through automatic updates; the stable release will be offered to you as an update when it comes out. We have not been able to test Discord voice chat ourselves yet. Please report on GitHub which zapret profile works with which ISP, voice chat included; we will pick the profiles for the stable release based on that. Your GoodbyeDPI profiles and settings stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler (Beta 2)",
          "- **zapret profilleri artık DNS engelini kendisi aşıyor:** zapret profili çalışırken GoodbyeDPI yanında yalnızca DNS yönlendirmesi için çalışır ve seçili DNS ayarınızı kullanır (varsayılan: Yandex DNS, port 1253). Şifreli DNS (DoH) kurmanız artık gerekmez. \"Dahili DNS\" ayarı zapret profillerinde de geçerlidir.",
          "- **Çalışmayan profiller değiştirildi:** Testlerimizde Discord'u açamayan \"Standart\" ve \"Yalnızca Bölme\" profilleri kaldırıldı. Yerlerine zapret ve zapret2 için \"Otomatik TTL\" ve \"TTL 5\" profilleri geldi. Kaldırılan bir profili seçmişseniz aynı motorun \"Otomatik TTL\" profiline otomatik olarak geçilir.",
          "- DNS engeli olan bir hatta yaptığımız testte zapret \"Otomatik TTL\" ve \"TTL 5\" profilleri Discord'u ve denediğimiz tüm siteleri ek ayar yapmadan açtı.",
          "- zapret profilleri şimdilik yalnızca **Anlık Mod**'da ve 64 bit Windows'ta çalışır.",
          "",
          "### Beta hakkında",
          "Bu bir **beta** sürümüdür ve otomatik güncelleme ile gelmez; kararlı sürüm çıktığında güncelleme size otomatik olarak önerilir. Discord sesli sohbeti henüz kendimiz test edemedik. Hangi zapret profilinin hangi internet sağlayıcısında çalıştığını, sesli sohbet dahil, GitHub üzerinden bildirirseniz kararlı sürüme girecek profilleri buna göre seçeceğiz. GoodbyeDPI profilleriniz ve ayarlarınız olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-15T22:26:35Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.0-beta.2`,
    prerelease: true,
    assets: [],
  },
  {
    tagName: "v1.2.0-beta.1",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.0-beta.1 — Experimental zapret Profiles"
      : "peepDPI v1.2.0-beta.1 — Deneysel zapret Profilleri",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New (Beta)",
          "- **Experimental zapret profiles:** 5 new profiles tagged \"Experimental\" were added to the profile list. They use the zapret and zapret2 engines instead of GoodbyeDPI and include Discord voice chat support.",
          "- **Auto Profile Test** also tries the zapret profiles, so you can see which one works on your connection.",
          "- zapret profiles **do not redirect DNS**. If your ISP blocks DNS, use them together with Encrypted DNS (DoH). In our first tests on a DNS-blocked connection, \"zapret — Fake + Auto TTL\" with Encrypted DNS worked best.",
          "- zapret profiles currently run in **Instant Mode** only, on 64-bit Windows.",
          "- If you install this version, the stable release will be offered to you as an update when it comes out.",
          "",
          "### About this beta",
          "This is a **beta** version and is not delivered through automatic updates. Please report on GitHub which zapret profile works with which ISP; we will pick the profiles for the stable release based on that. Your GoodbyeDPI profiles and settings stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler (Beta)",
          "- **Deneysel zapret profilleri:** Profiller listesine \"Deneysel\" etiketli 5 yeni profil eklendi. Bu profiller GoodbyeDPI yerine zapret ve zapret2 motorlarını kullanır ve Discord sesli sohbet desteği içerir.",
          "- **Otomatik Profil Testi** zapret profillerini de dener; hattınızda hangisinin çalıştığını oradan görebilirsiniz.",
          "- zapret profilleri **DNS yönlendirmesi yapmaz**. Hattınızda DNS engeli varsa Şifreli DNS (DoH) ile birlikte kullanın. İlk denemelerimizde DNS engeli olan bir hatta en iyi sonucu \"zapret — Sahte Paket + Otomatik TTL\" profili Şifreli DNS ile birlikte verdi.",
          "- zapret profilleri şimdilik yalnızca **Anlık Mod**'da ve 64 bit Windows'ta çalışır.",
          "- Bu sürümü kuranlara, kararlı sürüm çıktığında güncelleme otomatik olarak önerilir.",
          "",
          "### Beta hakkında",
          "Bu bir **beta** sürümüdür ve otomatik güncelleme ile gelmez. Hangi zapret profilinin hangi internet sağlayıcısında çalıştığını GitHub üzerinden bildirirseniz, kararlı sürüme girecek profilleri buna göre seçeceğiz. GoodbyeDPI profilleriniz ve ayarlarınız olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-15T17:22:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.0-beta.1`,
    prerelease: true,
    assets: [],
  },
  {
    tagName: "v1.1.2",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.1.2 — Safer Links"
      : "peepDPI v1.1.2 — Daha Güvenli Bağlantılar",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Safer link opening:** links you open from inside peepDPI (Release Notes, download links, Report a Bug and similar) now open only if the address really points to an official peepDPI page: peepDPI's pages on GitHub or peepdpi.com. Links that look like the official address but lead to a different site are not opened.",
          "",
          "Nothing changes in how peepDPI connects. Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Daha güvenli bağlantı açma:** peepDPI'ın içinden açtığınız bağlantılar (Sürüm Notları, indirme bağlantıları, Hata Bildir gibi) artık yalnızca adres gerçekten resmi peepDPI sayfalarına, yani GitHub'daki peepDPI sayfalarına veya peepdpi.com'a gidiyorsa açılır. Resmi adrese benzeyen ama başka bir siteye giden bağlantılar açılmaz.",
          "",
          "peepDPI'ın bağlanma şeklinde hiçbir değişiklik yoktur. Ayarlarınız, profilleriniz ve Blacklist listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-15T18:00:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.1.2`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.1.1",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.1.1 — Tidier Screens"
      : "peepDPI v1.1.1 — Daha Düzenli Ekranlar",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Tidier screens:** Settings, Diagnostics and Adapter DNS are now split into clear tabs, so each screen shows one topic at a time instead of one long page.",
          "- **Settings:** startup, hotkey and notifications are under **Startup & Hotkey**. Wi-Fi rules, app detection and backup profiles now have their own **Smart Rules** tab.",
          "- **Diagnostics:** four tabs: System Check, Recovery & Security, Discord & Browser, and Live Logs. The System Check tab shows how many checks need your attention.",
          "- **Adapter DNS:** choose your network adapter at the top, then switch between Encrypted DNS (DoH), Standard DNS and DNS Benchmark.",
          "",
          "Nothing was removed: every option is still there, just easier to find. Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Daha düzenli ekranlar:** Ayarlar, Tanı & Loglar ve Adaptör DNS ekranları artık sekmelere ayrıldı. Her ekran tek uzun sayfa yerine bir seferde tek bir konuyu gösteriyor.",
          "- **Ayarlar:** başlangıç, kısayol ve bildirimler **Başlangıç & Kısayol** sekmesinde. Wi-Fi kuralları, uygulama algılayıcı ve yedek profiller artık kendi **Akıllı Kurallar** sekmesinde.",
          "- **Tanı & Loglar:** dört sekme: Sistem Kontrolü, Kurtarma & Güvenlik, Discord & Tarayıcı ve Canlı Loglar. Sistem Kontrolü sekmesi ilgilenmeniz gereken kontrol sayısını gösterir.",
          "- **Adaptör DNS:** ağ adaptörünüzü üstten seçin, ardından Şifreli DNS (DoH), Standart DNS ve DNS Hız Testi arasında geçiş yapın.",
          "",
          "Hiçbir özellik kaldırılmadı; tüm seçenekler yerinde, yalnızca bulması daha kolay. Ayarlarınız, profilleriniz ve Blacklist listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-12T12:00:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.1.1`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.1.0",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.1.0 — Safer Automatic Updates"
      : "peepDPI v1.1.0 — Daha Güvenli Otomatik Güncelleme",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Safer automatic updates:** peepDPI now installs an update only after confirming that the downloaded file exactly matches the official checksum published with the release. If this check can't be completed, the update is cancelled and nothing is installed. You can always download the new version manually from the Releases page.",
          "- **Extra protection for the app window:** The interface can only load peepDPI's own built-in files and can't connect to outside websites, which adds another layer of protection against malicious content.",
          "- **Clearer update messages:** If an update can't be verified, you'll see a short explanation, and the same message is saved in Diagnostics & Logs.",
          "",
          "Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Daha güvenli otomatik güncelleme:** peepDPI artık bir güncellemeyi, indirilen dosyanın sürümle birlikte yayımlanan resmi doğrulama koduyla birebir aynı olduğunu kontrol ettikten sonra kurar. Bu kontrol yapılamazsa güncelleme iptal edilir ve hiçbir şey kurulmaz. Yeni sürümü her zaman Releases sayfasından elle de indirebilirsiniz.",
          "- **Uygulama penceresine ek koruma:** Arayüz yalnızca peepDPI'ın kendi dosyalarını yükleyebilir ve dış sitelere bağlanamaz. Bu, zararlı içeriğe karşı ek bir güvenlik katmanı sağlar.",
          "- **Daha anlaşılır güncelleme mesajları:** Bir güncelleme doğrulanamazsa nedenini kısaca görürsünüz; aynı mesaj Tanı & Loglar ekranına da kaydedilir.",
          "",
          "Ayarlarınız, profilleriniz ve Blacklist listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-12T09:00:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.1.0`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.9",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.0.9 — Single-Instance Lock, Browser QUIC & Voice RTC Optimizer, Live Health Graph & Rich Blacklist"
      : "peepDPI v1.0.9 — Tek Örnek Kilidi, Tarayıcı QUIC & Discord Ses Teşhisi, Canlı Sağlık Grafiği & Gelişmiş Blacklist",
    body: IS_GLOBAL_EDITION
      ? [
          "### Fixes & Highlights",
          "- **Native Single-Instance Lock & Ghost Tray Fix:** Launching peepDPI again while minimized to the system tray no longer spawns duplicate copies or stacks multiple tray icons — it instantly wakes and focuses the running window and cleans up the tray icon on exit.",
          "- **Rich System Tray & Close Behavior (`Tray / Ask / Exit`):** Left-clicking the tray icon now toggles show/hide; the tray menu gains Mini-Widget toggle, Quick Connectivity Probe, and live network name. Choose between Minimize to Tray, Always Ask, or Exit on close.",
          "- **Discord Voice (RTC) Diagnostics & Browser QUIC (HTTP/3) Policy Manager:** 4-point Voice/RTC check (Voice Gateway, Media, EU Voice DNS, and real RFC 5389 UDP STUN probe) plus 1-click reversible `QuicAllowed = 0` policy management for Chrome, Edge, Brave, Opera, and Vivaldi.",
          "- **Live Connection Health Monitor & Monochrome Ping Sparkline:** Real-time latency sparkline on the Dashboard showing last ping, average latency, uptime rate, drop counter, and daily protection time.",
          "- **Upgraded Blacklist:** 5 new ready-made domain packs (Steam & Epic, YouTube & Twitch, Spotify, Telegram, Reddit), instant domain search filter, 1-click per-domain connectivity test, and scheduled automatic remote list refresh (Daily / Weekly).",
        ].join("\n")
      : [
          "### Düzeltmeler & Yenilikler",
          "- **Tek Örnek Kilidi (Single-Instance) & Sistem Tepsisi Çoğalma Düzeltmesi:** Uygulama sistem tepsisindeyken kısayoldan tekrar açıldığında artık 2., 3., 4. kopya açılmaz ve tepsi ikonu birikmez; mevcut çalışan pencere anında öne getirilir ve çıkışta hayalet ikon temizlenir.",
          "- **Zengin Sistem Tepsisi & Kapanış Davranışı (`Tepsi / Her Zaman Sor / Kapat`):** Tepsi ikonuna sol tık pencereyi açıp gizler; sağ tık menüsüne Mini-Widget geçişi, Hızlı Bağlantı Testi ve aktif ağ adı eklendi. Pencere kapanış davranışını 3 seçenekten belirleyebilirsiniz.",
          "- **Discord Ses (RTC) Teşhisi & Tarayıcı QUIC (HTTP/3) Optimizasyonu:** Voice Gateway, Media, Ses Sunucusu DNS ve gerçek RFC 5389 UDP STUN testiyle 'RTC Bağlanıyor' sorunlarını teşhis eder; Chrome, Edge, Brave, Opera ve Vivaldi için tek tıkla geri alınabilir QUIC kapatma politikası sunar.",
          "- **Canlı Bağlantı Sağlık Monitörü & Monokrom Ping Grafiği:** Kontrol Panelinde son 24 ölçümü gösteren monokrom gecikme sparkline grafiği, ortalama ms, başarı oranı, kopma sayacı ve bugünkü toplam koruma süresi.",
          "- **Gelişmiş Blacklist:** Yeni hazır paketler (Steam & Epic, YouTube & Twitch, Spotify, Telegram, Reddit), domain arama filtresi, tek tık domain testi ve günlük/haftalık otomatik uzak liste eşitleme.",
        ].join("\n"),
    publishedAt: "2026-12-08T21:00:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.9`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.8",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.0.8 — Per-Network Rules, Process Watcher, Smart Failover, Discord Repair & Mini-Widget"
      : "peepDPI v1.0.8 — Ağ Kuralları, Uygulama İzleyici, Akıllı Failover, Discord Onarım & Mini-Widget",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Wi-Fi / Per-Network Profile Rules:** Automatically switches to the matching DPI profile or stops protection when moving between Wi-Fi SSIDs or Ethernet networks (supports `*` wildcards).",
          "- **Process Watcher (Auto-Trigger & Anti-Cheat Protection):** Zero-overhead native Win32 process detection that starts peepDPI when apps like `discord.exe` or `robloxplayerbeta.exe` launch, and pauses or switches to Blacklist-only mode while anti-cheat / competitive games (`vgc.exe`, `VALORANT`, `faceitclient.exe`) are running.",
          "- **Smart Profile Failover:** Periodic health check against your test URL that automatically switches to the next working backup profile in your failover chain if your ISP changes DPI filtering.",
          "- **1-Click 'Discord Update Failed' Diagnostic & Repair:** Probes all 4 critical Discord endpoints (`discord.com`, `updates.discord.com`, `gateway.discord.gg`, `cdn.discordapp.com`), flushes DNS, clears conflicting processes, and activates a verified working profile automatically.",
          "- **Blacklist `.txt` Import / Export & Remote HTTPS Sync:** Import/export plain-text domain lists or sync from any public HTTPS list URL with Merge or Replace options.",
          "- **Compact Mini-Widget Mode:** Detachable `360×192` Always-on-Top monochrome floating widget with one-click connect, live uptime, and quick profile switching.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Wi-Fi / Ağ Bazlı Otomatik Profil Kuralları:** Ev, okul, ofis veya telefon hotspot ağları arasında geçiş yaptığınızda SSID/Ethernet adına göre otomatik olarak doğru profile geçer veya korumayı durdurur (`*` joker karakter destekli).",
          "- **Uygulama Algılayıcı (Process Watcher & Anti-Cheat Koruması):** Sıfır performans yüküyle yerel Win32 API üzerinden çalışan süreçleri izler; `discord.exe` / `robloxplayerbeta.exe` açılınca otomatik bağlanır, `vgc.exe` / `VALORANT` / `faceitclient.exe` gibi oyun/anti-cheat çalışırken korumayı geçici duraklatır veya yalnızca Blacklist moduna alır.",
          "- **Akıllı Yedek Profil (Smart Failover):** Bağlantı açıkken hedef adresinizi belirli aralıklarla yoklar; ISS kuralı değişir ve bağlantı düşerse yedek profil zincirinizdeki çalışan ilk profile otomatik geçer.",
          "- **Tek Tık 'Discord Update Failed' Teşhis & Onarım:** `discord.com`, `updates.discord.com`, `gateway.discord.gg` ve `cdn.discordapp.com` uç noktalarını paralel test eder; DNS önbelleğini temizler, çakışan süreçleri kapatır ve çalışan profili otomatik aktif eder.",
          "- **Blacklist `.txt` İçe/Dışa Aktarım & Uzak HTTPS Liste Senkronizasyonu:** Domain listenizi `.txt` olarak yedekleyin, dışarıdan alın veya herkese açık HTTPS listelerinden tek tıkla birleştirip güncelleyin.",
          "- **Kompakt Mini-Widget Modu:** Başlık çubuğundan tek tıkla açılan, her zaman üstte sabitlenebilen (`Always-on-Top`) `360×192` monokrom mini pencere.",
        ].join("\n"),
    publishedAt: "2026-12-06T21:00:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.8`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.7",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.0.7 — Universal DPI Profiles, DNS Speed Benchmark & ISP Advisor"
      : "peepDPI v1.0.7 — DNS Hız Testi, İSS Algılama & Tam TR/EN Dil Desteği",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **7 Universal Global DPI Profiles:** Ships with worldwide presets (`-9 + Built-in DNS`, `-9 System DNS / DoH-friendly`, `-5 Balanced`, `-e 2 --native-frag` SNI split, `-9 --wrong-checksum`, `-5 --set-ttl 5`, and `-1 Safe Minimal`) plus the Custom Profile Builder.",
          "- **DNS Speed Benchmark:** Concurrently benchmarks Cloudflare, Google, AdGuard, Quad9, and Yandex DNS resolvers over UDP and applies the fastest server to Windows 11 DoH, Adapter DNS, or Built-in DNS in one click.",
          "- **On-Demand ISP Detection & Smart Profile Advisor:** Zero-telemetry, strictly user-triggered ISP/ASN lookup that recommends the ideal starting profile for your network.",
          "- **Full English & Turkish Localization (EN / TR / System):** Native bilingual interface defaulting to English with instant switching from the titlebar or Settings → Appearance & Language.",
          "- **Complete Windows Desktop Suite:** Windows 11 native DoH manager, multi-target profile benchmarking, domain Blacklist (`--blacklist`), sleep/network auto-recovery, customizable global hotkey (`Ctrl+Alt+P`), JSON backup/restore, and 5-step Emergency Network Recovery.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **DNS Hız Testi (DNS Benchmark):** Cloudflare, Yandex (Port 1253 & 53), Google, AdGuard ve Quad9 sunucularını paralel ölçer; en düşük gecikmeli DNS'i tek tıkla Windows 11 DoH, Adaptör DNS veya Dahili DNS olarak uygulamanızı sağlar.",
          "- **İSS Algılama & Akıllı Profil Önerisi:** Sıfır telemetri ilkesiyle yalnızca tıkladığınızda İSS'nizi (Türk Telekom, Superonline, TurkNet, Vodafone, Kablonet vb.) algılar ve hattınız için en ideal başlangıç profilini tek tıkla seçmenizi sağlar.",
          "- **Tam Türkçe & İngilizce (TR / EN / Sistem) Dil Desteği:** Windows sistem dilini otomatik algılar; başlık çubuğundan veya Ayarlar → Görünüm & Dil altından anında Türkçe / English geçişi sunar (Microsoft Store `en-US` listelemesiyle tam uyumlu).",
          "- **peepDPI GitHub Organizasyonu, Microsoft Store MSIX & WinGet Altyapısı:** Proje `peepDPI/peepDPI-Turkey` ve `peepDPI/peepDPI-Global` olarak ayrıldı; `--features store` MSIX paketi ve resmi WinGet manifestleri eklendi.",
        ].join("\n"),
    publishedAt: IS_GLOBAL_EDITION ? "2026-12-03T07:45:00Z" : "2026-12-03T07:30:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.7`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.6",
    name: "peepDPI v1.0.6 — Uyku/Ağ Otomatik Yenileme, Ayar Yedekleme & Pencere Konumu Hatırlama",
    body: [
      "### Yenilikler",
      "- **Uyku Modu & Ağ Değişikliğinde Otomatik Yenileme:** Bilgisayar uykudan uyandığında veya Wi-Fi/Ethernet ağı değiştiğinde donabilen WinDivert motorunu ek işlem veya paket harcamadan otomatik algılayıp tazeler.",
      "- **Ayarları Yedekle / Geri Yükle (JSON) & Fabrika Sıfırlama:** Tüm özel profilleri, Blacklist listenizi, DNS ve global kısayol tercihlerinizi tek `.json` dosyasıyla dışa/içe aktarabilir ve tek tıkla varsayılana sıfırlayabilirsiniz.",
      "- **Pencere Boyutu & Konumunu Hatırlama:** peepDPI son pencere boyutunuzu, ekran konumunuzu ve tam ekran durumunu kalıcı olarak hatırlar; çıkarılan ikinci monitörlerde otomatik ortalar.",
      "- **Güncel Arayüz Ekran Görüntüleri:** README ve dokümantasyon yeni DoH, Çoklu Hedef Test, İlk Kurulum Sihirbazı, Sürüm Notları ve Otomasyon/Kısayol ekran görüntüleriyle yenilendi.",
    ].join("\n"),
    publishedAt: "2026-12-02T19:30:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.6`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.5",
    name: "peepDPI v1.0.5 — Global Kısayol Tuşu, Masaüstü Bildirimleri & Yeni Sürüm Notları",
    body: [
      "### Yenilikler",
      "- **Özelleştirilebilir Global Kısayol Tuşu:** Varsayılan `Ctrl+Alt+P` veya Ayarlar'dan tanımladığınız herhangi bir tuş kombinasyonuyla pencere arka planda ya da sistem tepsisindeyken tek hamlede bağlanıp bağlantıyı kesebilirsiniz.",
      "- **İsteğe Bağlı Yerel Windows Bildirimleri:** Watchdog otomatik toparlama, bağlantı kopması/kısayol geçişi ve yeni sürüm bulunduğunda ayrı ayrı açılıp kapatılabilen Windows masaüstü bildirimleri + tek tıkla test bildirimi eklendi.",
      "- **Temiz ve Katlanabilir Sürüm Notları Görüntüleyicisi:** Uygulama içi Güncelleme Notları ekranı gereksiz ham markdown ve hash bloklarını ayıklayarak en güncel sürümü öne çıkaran, geçmiş sürümleri katlanabilir kartlarla sunan düzenli bir görünüme kavuştu.",
      "- **Kesintiye Dayanıklı Güncelleme Denetimi:** Güncelleyici `/releases/latest` ve `/releases` uçlarını paralel birleştirerek GitHub indeks gecikmelerinden etkilenmez.",
    ].join("\n"),
    publishedAt: "2026-12-02T18:30:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.5`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.4",
    name: "peepDPI v1.0.4 — Şifreli DNS (DoH), İlk Kurulum Sihirbazı, Acil Kurtarma & Dinamik Tepsi İkonu",
    body: [
      "### Yenilikler",
      "- **Windows 11 Şifreli DNS (DNS-over-HTTPS) Desteği:** Adaptör DNS sayfasında Cloudflare, Google, AdGuard ve Quad9 için tek tıkla yerleşik Windows DoH şifrelemesi ve aktif DoH durum rozeti eklendi.",
      "- **Çoklu Hedef & Özel Profil Destekli Akıllı Test:** Otomatik Profil Testi artık birden fazla siteyi (Discord, Roblox, Pastebin, YouTube, GitHub veya özel adresler) paralel yoklayıp özel profillerinizi de dahil ederek en yüksek skorlu profili bulur.",
      "- **3 Adımlı İlk Kurulum Sihirbazı:** Yeni kurulumlarda ortam kontrolü, çoklu hedef profil testi ve isteğe bağlı başlangıç/DoH ayarlarıyla 1 dakikada bağlantı rehberi (Ayarlar'dan istenildiği zaman tekrar açılabilir).",
      "- **Windows Defender Dışlama Yardımcısı & Tek Tıkla Acil Ağ Kurtarma:** Tanı ekranına kullanıcı onaylı Defender klasör dışlama yönetimi ve Anlık Mod + Servis + WinDivert + DoH + Adaptör DNS + Önbelleği sıfırlayan 5 adımlı kurtarma aracı eklendi.",
      "- **Dinamik Sistem Tepsisi İkonu:** Sistem tepsisi ikonu bağlı, pasif ve test durumlarına göre monokrom durum rozetiyle canlı olarak değişir.",
    ].join("\n"),
    publishedAt: "2026-12-02T17:15:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.4`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.3",
    name: "peepDPI v1.0.3 — Telemetrisiz Hata Bildir Menüsü, Güvenlik Politikası & Wiki",
    body: [
      "### Yenilikler",
      "- **Telemetrisiz Uygulama İçi Hata Bildir Menüsü:** Sıfır telemetri ilkesiyle çalışır; sistemdeki güncel hata ve tanı bulgularına göre kategori, başlık ve açıklamayı otomatik doldurur.",
      "- **İsteğe Bağlı Maskelenmiş Log & Tanı Ekleri:** Sistem tanı özeti ve hata logları varsayılan olarak kapalıdır; yalnızca siz isterseniz eklenir ve yerel kullanıcı yolları (`C:\\Users\\<USER>`) otomatik gizlenir.",
      "- **İmzalı GitHub Issues Koruması:** GitHub Issues artık yalnızca peepDPI içindeki **Hata Bildir** menüsünden gelen doğrulanmış raporları kabul eder.",
      "- **Güvenlik Politikası ve Wiki Rehberi:** Depoya Türkçe `SECURITY.md`, Özel Güvenlik Bildirimi ve kapsamlı Wiki belgeleri eklendi.",
    ].join("\n"),
    publishedAt: "2026-12-02T17:40:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.3`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.2",
    name: "peepDPI v1.0.2 — Sekmeli Arayüz, Logolu Kurulum & Otomatik Güncelleme",
    body: [
      "### Yenilikler",
      "- **Sekmeli Ayarlar & Profiller Arayüzü:** `Ayarlar` (Görünüm, Başlangıç & Watchdog, Genel & Test, Güncelleme & Hakkında) ve `Profiller, Özel Parametreler & DNS` (Hazır Profiller, Özel Parametreler, Blacklist, Dahili DNS) sayfaları kendi içinde düzenli alt sekmelere bölündü.",
      "- **Logolu Kurulum Sihirbazı (NSIS):** Kurulum ve kaldırma dosyası ikonu, yan banner (`sidebar.bmp`) ve üst başlık (`header.bmp`) monokrom peepDPI logosuyla güncellendi.",
      "- **Otomatik Güncelleme & Yeniden Başlatma:** Uygulama içi güncellemeler artık ayarlarınızı ve profillerinizi koruyarak sessizce kurulur ve kurulum biter bitmez peepDPI'yı otomatik olarak yeniden başlatır.",
    ].join("\n"),
    publishedAt: "2026-12-02T17:15:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.2`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.1",
    name: "peepDPI v1.0.1 — Blacklist, Özel Profiller, Watchdog & Özel Başlık Çubuğu",
    body: [
      "### Yeni Özellikler",
      "- **Domain Listesi / Blacklist (`--blacklist`):** Yalnızca seçili sitelerde DPI atlatma desteği; hazır Discord, Roblox ve Pastebin & Medya paketleri + özel domain ekleme.",
      "- **Özel Profil Oluşturucu:** 7 hazır profile ek olarak kendi parametrelerinizle özel profiller oluşturup düzenleyebilir ve silebilirsiniz.",
      "- **Windows Başlangıcında UAC'siz Otomatik Başlatma & Watchdog:** Görev Zamanlayıcı ile tepside sessiz başlangıç, açılışta otomatik bağlanma ve motor beklenmedik kapanırsa otomatik toparlama (Watchdog).",
      "- **Özel Siyah-Beyaz Başlık Çubuğu (Custom Titlebar):** Açık ve Koyu temayla baştan sona uyumlu çerçevesiz pencere çubuğu.",
      "- **Gelişmiş Sistem Tepsisi Menüsü:** Sağ tık menüsünden anlık durum takibi ve pencereyi açmadan hızlı profil değiştirme.",
      "- **SHA-256 Doğrulamalı Güncelleme:** İndirilen güncelleme kurulumları artık `SHA256SUMS.txt` ile otomatik bütünlük doğrulamasından geçer.",
    ].join("\n"),
    publishedAt: "2026-12-02T16:30:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.1`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.0.0",
    name: "peepDPI v1.0.0 — İlk Kararlı Sürüm",
    body: [
      "### Öne Çıkan Özellikler",
      "- **Siyah & Beyaz Monokrom Tasarım:** Açık Mod, Koyu Mod ve Windows Sistem Teması desteği.",
      "- **7 Hazır Türkiye & Superonline Profili** ve hızlı DNS yönlendirme seçicisi.",
      "- **Anlık Mod + Sistem Tepsisi** ve kalıcı Windows Servisi yönetimi.",
      "- **Otomatik Profil Testi**, Adaptör DNS Değiştirici, Sistem Tanı ve Canlı GitHub Releases Güncelleyici.",
    ].join("\n"),
    publishedAt: "2026-12-02T13:20:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.0.0`,
    prerelease: false,
    assets: [],
  },
];

// The Global edition was first released as v1.0.7; older tags exist only in the Turkey repository.
const GLOBAL_FIRST_TAG = "v1.0.7";

export const FALLBACK_RELEASES: GithubRelease[] = IS_GLOBAL_EDITION
  ? ALL_RELEASES.slice(0, ALL_RELEASES.findIndex((release) => release.tagName === GLOBAL_FIRST_TAG) + 1)
  : ALL_RELEASES;

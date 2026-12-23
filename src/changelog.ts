import type { GithubRelease } from "./types";

export const APP_VERSION = "1.3.1";
export const IS_GLOBAL_EDITION = import.meta.env.VITE_EDITION === "global";
export const GITHUB_REPO_SLUG = IS_GLOBAL_EDITION
  ? "peepDPI/peepDPI-Global"
  : "peepDPI/peepDPI-Turkey";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;

// Newest first. When adding a release, insert its entry at the top of this list.
const ALL_RELEASES: GithubRelease[] = [
  {
    tagName: "v1.3.1",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.3.1 — Apply Changed Settings in One Click"
      : "peepDPI v1.3.1 — Değişen Ayarları Tek Tıkla Uygulama",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **A notice and an \"Apply\" button for changed settings:** when you change the DNS, the blacklist or the custom profile you use while connected, the Dashboard shows \"Settings changed\". The \"Apply\" button restarts your connection with the new settings in a few seconds.",
          "- **If you installed a service before:** reinstall it once with \"Reinstall With Selected Profile\" so the \"Settings changed\" notice works for the service too.",
          "",
          "### Bug Fixes",
          "- **The tray menu shows the service correctly:** when you changed a setting while the service was running, the tray menu could say \"Disconnected\". Now it shows that the service is running.",
          "- **Stop the service from the tray:** while the service was running, the tray button stopped it and started Instant Mode. Now it says \"Stop Windows Service\" and only stops the service.",
          "- **The hotkey turns off whatever is connected:** if the service is running, the hotkey stops it even when Instant Mode is selected. If the service cannot be stopped or started, peepDPI tells you.",
          "- **Network and app rules leave your service alone:** with Instant Mode selected, these rules could shut down a running service. Now your service keeps running.",
          "- **A profile picked in the tray goes into the service:** when you pick a profile in the tray menu while the service is running, the service restarts with it. The title bar and the mini window also show the profile the service runs.",
          "",
          "Your settings, profiles, blacklist and installed service stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Değişen ayarlar için uyarı ve \"Uygula\" düğmesi:** Bağlıyken DNS'i, Site Listesi'ni veya kullandığınız özel profili değiştirdiğinizde Kontrol Paneli'nde \"Ayarlar değişti\" uyarısı çıkar. \"Uygula\" düğmesi bağlantınızı birkaç saniye içinde yeni ayarlarla yeniden başlatır.",
          "- **Önceden servis kurduysanız:** Servis için de \"Ayarlar değişti\" uyarısını görmek isterseniz servisi bir kez \"Seçili Profille Yeniden Kur\" düğmesiyle yeniden kurun.",
          "",
          "### Hata Düzeltmeleri",
          "- **Tepsi menüsü servisi doğru gösterir:** Servis çalışırken bir ayarı değiştirdiğinizde tepsi menüsü \"Bağlı Değil\" diyebiliyordu. Artık servisin çalıştığını gösterir.",
          "- **Tepsiden servisi durdurabilirsiniz:** Servis çalışırken tepsideki düğme servisi durdurup Anlık Mod'u başlatıyordu. Artık \"Windows Servisini Durdur\" yazar ve yalnızca servisi durdurur.",
          "- **Kısayol tuşu çalışan bağlantıyı kapatır:** Anlık Mod seçili olsa bile servis çalışıyorsa kısayol tuşu servisi durdurur. Servis durdurulamaz veya başlatılamazsa bunu bildirir.",
          "- **Ağ ve uygulama kuralları servisinize dokunmaz:** Bu kurallar, Anlık Mod seçiliyken çalışan servisi kapatabiliyordu. Artık servisiniz çalışmaya devam eder.",
          "- **Tepsiden seçtiğiniz profil servise uygulanır:** Servis çalışırken tepsi menüsünden bir profil seçtiğinizde servis o profille yeniden başlar. Pencerenin başlığı ve mini pencere de serviste kurulu profili gösterir.",
          "",
          "Ayarlarınız, profilleriniz, Site Listeniz ve kurulu servisiniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-23T23:19:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.3.1`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.3.0",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.3.0 — zapret as a Windows Service"
      : "peepDPI v1.3.0 — zapret Windows Servisi",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **zapret now runs as a Windows service:** you can install zapret and zapret2 profiles as a Windows service too. A second service (\"peepDPI-DNS\") is installed next to it for DNS redirection.",
          "- **A crashed service restarts on its own:** if the service's engine closes unexpectedly, Windows starts it again within a few seconds. It is not restarted when you stop the service yourself.",
          "- **The service's profile is shown on the main screen:** in service mode, the \"Profile in the service\" line shows which profile the service runs.",
          "- **zapret suggestion for your ISP:** the \"Profile Suggestion for Your ISP\" card also shows a zapret profile to try if the GoodbyeDPI profiles don't open your connection, and tells you whether it was tested on your ISP.",
          "- **Discord repair knows the zapret service:** the repair leaves a working zapret service alone. Even when the profile it finds is a zapret one, you can put it into the service with \"Apply to Service\".",
          "- **If you installed a service before:** reinstall it once with \"Reinstall With Selected Profile\" so it restarts on its own and shows its profile name.",
          "",
          "### Bug Fixes",
          "- **Your service is no longer stopped at startup:** with \"Auto-Connect on Application Launch\" or \"Auto-Start in System Tray at Windows Sign-In\" turned on, peepDPI stopped a running service and started Instant Mode when it opened. Now your service keeps running.",
          "- **Uninstalling leaves nothing behind:** when you uninstall peepDPI, the Windows services it installed, its WinDivert driver entry and its files in the ProgramData folder are removed too. A GoodbyeDPI service or driver entry that belongs to another program is left alone.",
          "",
          "Your settings, profiles, blacklist and installed service stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **zapret artık Windows servisi olarak çalışır:** zapret ve zapret2 profillerini de Windows servisi olarak kurabilirsiniz. DNS yönlendirmesi için yanına ikinci bir servis (\"peepDPI-DNS\") kurulur.",
          "- **Çöken servis kendiliğinden yeniden başlar:** Servisin motoru beklenmedik şekilde kapanırsa Windows onu birkaç saniye içinde yeniden başlatır. Servisi kendiniz durdurduğunuzda yeniden başlatılmaz.",
          "- **Serviste kurulu profil ana ekranda görünür:** Servis modunda \"Serviste kurulu profil\" satırı, servisin hangi profille çalıştığını gösterir.",
          "- **İnternet sağlayıcınıza göre zapret önerisi:** \"İnternet Sağlayıcınıza Göre Profil Önerisi\" kartı, GoodbyeDPI profilleri bağlantınızı açmazsa denenecek zapret profilini de gösterir ve bu profilin sağlayıcınızda denenip denenmediğini belirtir.",
          "- **Discord onarımı zapret servisini tanır:** Onarım, sorunsuz çalışan bir zapret servisine dokunmaz. Bulduğu profil zapret olsa bile \"Servise Uygula\" ile servise uygulayabilirsiniz.",
          "- **Önceden servis kurduysanız:** Yeniden başlama ve profil adının görünmesi için servisi bir kez \"Seçili Profille Yeniden Kur\" düğmesiyle yeniden kurun.",
          "",
          "### Hata Düzeltmeleri",
          "- **Servisiniz açılışta durdurulmaz:** \"Uygulama Açılışında Otomatik Bağlan\" veya \"Windows Açılınca Tepside Otomatik Başlat\" açıkken peepDPI açılırken çalışan servisi durdurup Anlık Mod'u başlatıyordu. Artık servisiniz çalışmaya devam eder.",
          "- **Kaldırma iz bırakmaz:** peepDPI'ı kaldırdığınızda kurduğu Windows servisleri, WinDivert sürücü kaydı ve ProgramData klasöründeki dosyaları da silinir. Başka bir programa ait GoodbyeDPI servisine veya sürücü kaydına dokunulmaz.",
          "",
          "Ayarlarınız, profilleriniz, Site Listeniz ve kurulu servisiniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-21T22:30:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.3.0`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.2.4",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.4 — Safer Profile Switching"
      : "peepDPI v1.2.4 — Daha Güvenli Profil Geçişi",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Put the repaired profile into the service:** if you use the Windows service, the Discord repair offers to apply the profile it found to the service with one click, so the same profile runs when your PC starts. zapret profiles can't run as a service, so in that case it explains what to do.",
          "",
          "### Bug Fixes",
          "- **Backup profile switching now sticks:** right after switching to a backup profile, the app could sometimes start the old profile again. Now it stays on the working profile it found.",
          "- **Your connection no longer drops for nothing:** if the blacklist file couldn't be saved, changing profiles or switching to a backup profile could leave you disconnected. Now your current connection stays on when that happens.",
          "- **False warning removed:** System Check warned about \"Multiple DPI processes active\" while zapret was running. Now it only warns about a real conflict.",
          "- **English interface completed:** missing translations in the live logs were added, and profile names in the tray menu follow the app language.",
          "",
          "Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Onarılan profili servise uygulayın:** Windows servisi kullanıyorsanız Discord onarımı, bulduğu profili tek tıkla servise de uygulamayı önerir. Böylece bilgisayarınız açıldığında da aynı profil çalışır. zapret profilleri servis olarak çalışmadığı için bu durumda ne yapmanız gerektiği açıklanır.",
          "",
          "### Hata Düzeltmeleri",
          "- **Yedek profile geçiş artık kalıcı:** Yedek profile geçildikten hemen sonra uygulama bazen eski profili geri açabiliyordu. Artık bulunan çalışan profilde kalır.",
          "- **Bağlantınız boşuna kapanmaz:** Site Listesi dosyası yazılamadığında profil değiştirmek ya da yedek profile geçmek bağlantınızı kapalı bırakabiliyordu. Artık böyle bir sorunda mevcut bağlantınız açık kalır.",
          "- **Yanlış uyarı kalktı:** Sistem Kontrolü, zapret çalışırken \"Birden fazla DPI süreci aktif\" uyarısı veriyordu. Artık yalnızca gerçek bir çakışma olduğunda uyarır.",
          "- **İngilizce arayüz tamamlandı:** Canlı loglardaki eksik çeviriler eklendi, başlıklardaki hatalı \"İ\" harfi düzeltildi ve tepsi menüsündeki profil adları uygulamanın diline uyar.",
          "",
          "Ayarlarınız, profilleriniz ve Site Listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-18T20:16:51Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.4`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.2.3",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.3 — Your Connection Comes Back"
      : "peepDPI v1.2.3 — Bağlantınız Geri Geliyor",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Discord repair also tries zapret:** if the GoodbyeDPI profiles can't open Discord, it also tries \"zapret — Fake + Auto TTL\" and \"zapret — Fake + TTL 5\".",
          "- **Clearer test results:** the Auto Benchmark now shows the real number of profiles, and tells profiles that opened all the sites you picked from those that opened only some.",
          "",
          "### Bug Fixes",
          "- **Your connection comes back after a test:** the Auto Benchmark stopped your running connection or the Windows service and left it off when it finished. Now your previous connection starts again when the test ends or when you stop it, and you get a notification if it can't.",
          "- **Discord repair no longer turns off a working service:** the repair could stop the Windows service even when Discord was opening fine. Now it leaves a healthy service alone, and brings your previous connection back if the repair does not help.",
          "- **Errors in English:** error messages, repair steps and test details could still appear in Turkish in the English interface. They are now in English.",
          "",
          "Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Discord onarımı zapret'i de dener:** GoodbyeDPI profilleri Discord'u açamazsa \"zapret — Sahte Paket + Otomatik TTL\" ve \"zapret — Sahte Paket + TTL 5\" profilleri de denenir.",
          "- **Daha net test sonuçları:** Otomatik Test artık gerçek profil sayısını gösterir ve seçtiğiniz sitelerin hepsini açan profilleri, yalnızca bir kısmını açanlardan ayırır.",
          "",
          "### Hata Düzeltmeleri",
          "- **Testten sonra bağlantınız geri açılır:** Otomatik Test, çalışan bağlantınızı ya da Windows servisini durduruyor ve bitince kapalı bırakıyordu. Artık test bittiğinde ya da siz durdurduğunuzda önceki bağlantınız yeniden açılır; açılamazsa bildirim alırsınız.",
          "- **Discord onarımı çalışan servisi kapatmaz:** Onarım, Discord açılıyorken bile Windows servisini durdurabiliyordu. Artık sağlam çalışan servise dokunmaz; onarım sonuç vermezse önceki bağlantınızı geri açar.",
          "- **İngilizce arayüzde İngilizce hatalar:** Uygulamayı İngilizce kullananlar hata mesajlarını, onarım adımlarını ve test ayrıntılarını artık Türkçe değil İngilizce görür.",
          "",
          "Ayarlarınız, profilleriniz ve Site Listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-18T19:35:13Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.3`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.2.2",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.2 — No More Leftover Engines"
      : "peepDPI v1.2.2 — Motorlar Artık Arkada Kalmıyor",
    body: IS_GLOBAL_EDITION
      ? [
          "### Bug Fixes",
          "- **Engines close together with peepDPI:** when peepDPI ended unexpectedly (a crash, ending it in Task Manager, or signing out), the GoodbyeDPI and zapret engines could keep running in the background. Now Windows closes them however peepDPI ends.",
          "- **Leftover engines are cleaned up:** when peepDPI starts and before it connects, it finds and closes engines left over from an earlier session, so two engines never run at once and break Discord or websites. The Windows service and other programs are not affected.",
          "",
          "Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Hata Düzeltmeleri",
          "- **Bağlantı motorları uygulamayla birlikte kapanır:** peepDPI beklenmedik şekilde kapandığında (çökme, Görev Yöneticisi'nden sonlandırma ya da oturum kapatılırken) GoodbyeDPI ve zapret motorları arkada çalışmaya devam edebiliyordu. Artık peepDPI nasıl kapanırsa kapansın Windows bu motorları da kapatır.",
          "- **Arkada kalan motorlar temizlenir:** peepDPI açılırken ve bağlanmadan önce, önceki bir oturumdan kalmış motorları bulup kapatır. Böylece aynı anda iki motor çalışıp Discord'da ya da sitelerde bağlantı sorunlarına yol açmaz. Windows servisi ve başka programlar bundan etkilenmez.",
          "",
          "Ayarlarınız, profilleriniz ve Site Listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-16T21:38:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.2`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.2.1",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.2.1 — Clearer Wording"
      : "peepDPI v1.2.1 — Daha Anlaşılır Metinler",
    body: IS_GLOBAL_EDITION
      ? [
          "### What's New",
          "- **Clearer wording:** every description, button and message in the app was reviewed. Technical terms were simplified, and each feature now has the same name everywhere.",
          "- **Only stable versions in Release Notes:** beta versions no longer appear in this list.",
          "",
          "### Bug Fixes",
          "- **Correct pointers:** Discord repair and the voice chat test now point to the Adapter DNS screen instead of a tab that does not exist. For voice chat problems they suggest the \"zapret — Fake + Auto TTL\" profile, which made Discord voice work in our test.",
          "- **Tray menu and notifications in your language:** the system tray menu and Windows notifications now follow the app language. Before, they were always in Turkish.",
          "",
          "Nothing changes in how peepDPI connects. Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Daha anlaşılır metinler:** Uygulamadaki açıklamalar, düğmeler ve uyarılar baştan sona gözden geçirildi. Teknik terimler sadeleştirildi ve her özellik her yerde aynı adla geçiyor; örneğin \"Blacklist\" artık \"Site Listesi\" adıyla görünüyor.",
          "- **Güncelleme Notları'nda yalnızca kararlı sürümler:** Beta sürümler artık bu listede görünmüyor.",
          "",
          "### Hata Düzeltmeleri",
          "- **Doğru yönlendirmeler:** Discord onarımı ve sesli sohbet testi artık var olmayan bir sekme yerine Adaptör DNS ekranını gösteriyor. Sesli sohbet sorunlarında, testimizde Discord sesini çalıştıran \"zapret — Sahte Paket + Otomatik TTL\" profilini öneriyor.",
          "- **Sistem tepsisi ve bildirimler seçtiğiniz dilde:** Tepsi menüsü ve Windows bildirimleri artık uygulama diline göre Türkçe ya da İngilizce görünüyor.",
          "",
          "peepDPI'ın bağlanma şeklinde hiçbir değişiklik yoktur. Ayarlarınız, profilleriniz ve Site Listeniz olduğu gibi korunur.",
        ].join("\n"),
    publishedAt: "2026-12-17T09:00:00Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.1`,
    prerelease: false,
    assets: [],
  },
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
          "zapret profillerini şimdiye kadar tek bir internet sağlayıcısında test edebildik. Hangi profilin sizin sağlayıcınızda çalıştığını GitHub üzerinden bildirirseniz profilleri buna göre geliştireceğiz.",
        ].join("\n"),
    publishedAt: "2026-12-16T19:35:22Z",
    htmlUrl: `${GITHUB_RELEASES_URL}/tag/v1.2.0`,
    prerelease: false,
    assets: [],
  },
  {
    tagName: "v1.1.2",
    name: IS_GLOBAL_EDITION
      ? "peepDPI Global v1.1.2 — Safer Links"
      : "peepDPI v1.1.2 — Daha Güvenli Bağlantılar",
    body: IS_GLOBAL_EDITION
      ? [
          "### Bug Fixes",
          "- **Safer link opening:** links you open from inside peepDPI (Release Notes, download links, Report a Bug and similar) now open only if the address really points to an official peepDPI page: peepDPI's pages on GitHub or peepdpi.com. Links that look like the official address but lead to a different site are not opened.",
          "",
          "Nothing changes in how peepDPI connects. Your settings, profiles and blacklist stay exactly as they were.",
        ].join("\n")
      : [
          "### Hata Düzeltmeleri",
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
          "### What's New",
          "- **Rich System Tray & Close Behavior (`Tray / Ask / Exit`):** Left-clicking the tray icon now toggles show/hide; the tray menu gains Mini-Widget toggle, Quick Connectivity Probe, and live network name. Choose between Minimize to Tray, Always Ask, or Exit on close.",
          "- **Discord Voice (RTC) Diagnostics & Browser QUIC (HTTP/3) Policy Manager:** 4-point Voice/RTC check (Voice Gateway, Media, EU Voice DNS, and real RFC 5389 UDP STUN probe) plus 1-click reversible `QuicAllowed = 0` policy management for Chrome, Edge, Brave, Opera, and Vivaldi.",
          "- **Live Connection Health Monitor & Monochrome Ping Sparkline:** Real-time latency sparkline on the Dashboard showing last ping, average latency, uptime rate, drop counter, and daily protection time.",
          "- **Upgraded Blacklist:** 5 new ready-made domain packs (Steam & Epic, YouTube & Twitch, Spotify, Telegram, Reddit), instant domain search filter, 1-click per-domain connectivity test, and scheduled automatic remote list refresh (Daily / Weekly).",
          "",
          "### Bug Fixes",
          "- **Native Single-Instance Lock & Ghost Tray Fix:** Launching peepDPI again while minimized to the system tray no longer spawns duplicate copies or stacks multiple tray icons — it instantly wakes and focuses the running window and cleans up the tray icon on exit.",
        ].join("\n")
      : [
          "### Yenilikler",
          "- **Zengin Sistem Tepsisi & Kapanış Davranışı (`Tepsi / Her Zaman Sor / Kapat`):** Tepsi ikonuna sol tık pencereyi açıp gizler; sağ tık menüsüne Mini-Widget geçişi, Hızlı Bağlantı Testi ve aktif ağ adı eklendi. Pencere kapanış davranışını 3 seçenekten belirleyebilirsiniz.",
          "- **Discord Ses (RTC) Teşhisi & Tarayıcı QUIC (HTTP/3) Optimizasyonu:** Voice Gateway, Media, Ses Sunucusu DNS ve gerçek RFC 5389 UDP STUN testiyle 'RTC Bağlanıyor' sorunlarını teşhis eder; Chrome, Edge, Brave, Opera ve Vivaldi için tek tıkla geri alınabilir QUIC kapatma politikası sunar.",
          "- **Canlı Bağlantı Sağlık Monitörü & Monokrom Ping Grafiği:** Kontrol Panelinde son 24 ölçümü gösteren monokrom gecikme sparkline grafiği, ortalama ms, başarı oranı, kopma sayacı ve bugünkü toplam koruma süresi.",
          "- **Gelişmiş Blacklist:** Yeni hazır paketler (Steam & Epic, YouTube & Twitch, Spotify, Telegram, Reddit), domain arama filtresi, tek tık domain testi ve günlük/haftalık otomatik uzak liste eşitleme.",
          "",
          "### Hata Düzeltmeleri",
          "- **Tek Örnek Kilidi (Single-Instance) & Sistem Tepsisi Çoğalma Düzeltmesi:** Uygulama sistem tepsisindeyken kısayoldan tekrar açıldığında artık 2., 3., 4. kopya açılmaz ve tepsi ikonu birikmez; mevcut çalışan pencere anında öne getirilir ve çıkışta hayalet ikon temizlenir.",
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
      "",
      "### Hata Düzeltmeleri",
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

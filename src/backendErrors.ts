// English versions of the error messages the Rust backend returns in Turkish.
// Keep in step with the Err(...) and map_err(...) texts in src-tauri/src.

const EXACT: Record<string, string> = {
  // Connection, service and profiles
  "Anlık modu başlatmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to start Instant Mode.",
  "Windows servisi kurmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to install the Windows Service.",
  "Servisi başlatmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to start the service.",
  "Servisi durdurmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to stop the service.",
  "Servisleri kaldırmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to remove the services.",
  "Başlangıç görevi ayarlamak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to change the startup task.",
  "Otomatik profil testi için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required for the automatic profile test.",
  "Akıllı yedek profil (Failover) için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to switch to a backup profile.",
  "Tek tık Discord onarımı için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required for the Discord repair.",
  "Acil Ağ Kurtarma için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required for Emergency Network Recovery.",
  "Adaptör DNS ayarı değiştirmek için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to change adapter DNS.",
  "Adaptör DNS ayarı sıfırlamak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to reset adapter DNS.",
  "Şifreli DNS (DoH) etkinleştirmek için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to turn on Encrypted DNS (DoH).",
  "Şifreli DNS (DoH) kapatmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to turn off Encrypted DNS (DoH).",
  "Windows Defender dışlama ayarı için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to change Windows Defender exclusions.",
  "Tarayıcı QUIC politikasını değiştirmek için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to change the browser QUIC setting.",
  "Zaten devam eden bir profil testi var.": "A profile test is already running.",
  "Başka bir profil testi veya onarım işlemi şu an devam ediyor.":
    "Another profile test or repair is already running.",
  "Denenebilecek alternatif yedek profil bulunamadı.": "There is no other profile to try.",
  "Hiçbir yedek profil test adresine erişemedi; önceki durum korundu.":
    "No backup profile could open the test site; your previous connection was kept.",
  "goodbyedpi.exe ve WinDivert dosyaları bulunamadı.":
    "goodbyedpi.exe and the WinDivert files were not found.",
  "goodbyedpi.exe veya WinDivert dosyaları bulunamadı.":
    "goodbyedpi.exe or the WinDivert files were not found.",
  "peepDPI çekirdek klasörü (goodbyedpi.exe) bulunamadı.":
    "The peepDPI core folder (goodbyedpi.exe) was not found.",
  "Seçilen profil bulunamadı.": "The selected profile was not found.",
  "Profil bulunamadı.": "Profile not found.",
  "Silinecek özel profil bulunamadı.": "The custom profile to delete was not found.",
  "Profil adı boş olamaz.": "The profile name cannot be empty.",
  "Parametre alanı boş olamaz (ör. -5 --set-ttl 5).":
    "The parameters field cannot be empty (e.g. -5 --set-ttl 5).",
  "Parametrelerde güvenlik nedeniyle tırnak veya kabuk karakterleri (\", &, |, ;, <, >) kullanılamaz.":
    "For security, parameters cannot contain quotes or shell characters (\", &, |, ;, <, >).",
  "En az bir parametre girmelisiniz.": "Enter at least one parameter.",
  "Servis başlatılamadı: zamanında çalışmaya başlamadı.":
    "The service could not be started: it did not start running in time.",

  // Settings backup and app window
  "Yedek dosyası boş.": "The backup file is empty.",
  "Geçersiz peepDPI yedek dosyası formatı. Lütfen geçerli bir JSON yedeği seçin.":
    "This is not a valid peepDPI backup file. Choose a valid JSON backup.",
  "Ana pencere bulunamadı.": "The main window was not found.",
  "Yalnızca Windows desteklenir.": "Only Windows is supported.",

  // DNS and Defender
  "DNS önbelleği temizlenemedi.": "The DNS cache could not be flushed.",
  "Yerleşik Windows DNS-over-HTTPS (DoH) desteği yalnızca Windows 11 (22000+) sürümlerinde kullanılabilir.":
    "Built-in Windows DNS-over-HTTPS (DoH) is only available on Windows 11 (22000+).",
  "Güvenlik doğrulaması başarısız: yalnızca geçerli peepDPI çekirdek klasörü için dışlama yapılabilir.":
    "Security check failed: only the valid peepDPI core folder can be excluded.",

  // Updates and links
  "GitHub API istek limiti aşıldı, biraz sonra tekrar deneyin.":
    "GitHub's request limit was reached. Try again a little later.",
  "Henüz yayımlanmış bir GitHub Release bulunamadı.": "No published GitHub release was found.",
  "Henüz yayımlanmış sürüm bulunamadı.": "No published version was found.",
  "Yalnızca resmi peepDPI GitHub Releases bağlantıları indirilebilir.":
    "Only official peepDPI GitHub Releases links can be downloaded.",
  "Bu sürümde SHA256SUMS.txt bulunamadı; doğrulanamayan güncelleme kurulmaz. Lütfen kurulum dosyasını GitHub Releases sayfasından elle indirip doğrulayın.":
    "This release has no SHA256SUMS.txt, and peepDPI does not install an update it cannot verify. Download and verify the installer yourself from the GitHub Releases page.",
  "Geçersiz SHA256SUMS.txt bağlantı kaynağı.": "The SHA256SUMS.txt link is not from a valid source.",
  "Güncelleme dosyası geçerli bir .exe kurulum paketi değil.":
    "The update file is not a valid .exe installer.",
  "Yalnızca resmi peepDPI bağlantıları açılabilir.": "Only official peepDPI links can be opened.",
  "Tarayıcı açılamadı.": "The browser could not be opened.",

  // Remote site list
  "Güvenlik nedeniyle yalnızca https:// ile başlayan uzak domain listesi adresleri desteklenir.":
    "For security, the site list address must start with https://.",
  "Geçersiz veya yerel ağ adresi; lütfen herkese açık bir HTTPS adresi girin.":
    "Invalid or local network address; enter a public HTTPS address.",
  "Uzak domain listesi 1 MB sınırını aşıyor.": "The remote site list is larger than the 1 MB limit.",
  "İndirilen dosyada geçerli alan adı bulunamadı.":
    "The downloaded file contains no valid site addresses.",

  // Bug report
  "Hata raporu başlığı boş olamaz.": "Bug report title cannot be empty.",
  "Hata raporu açıklaması boş olamaz.": "Bug report description cannot be empty.",
};

/** Messages that end with a variable part (usually the cause reported by Windows). */
const PREFIXES: [string, string][] = [
  ["Görev hatası: ", "Task error: "],
  ["Geçersiz profil ID: ", "Invalid profile ID: "],
  ["Yedek JSON oluşturulamadı: ", "The backup could not be created: "],
  ["DoH durumu okunamadı: ", "Encrypted DNS (DoH) status could not be read: "],
  ["Defender durumu okunamadı: ", "Defender status could not be read: "],
  ["Defender durumu yeniden okunamadı: ", "Defender status could not be read again: "],
  ["Tanı çalıştırılamadı: ", "Diagnostics could not run: "],
  ["Sistem tanısı okunamadı: ", "System diagnostics could not be read: "],
  ["Ağ bilgisi okunamadı: ", "Network information could not be read: "],
  ["Üstte tutma ayarı değiştirilemedi: ", "The always-on-top setting could not be changed: "],
  ["Tarayıcı QUIC durumu okunamadı: ", "Browser QUIC status could not be read: "],
  ["Uygulama yolu alınamadı: ", "The app path could not be read: "],
  ["sc create çalıştırılamadı: ", "sc create could not run: "],
  ["sc start çalıştırılamadı: ", "sc start could not run: "],
  ["sc stop çalıştırılamadı: ", "sc stop could not run: "],
  [
    "Hizmet oluşturulamadı (Yönetici yetkisi gerekir): ",
    "The service could not be created (administrator privileges required): ",
  ],
  ["Hizmet başlatılamadı: ", "The service could not be started: "],
  ["Servis başlatılamadı: ", "The service could not be started: "],
  ["Servis durdurulamadı: ", "The service could not be stopped: "],
  ["Ağ adaptörleri okunamadı: ", "Network adapters could not be read: "],
  ["Adaptör listesi alınamadı: ", "The adapter list could not be read: "],
  ["Adaptör verisi ayrıştırılamadı: ", "Adapter data could not be parsed: "],
  ["Adaptör listesi ayrıştırılamadı: ", "The adapter list could not be parsed: "],
  ["Geçersiz birincil IPv4 adresi: ", "Invalid primary IPv4 address: "],
  ["Geçersiz ikincil IPv4 adresi: ", "Invalid secondary IPv4 address: "],
  ["DNS ayarlanamadı: ", "DNS could not be set: "],
  [
    "DNS değiştirilemedi (Yönetici yetkisi gerekir): ",
    "DNS could not be changed (administrator privileges required): ",
  ],
  ["DNS sıfırlanamadı: ", "DNS could not be reset: "],
  [
    "DNS otomatiğe alınamadı (Yönetici yetkisi gerekir): ",
    "DNS could not be set to automatic (administrator privileges required): ",
  ],
  ["ipconfig /flushdns çalıştırılamadı: ", "ipconfig /flushdns could not run: "],
  ["Görev Zamanlayıcı çalıştırılamadı: ", "Task Scheduler could not run: "],
  [
    "Otomatik başlangıç görevi oluşturulamadı (Yönetici yetkisi gerekir): ",
    "The startup task could not be created (administrator privileges required): ",
  ],
  ["Otomatik başlangıç görevi silinemedi: ", "The startup task could not be removed: "],
  ["Geçersiz DoH sağlayıcısı: ", "Invalid Encrypted DNS (DoH) provider: "],
  ["DoH ayarlanamadı: ", "Encrypted DNS (DoH) could not be set: "],
  [
    "Şifreli DNS (DoH) etkinleştirilemedi (Yönetici yetkisi gerekir): ",
    "Encrypted DNS (DoH) could not be turned on (administrator privileges required): ",
  ],
  ["DoH kapatılamadı: ", "Encrypted DNS (DoH) could not be turned off: "],
  ["DoH şifrelemesi kapatılamadı: ", "Encrypted DNS (DoH) could not be turned off: "],
  ["Windows Defender komutu çalıştırılamadı: ", "The Windows Defender command could not run: "],
  [
    "Windows Defender dışlama güncellenemedi (Kurcalamaya Karşı Koruma veya Yönetici yetkisi kontrol edin): ",
    "The Windows Defender exclusion could not be updated (check Tamper Protection and administrator privileges): ",
  ],
  ["HTTP istemcisi başlatılamadı: ", "The HTTP client could not start: "],
  [
    "İSS bilgisi sorgulanamadı (ağ bağlantınızı kontrol edin): ",
    "Your internet provider could not be looked up (check your connection): ",
  ],
  ["İSS yanıtı okunamadı: ", "The provider lookup response could not be read: "],
  ["İSS yanıtı çözümlenemedi: ", "The provider lookup response could not be parsed: "],
  ["GitHub Releases bağlantısı başarısız: ", "Could not connect to GitHub Releases: "],
  ["Release yanıtı okunamadı: ", "The release response could not be read: "],
  ["Release verisi ayrıştırılamadı: ", "The release data could not be parsed: "],
  ["SHA256SUMS.txt indirilemedi: ", "SHA256SUMS.txt could not be downloaded: "],
  ["SHA256SUMS.txt okunamadı: ", "SHA256SUMS.txt could not be read: "],
  ["Geçici güncelleme klasörü oluşturulamadı: ", "The temporary update folder could not be created: "],
  ["İndirme başlatılamadı: ", "The download could not start: "],
  ["Kurulum dosyası oluşturulamadı: ", "The installer file could not be created: "],
  ["İndirme sırasında bağlantı kesildi: ", "The connection dropped during the download: "],
  ["Dosyaya yazılamadı: ", "The file could not be written: "],
  ["Dosya tamamlanamadı: ", "The file could not be completed: "],
  ["Otomatik güncelleme yardımcısı başlatılamadı: ", "The update helper could not start: "],
  ["Uzak liste indirilemedi: ", "The remote list could not be downloaded: "],
  ["Liste okunurken bağlantı kesildi: ", "The connection dropped while reading the list: "],
  ["Kayıt defteri komutu çalıştırılamadı: ", "The registry command could not run: "],
  ["Blacklist klasörü oluşturulamadı: ", "The site list folder could not be created: "],
  ["Blacklist dosyası yazılamadı: ", "The site list file could not be written: "],
  ["Bildirim gönderilemedi: ", "The notification could not be sent: "],
  ["Windows bildirimi gösterilemedi: ", "The Windows notification could not be shown: "],
  ["Ayar klasörü oluşturulamadı: ", "The settings folder could not be created: "],
  ["Ayarlar serileştirilemedi: ", "The settings could not be prepared for saving: "],
  ["Ayarlar kaydedilemedi: ", "The settings could not be saved: "],
];

type Pattern = [RegExp, (m: RegExpMatchArray) => string];

const PATTERNS: Pattern[] = [
  [/^(\S+\.exe) başlatılamadı: (.+)$/s, (m) => `${m[1]} could not start: ${m[2]}`],
  [
    /^Yönetici yetkisi alınamadı veya UAC penceresi iptal edildi \(kod: (.+)\)\.$/,
    (m) => `Administrator privileges were not granted or the UAC prompt was cancelled (code: ${m[1]}).`,
  ],
  [
    /^(\S+) kaldırılamadı: Yönetici yetkisi gerekli\.$/,
    (m) => `${m[1]} could not be removed: administrator privileges required.`,
  ],
  [
    /^İSS sorgu servisi yanıt vermedi \(HTTP (\d+)\)\.$/,
    (m) => `The provider lookup service did not respond (HTTP ${m[1]}).`,
  ],
  [
    /^SHA256SUMS\.txt içinde (.+) için geçerli bir SHA-256 kaydı yok\. Kurulum güvenlik nedeniyle iptal edildi\.$/,
    (m) => `SHA256SUMS.txt has no valid SHA-256 entry for ${m[1]}. The installation was cancelled for security.`,
  ],
  [
    /^SHA-256 doğrulaması başarısız! .*Beklenen: (.+), Hesaplanan: (.+)\. Kurulum güvenlik nedeniyle iptal edildi\.$/,
    (m) =>
      `SHA-256 verification failed! The file may be damaged or altered. Expected: ${m[1]}, calculated: ${m[2]}. The installation was cancelled for security.`,
  ],
  [
    /^SHA256SUMS\.txt indirilemedi \(HTTP (\d+)\)\. Kurulum güvenlik nedeniyle iptal edildi\.$/,
    (m) => `SHA256SUMS.txt could not be downloaded (HTTP ${m[1]}). The installation was cancelled for security.`,
  ],
  [
    /^GitHub API hata döndürdü \(HTTP (\d+)\)\.$/,
    (m) => `GitHub returned an error (HTTP ${m[1]}).`,
  ],
  [/^İndirme başarısız oldu \(HTTP (\d+)\)\.$/, (m) => `The download failed (HTTP ${m[1]}).`],
  [
    /^Uzak liste sunucusu hata döndürdü \(HTTP (\d+)\)\.$/,
    (m) => `The remote list server returned an error (HTTP ${m[1]}).`,
  ],
  [/^Geçersiz tarayıcı kimliği: (.+)$/, (m) => `Invalid browser ID: ${m[1]}`],
  [
    /^(.+) QUIC politikası yazılamadı \(Yönetici yetkisi gerekir\): (.*)$/s,
    (m) => `The QUIC setting for ${m[1]} could not be changed (administrator privileges required): ${m[2]}`,
  ],
  [
    /^(.+) QUIC politikası kaldırılamadı: (.*)$/s,
    (m) => `The QUIC setting for ${m[1]} could not be removed: ${m[2]}`,
  ],
];

/** Returns the English text of a backend error, or null when it is not a known one. */
export function translateErrorToEnglish(message: string): string | null {
  const exact = EXACT[message];
  if (exact) return exact;
  for (const [turkish, english] of PREFIXES) {
    if (message.startsWith(turkish)) {
      const cause = message.slice(turkish.length);
      return english + (translateErrorToEnglish(cause) ?? cause);
    }
  }
  for (const [pattern, english] of PATTERNS) {
    const m = message.match(pattern);
    if (m) return english(m);
  }
  return null;
}

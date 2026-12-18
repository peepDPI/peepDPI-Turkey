use crate::models::{
    AppSettings, AppStatus, BugReportBuildResult, BugReportSubmission, BugReportSuggestion,
    DiagnosticCheck, DiagnosticsReport, LogEntry, Profile,
};
use crate::updater::{CURRENT_VERSION, REPO_URL};
use chrono::Utc;
use sha2::{Digest, Sha256};

const MAX_URL_LENGTH: usize = 6800;

fn resolve_is_english(override_lang: Option<&str>, settings: &AppSettings) -> bool {
    let raw = override_lang
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(settings.language.as_str());
    match raw.to_ascii_lowercase().as_str() {
        "en" => true,
        "tr" => false,
        _ => cfg!(feature = "global"),
    }
}

pub fn normalize_category(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "connection" => "connection",
        "service" => "service",
        "dns" => "dns",
        "driver" => "driver",
        "updater" => "updater",
        "permission" => "permission",
        "ui" => "ui",
        _ => "other",
    }
}

pub fn category_label(category: &str, is_en: bool) -> &'static str {
    if is_en {
        match normalize_category(category) {
            "connection" => "Connection / DPI Profile",
            "service" => "Windows Service / Process",
            "dns" => "DNS Settings",
            "driver" => "WinDivert / Antivirus",
            "updater" => "Updater",
            "permission" => "Administrator Privileges (UAC)",
            "ui" => "UI / System Tray",
            _ => "Other",
        }
    } else {
        match normalize_category(category) {
            "connection" => "Bağlantı / DPI Profili",
            "service" => "Windows Servisi / Süreç",
            "dns" => "DNS Ayarları",
            "driver" => "WinDivert / Antivirüs",
            "updater" => "Güncelleyici",
            "permission" => "Yönetici Yetkisi (UAC)",
            "ui" => "Arayüz / Sistem Tepsisi",
            _ => "Diğer",
        }
    }
}

pub fn category_prefix(category: &str, is_en: bool) -> &'static str {
    if is_en {
        match normalize_category(category) {
            "connection" => "[Connection]",
            "service" => "[Service]",
            "dns" => "[DNS]",
            "driver" => "[Driver/AV]",
            "updater" => "[Updater]",
            "permission" => "[Privilege]",
            "ui" => "[UI]",
            _ => "[Bug]",
        }
    } else {
        match normalize_category(category) {
            "connection" => "[Bağlantı]",
            "service" => "[Servis]",
            "dns" => "[DNS]",
            "driver" => "[Sürücü/AV]",
            "updater" => "[Güncelleme]",
            "permission" => "[Yetki]",
            "ui" => "[Arayüz]",
            _ => "[Hata]",
        }
    }
}

fn localize_service_state(state_text: &str, is_en: bool) -> String {
    if !is_en {
        return state_text.to_string();
    }
    let lower = state_text.to_lowercase();
    if lower.contains("kurulu değil") || lower.contains("not installed") {
        "Not Installed".into()
    } else if lower.contains("çalışıyor") || lower.contains("running") {
        "Running".into()
    } else if lower.contains("durduruldu") || lower.contains("stopped") {
        "Stopped".into()
    } else if lower.contains("başlatılıyor") || lower.contains("starting") {
        "Starting".into()
    } else if lower.contains("durduruluyor") || lower.contains("stopping") {
        "Stopping".into()
    } else if lower.contains("bilinmiyor") || lower.is_empty() {
        "Unknown".into()
    } else {
        state_text.to_string()
    }
}

fn localize_log_source<'a>(source: &'a str, is_en: bool) -> &'a str {
    if !is_en {
        return source;
    }
    match source {
        "Sistem" => "System",
        "Motor" => "Engine",
        "Yetki" => "Privilege",
        "Servis" => "Service",
        "Kısayol" => "Hotkey",
        "Ayarlar" => "Settings",
        "Bildirim" => "Notification",
        "Profil" => "Profile",
        "Başlangıç" => "Autostart",
        "Bağlantı Testi" => "Probe",
        "Otomatik Test" => "Auto Test",
        "Adaptör DNS" => "Adapter DNS",
        "Şifreli DNS (DoH)" => "Encrypted DNS (DoH)",
        "Acil Kurtarma" => "Recovery",
        "DNS Testi" => "DNS Bench",
        "İSS Algılama" => "ISP Advisor",
        "Güncelleme" => "Updater",
        "Hata Bildir" => "Bug Report",
        "Ağ İzleyici" => "Net Monitor",
        "Tepsi" => "Tray",
        "Anlık Mod" => "Instant Mode",
        "Domain Listesi" => "Blacklist",
        "Ağ Kuralı" => "Network Rule",
        "Pencere" => "Window",
        "Uygulama İzleyici" => "App Watcher",
        "Discord Onarım" => "Discord Repair",
        "Discord Ses (RTC)" => "Discord Voice (RTC)",
        "Tarayıcı QUIC" => "Browser QUIC",
        "Tepsi Testi" => "Tray Test",
        _ => source,
    }
}

fn localize_probe_detail_en(text: &str) -> String {
    text.replace("hedefe erişildi", "sites reached")
        .replace("(kısmi)", "(partial)")
        .replace("· ort.", "· avg")
        .replace("hedefe ulaşılamadı (DPI engeli veya zaman aşımı)", "sites reached (DPI block or timeout)")
        .replace("Zaman aşımı (DPI engeli veya yanıt yok)", "Timeout (DPI block or no response)")
        .replace("Bağlantı reddedildi / TLS el sıkışması engellendi", "Connection refused / TLS handshake blocked")
        .replace("Erişim başarılı", "Reachable")
        .replace("hedef başarılı", "targets reachable")
        .replace(
            "hedefe ulaşıldı (manuel DNS gerekli)",
            "targets reached (manual DNS required)",
        )
        .replace("hedefe ulaşıldı", "targets reached")
        .replace("Ort.", "Avg")
        .replace("Zaman aşımı", "Timeout")
        .replace("Bağlantı reddedildi", "Connection refused")
        .replace("Bağlantı hatası", "Connection error")
        .replace("İptal edildi", "Cancelled")
        .replace("Motor hemen kapandı (kod:", "Engine exited immediately (code:")
}

fn localize_log_message(message: &str, is_en: bool) -> String {
    if !is_en {
        return message.to_string();
    }

    // Exact matches
    match message {
        "Bağlantı durduruldu." => return "Connection stopped.".into(),
        "Önceki oturumdan kalan bağlantı motorları kapatıldı." => {
            return "Connection engines left over from an earlier session were stopped.".into()
        }
        "Anlık modu başlatmak için Yönetici yetkisi gereklidir." => {
            return "Administrator privileges are required to start Instant Mode.".into()
        }
        "Çalışan GoodbyeDPI Windows servisi tespit edildi; çakışmayı önlemek için geçici olarak durduruluyor..." => {
            return "Running GoodbyeDPI Windows Service detected; stopping temporarily to prevent conflicts...".into()
        }
        "Global kısayol kapatıldı." => return "Global hotkey disabled.".into(),
        "Uygulama ayarları kaydedildi." => return "Application settings saved.".into(),
        "Test masaüstü bildirimi Windows bildirim merkezine gönderildi." => {
            return "Test desktop notification sent to Windows Notification Center.".into()
        }
        "Tüm uygulama ayarları fabrika varsayılanlarına sıfırlandı." => {
            return "All application settings reset to factory defaults.".into()
        }
        "Özel profil silindi." => return "Custom profile deleted.".into(),
        "Windows servisi kurmak için Yönetici yetkisi gereklidir." => {
            return "Administrator privileges are required to install the Windows Service.".into()
        }
        "GoodbyeDPI Windows servisi başlatıldı (otomatik başlangıç aktif)." => {
            return "GoodbyeDPI Windows Service started (automatic startup enabled).".into()
        }
        "GoodbyeDPI servisi başlatıldı." => return "GoodbyeDPI service started.".into(),
        "GoodbyeDPI servisi yeniden başlatıldı." => {
            return "GoodbyeDPI service started again.".into()
        }
        "GoodbyeDPI servisi durduruldu." => return "GoodbyeDPI service stopped.".into(),
        "GoodbyeDPI servisi zaten durdurulmuş." => {
            return "GoodbyeDPI service is already stopped.".into()
        }
        "Windows başlangıcında tepside otomatik başlatma (UAC'siz) etkinleştirildi." => {
            return "Automatic tray startup at Windows logon (UAC-free) enabled.".into()
        }
        "Windows başlangıcında otomatik başlatma kapatıldı." => {
            return "Automatic startup at Windows logon disabled.".into()
        }
        "Test doğruluğu için aktif GoodbyeDPI servisi geçici olarak durduruluyor..." => {
            return "Stopping active GoodbyeDPI service temporarily for benchmark accuracy..."
                .into()
        }
        "Otomatik profil testi tamamlandı." => return "Auto profile benchmark completed.".into(),
        "Test iptal ediliyor, mevcut adımın bitmesi bekleniyor..." => {
            return "Cancelling benchmark, waiting for current step to finish...".into()
        }
        "Windows DNS önbelleği temizlendi." => return "Windows DNS cache flushed.".into(),
        "Şifreli DNS (DoH) otomatik yükseltmesi kapatıldı." => {
            return "Encrypted DNS (DoH) auto-upgrade disabled.".into()
        }
        "Tek tıkla Acil Ağ Kurtarma başlatıldı..." => {
            return "One-click Emergency Network Recovery started...".into()
        }
        "Acil Ağ Kurtarma tamamlandı: tüm servisler, WinDivert, adaptör DNS ve önbellek sıfırlandı." => {
            return "Emergency Network Recovery completed: services, WinDivert, adapter DNS, and DNS cache reset.".into()
        }
        "Acil Ağ Kurtarma kısmen tamamlandı; ayrıntılar için kurtarma adımlarını inceleyin." => {
            return "Emergency Network Recovery partially completed; inspect recovery steps for details.".into()
        }
        "Hiçbir DNS sunucusu UDP üzerinden yanıt vermedi." => {
            return "No DNS server responded over UDP.".into()
        }
        "Kullanıcı isteğiyle İSS ve profil önerisi sorgulanıyor..." => {
            return "Querying ISP detection and profile recommendation on user request...".into()
        }
        "Hata raporu ön izleme için GitHub üzerinde açıldı (arka planda telemetri gönderilmedi)." => {
            return "Bug report opened on GitHub for preview (zero background telemetry sent)."
                .into()
        }
        "Global kısayol ile Windows servisi durduruldu." => {
            return "Windows Service stopped via global hotkey.".into()
        }
        "Global kısayol ile Windows servisi başlatıldı." => {
            return "Windows Service started via global hotkey.".into()
        }
        "Global kısayol ile Anlık Mod durduruldu." => {
            return "Instant Mode stopped via global hotkey.".into()
        }
        "Uygulama sistem tepsisine küçültüldü. Tamamen kapatmak için sağ tık > Durdur ve Çıkış." => {
            return "Application minimized to system tray. Right-click tray icon > Stop & Quit to exit completely.".into()
        }
        _ => {}
    }

    if let Some(english) = crate::log_text::to_english(message, localize_probe_detail_en) {
        return english;
    }

    // Dynamic message templates
    if let Some(rest) = message.strip_prefix("peepDPI v") {
        if let Some((ver, tail)) = rest.split_once(" başlatıldı (Mimari: ") {
            if let Some((arch, perm_raw)) = tail.split_once(", Yetki: ") {
                let perm = if perm_raw.contains("Yönetici") {
                    "Administrator"
                } else {
                    "Standard User"
                };
                return format!("peepDPI v{ver} started (Arch: {arch}, Privileges: {perm}).");
            }
        }
        if let Some(ver) =
            rest.strip_suffix(" güncellemesi tamamlandı ve uygulama otomatik olarak yeniden başlatıldı.")
        {
            return format!(
                "peepDPI v{ver} update completed and application restarted automatically."
            );
        }
    }

    for exe in crate::engine::all_exe_names() {
        let Some(tail) = message.strip_prefix(exe) else {
            continue;
        };
        if let Some(rest) = tail.strip_prefix(" süreci sonlandı (çıkış kodu: ") {
            if let Some(code) = rest.strip_suffix(").") {
                let clean_code = if code == "bilinmiyor" { "unknown" } else { code };
                return format!("{exe} process exited (exit code: {clean_code}).");
            }
        }
        if let Some(rest) = tail.strip_prefix(" hemen kapandı (kod: ") {
            if let Some((code, _)) = rest.split_once(").") {
                let clean_code = if code == "bilinmiyor" { "unknown" } else { code };
                return format!(
                    "{exe} exited immediately (code: {clean_code}). Possible WinDivert conflict, invalid arguments, or antivirus interference."
                );
            }
        }
    }

    if let Some(rest) = message.strip_prefix("Başlatılıyor [") {
        return format!("Starting [{rest}");
    }

    if let Some(rest) = message.strip_prefix("Bağlantı aktif — ") {
        let translated = rest.replace(" [Domain Listesi Aktif]", " [Domain List Active]");
        return format!("Connection active — {translated}");
    }

    if let Some(rest) = message.strip_prefix("Önceki bağlantı yeniden açılamadı: ") {
        return format!(
            "The previous connection could not be restored: {}",
            localize_log_message(rest, is_en)
        );
    }

    if let Some(rest) = message.strip_prefix("Global kısayol etkinleştirildi: ") {
        return format!("Global hotkey enabled: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Global kısayol aktif: ") {
        return format!("Global hotkey active: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Özel profil kaydedildi: ") {
        return format!("Custom profile saved: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Aktif profil değiştirildi: ") {
        return format!("Active profile changed: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Hedef test ediliyor: ") {
        return format!("Testing target: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Windows servisi oluşturuldu: ") {
        return format!("Windows Service created: {rest}");
    }
    if let Some(svc) = message.strip_suffix(" servisi durduruldu.") {
        return format!("{svc} service stopped.");
    }
    if let Some(svc) = message.strip_suffix(" servisi kaldırıldı.") {
        return format!("{svc} service removed.");
    }
    if let Some(rest) = message.strip_prefix("Yeni sürüm bulundu: ") {
        return format!("New version available: {}", rest.replace("(mevcut:", "(current:"));
    }
    if let Some(rest) = message.strip_prefix("peepDPI güncel (") {
        return format!("peepDPI is up to date ({rest}");
    }
    if let Some(rest) = message.strip_prefix("Güncelleme indiriliyor: ") {
        return format!("Downloading update: {rest}");
    }
    if let Some(rest) = message.strip_prefix("SHA-256 doğrulaması başarılı (") {
        if let Some((hash, _)) = rest.split_once(").") {
            return format!(
                "SHA-256 verification passed ({hash}). Starting automatic update and restarting application."
            );
        }
    }
    if let Some(rest) = message.strip_prefix("İndirme tamamlandı, otomatik güncelleme başlatılıyor: ")
    {
        return format!("Download complete, starting automatic update: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Windows Defender dışlama listesine eklendi: ") {
        return format!("Added to Windows Defender exclusions: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Windows Defender dışlama listesinden kaldırıldı: ") {
        return format!("Removed from Windows Defender exclusions: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Ayarlar yedekten geri yüklendi (") {
        return format!(
            "Settings restored from backup ({}",
            rest.replace("özel profil", "custom profiles")
                .replace("Blacklist kaydı", "Blacklist entries")
        );
    }
    if let Some(rest) = message.strip_prefix("DNS sunucu gecikme kıyaslaması başlatıldı (") {
        return format!("DNS latency benchmark started ({rest}");
    }
    if let Some(rest) = message.strip_prefix("En hızlı DNS: ") {
        return format!("Fastest DNS: {rest}");
    }
    if let Some(rest) = message.strip_prefix("Algılanan İSS: ") {
        return format!(
            "Detected ISP: {}",
            rest.replace("→ Önerilen profil:", "→ Recommended profile:")
        );
    }
    if let Some(rest) = message.strip_prefix("Motor ") {
        if let Some((n, _)) = rest.split_once(" deneme sonunda kararlı kalamadı") {
            return format!(
                "Engine failed to stabilize after {n} attempts; automatic restart paused."
            );
        }
        if let Some(attempt) = rest
            .strip_prefix("beklenmedik şekilde kapandı — yeniden başlatılıyor (")
            .and_then(|s| s.strip_suffix(")..."))
        {
            return format!("Engine exited unexpectedly — restarting ({attempt})...");
        }
    }
    if let Some(rest) = message.strip_prefix("Sistem uykudan uyandı (") {
        if let Some((secs, _)) = rest.split_once(") — ") {
            return format!(
                "System resumed from sleep ({secs}) — refreshing WinDivert and DPI engine automatically..."
            );
        }
    }
    if let Some(rest) = message.strip_prefix("Ağ değişikliği algılandı (") {
        if let Some((ips, _)) = rest.split_once(") — ") {
            return format!(
                "Network change detected ({}) — refreshing DPI engine automatically...",
                ips.replace("çevrimdışı", "offline")
            );
        }
    }
    if let Some((left, right)) = message.split_once(" -> ") {
        return format!("{left} -> {}", localize_probe_detail_en(right));
    }
    if let Some(rest) = message.strip_prefix('\'') {
        if let Some((adapter, tail)) = rest.split_once("' adaptörü için DNS (") {
            if let Some((dns, _)) = tail.split_once(')') {
                return format!("DNS ({dns}) applied to adapter '{adapter}' and cache flushed.");
            }
        }
        if let Some((adapter, _)) =
            rest.split_once("' adaptörünün DNS ayarı Otomatik (DHCP) olarak sıfırlandı.")
        {
            return format!("Adapter '{adapter}' DNS reset to Automatic (DHCP).");
        }
        if let Some((adapter, tail)) = rest.split_once("' adaptörü için ") {
            if let Some(prov) = tail.strip_suffix(" şifreli DNS (DoH) etkinleştirildi.") {
                return format!("Encrypted DNS (DoH) enabled for '{adapter}': {prov}.");
            }
        }
        if let Some((key, _)) =
            rest.split_once("' başka bir uygulama tarafından kullanılıyor; farklı bir tuş seçin.")
        {
            return format!("'{key}' is already in use by another app; choose a different shortcut.");
        }
        if let Some((key, tail)) = rest.split_once("' kısayolu kaydedilemedi (Windows hata kodu: ") {
            if let Some(code) = tail.strip_suffix(").") {
                return format!("Failed to register hotkey '{key}' (Windows error code: {code}).");
            }
        }
    }
    if let Some((count_part, rest)) = message.split_once(" profil, ") {
        if let Some((target_part, tail)) = rest.split_once(" hedef (") {
            if let Some(urls) = tail.strip_suffix(") üzerinden test ediliyor...") {
                return format!(
                    "Benchmarking {count_part} profiles across {target_part} targets ({urls})..."
                );
            }
        }
    }

    localize_probe_detail_en(message)
}

fn localize_diag_check(check: &DiagnosticCheck, is_en: bool) -> (String, String, String) {
    if !is_en {
        return (
            check.title.clone(),
            sanitize_private_text(&check.summary),
            sanitize_private_text(&check.detail),
        );
    }

    match check.id.as_str() {
        "admin" => {
            if check.status == "ok" {
                (
                    "Administrator Privileges".into(),
                    "Active (Admin)".into(),
                    "Sufficient elevation for WinDivert driver, adapter DNS, and Windows Service management.".into(),
                )
            } else {
                (
                    "Administrator Privileges".into(),
                    "Missing (Standard User)".into(),
                    "WinDivert packet capture and DNS configuration require Administrator privileges.".into(),
                )
            }
        }
        "binaries" => {
            if check.status == "ok" {
                (
                    "Core Engine Binaries".into(),
                    "goodbyedpi.exe and WinDivert drivers verified".into(),
                    sanitize_private_text(&check.detail).replace("Konum:", "Location:"),
                )
            } else {
                (
                    "Core Engine Binaries".into(),
                    "goodbyedpi.exe or WinDivert files missing".into(),
                    "Some required GoodbyeDPI or WinDivert files are missing or quarantined by antivirus.".into(),
                )
            }
        }
        "antivirus" | "kaspersky" => {
            if check.status == "ok" {
                (
                    "Antivirus Compatibility".into(),
                    "No Kaspersky conflict detected".into(),
                    sanitize_private_text(&check.detail)
                        .replace(
                            "Kayıtlı üçüncü parti antivirüs tespit edilmedi",
                            "No registered third-party antivirus detected",
                        )
                        .replace(
                            "Tespit edilen güvenlik yazılımları:",
                            "Detected security software:",
                        )
                        .replace(
                            "Windows Defender false-positive uyarısı verirse uygulama klasörünü dışlamalara ekleyebilirsiniz.",
                            "If Windows Defender flags a false positive, add the application folder to exclusions.",
                        ),
                )
            } else {
                (
                    "Antivirus Compatibility".into(),
                    "Kaspersky detected — may block GoodbyeDPI".into(),
                    "Kaspersky can block WinDivert packet manipulation even when disabled or excluded.".into(),
                )
            }
        }
        "windivert" | "service" => {
            let summary = if check.status == "ok" {
                if check.summary.contains("servisi aktif") {
                    "GoodbyeDPI Windows Service is active".into()
                } else if check.summary.contains("peepDPI bağlı") {
                    "peepDPI is connected, no conflicts".into()
                } else {
                    "No conflicting WinDivert drivers".into()
                }
            } else if check.summary.contains("Birden fazla") {
                "Multiple competing DPI processes active".into()
            } else {
                "WinDivert driver is loaded in memory".into()
            };
            let detail = sanitize_private_text(&check.detail)
                .replace("Çalışan süreçler:", "Running processes:")
                .replace(
                    "Aynı anda birden fazla WinDivert uygulaması çalışması Discord ve tarayıcı bağlantılarını bozabilir.",
                    "Running multiple WinDivert apps simultaneously can disrupt browser and app connections.",
                )
                .replace("Servis yolu:", "Service path:")
                .replace("WinDivert sürücüsü:", "WinDivert driver:")
                .replace("Aktif", "Active")
                .replace("Beklemede", "Standby")
                .replace("Bilinmiyor", "Unknown")
                .replace(
                    "peepDPI bağlıyken bu normaldir. Bağlantı kapalıyken de yüklü kalıyorsa \"Takılı Sürücüyü Temizle\" düğmesini kullanın.",
                    "This is normal while peepDPI is connected. If it stays loaded after disconnecting, use \"Clean Up Driver\".",
                )
                .replace(
                    "Sistem temiz; anlık mod veya Windows servisi sorunsuz başlatılabilir.",
                    "System is clean; Instant Mode or Windows Service can start cleanly.",
                );
            ("WinDivert & Service Status".into(), summary, detail)
        }
        _ => (
            check.title.clone(),
            sanitize_private_text(&check.summary),
            sanitize_private_text(&check.detail),
        ),
    }
}

/// Masks local Windows user profile paths (e.g. `C:\Users\Ali\...` -> `C:\Users\<USER>\...`)
/// so personal usernames are never leaked into a bug report.
pub fn sanitize_private_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let chars: Vec<char> = input.chars().collect();
    let mut i = 0;

    while i < chars.len() {
        // Match `:\Users\` or `:/Users/` case-insensitively
        if i + 8 <= chars.len()
            && chars[i] == ':'
            && (chars[i + 1] == '\\' || chars[i + 1] == '/')
            && chars[i + 2].eq_ignore_ascii_case(&'u')
            && chars[i + 3].eq_ignore_ascii_case(&'s')
            && chars[i + 4].eq_ignore_ascii_case(&'e')
            && chars[i + 5].eq_ignore_ascii_case(&'r')
            && chars[i + 6].eq_ignore_ascii_case(&'s')
            && (chars[i + 7] == '\\' || chars[i + 7] == '/')
        {
            let sep = chars[i + 1];
            out.push(':');
            out.push(sep);
            out.push_str("Users");
            out.push(sep);
            out.push_str("<USER>");
            i += 8;
            while i < chars.len()
                && chars[i] != '\\'
                && chars[i] != '/'
                && chars[i] != '"'
                && chars[i] != '\''
                && chars[i] != '\n'
                && chars[i] != '\r'
            {
                i += 1;
            }
            continue;
        }
        out.push(chars[i]);
        i += 1;
    }

    out
}

fn truncate_chars(text: &str, max_chars: usize) -> String {
    let single_line: String = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut chars = single_line.chars();
    let collected: String = chars.by_ref().take(max_chars).collect();
    if chars.next().is_some() {
        format!("{}...", collected.trim_end())
    } else {
        collected
    }
}

fn infer_category_from_log(entry: &LogEntry) -> &'static str {
    let src = entry.source.to_lowercase();
    let msg = entry.message.to_lowercase();

    if src.contains("güncelleme")
        || src.contains("updater")
        || msg.contains("sha-256")
        || msg.contains("github releases")
    {
        return "updater";
    }
    if src.contains("servis")
        || src.contains("service")
        || msg.contains("windivert14")
        || msg.contains("sc create")
    {
        return "service";
    }
    if src.contains("dns") || msg.contains("adaptör") || msg.contains("dhcp") {
        return "dns";
    }
    if msg.contains("kaspersky")
        || msg.contains("windivert")
        || msg.contains("goodbyedpi.exe bulunamadı")
        || msg.contains("winws.exe veya windivert")
        || msg.contains("winws2.exe veya windivert")
        || msg.contains("antivirüs")
        || msg.contains("antivirus")
    {
        return "driver";
    }
    if msg.contains("yönetici")
        || msg.contains("administrator")
        || msg.contains("uac")
        || msg.contains("erişim engellendi")
    {
        return "permission";
    }
    if src.contains("tepsi")
        || src.contains("tray")
        || src.contains("başlangıç")
        || src.contains("autostart")
    {
        return "ui";
    }
    if src.contains("anlık")
        || src.contains("motor")
        || src.contains("watchdog")
        || src.contains("otomatik test")
        || src.contains("engine")
    {
        return "connection";
    }
    "other"
}

fn format_log_line(entry: &LogEntry, is_en: bool) -> String {
    let lvl = entry.level.to_uppercase();
    let src = localize_log_source(&entry.source, is_en);
    let msg = sanitize_private_text(&localize_log_message(&entry.message, is_en));
    format!("[{}] [{}] [{}] {}", entry.timestamp, lvl, src, msg)
}

pub fn build_diagnostics_summary_lines(
    status: &AppStatus,
    diagnostics: &DiagnosticsReport,
    is_en: bool,
) -> Vec<String> {
    let mut lines = Vec::new();
    for check in &diagnostics.checks {
        let icon = if is_en {
            match check.status.as_str() {
                "ok" => "OK",
                "warn" => "WARN",
                _ => "ERROR",
            }
        } else {
            match check.status.as_str() {
                "ok" => "OK",
                "warn" => "UYARI",
                _ => "HATA",
            }
        };
        let (title, summary, _) = localize_diag_check(check, is_en);
        lines.push(format!("[{}] {}: {}", icon, title, summary));
    }
    if !diagnostics.detected_antivirus.is_empty() {
        lines.push(if is_en {
            format!(
                "Detected Security Software: {}",
                diagnostics.detected_antivirus.join(", ")
            )
        } else {
            format!(
                "Algılanan Güvenlik Yazılımları: {}",
                diagnostics.detected_antivirus.join(", ")
            )
        });
    }
    let svc_state = localize_service_state(&status.service.state_text, is_en);
    lines.push(if is_en {
        format!(
            "Service Status: {} (WinDivert: {}, WinDivert14: {})",
            svc_state,
            if status.service.windivert_running {
                "Active"
            } else {
                "Inactive"
            },
            if status.service.windivert14_running {
                "Active"
            } else {
                "Inactive"
            }
        )
    } else {
        format!(
            "Servis Durumu: {} (WinDivert: {}, WinDivert14: {})",
            svc_state,
            if status.service.windivert_running {
                "Aktif"
            } else {
                "Pasif"
            },
            if status.service.windivert14_running {
                "Aktif"
            } else {
                "Pasif"
            }
        )
    });
    if status.watchdog_restarts > 0 {
        lines.push(if is_en {
            format!("Watchdog Recovery Count: {}", status.watchdog_restarts)
        } else {
            format!("Watchdog Kurtarma Sayısı: {}", status.watchdog_restarts)
        });
    }
    lines
}

pub fn generate_suggestion(
    status: &AppStatus,
    settings: &AppSettings,
    diagnostics: &DiagnosticsReport,
    logs: &[LogEntry],
    profiles: &[Profile],
    forced_category: Option<&str>,
    language_override: Option<&str>,
) -> BugReportSuggestion {
    let is_en = resolve_is_english(language_override, settings);

    let profile_label = profiles
        .iter()
        .find(|p| p.id == settings.selected_profile_id)
        .map(|p| p.short_label.as_str())
        .unwrap_or(&settings.selected_profile_id);

    let mode_label = if settings.run_mode == "service" {
        if is_en {
            "Windows Service"
        } else {
            "Windows Servisi"
        }
    } else if is_en {
        "Instant Mode"
    } else {
        "Anlık Mod"
    };

    let svc_state = localize_service_state(&status.service.state_text, is_en);

    let error_logs: Vec<&LogEntry> = logs
        .iter()
        .filter(|l| l.level == "error" || l.level == "warn")
        .collect();
    let latest_error = logs.iter().rev().find(|l| l.level == "error");
    let latest_warn = logs.iter().rev().find(|l| l.level == "warn");

    let diag_problem = diagnostics
        .checks
        .iter()
        .find(|c| c.status == "error")
        .or_else(|| diagnostics.checks.iter().find(|c| c.status == "warn"));

    // Detect primary system issue automatically
    let (detected_cat, auto_detected, detected_summary, raw_title_body, detected_detail) =
        if diagnostics.kaspersky_detected {
            if is_en {
                (
                    "driver",
                    true,
                    "Kaspersky / WinDivert conflict detected in system diagnostics.".to_string(),
                    "Kaspersky antivirus is blocking the WinDivert driver".to_string(),
                    format!(
                        "System diagnostics detected Kaspersky ({}). The WinDivert network filter cannot operate properly.",
                        diagnostics.detected_antivirus.join(", ")
                    ),
                )
            } else {
                (
                    "driver",
                    true,
                    "Sistem tanısında Kaspersky / WinDivert çakışması tespit edildi.".to_string(),
                    "Kaspersky antivirüs WinDivert sürücüsünü engelliyor".to_string(),
                    format!(
                        "Sistem tanısı Kaspersky tespit etti ({}). WinDivert ağ filtresi düzgün çalışmıyor.",
                        diagnostics.detected_antivirus.join(", ")
                    ),
                )
            }
        } else if !status.is_admin {
            if is_en {
                (
                    "permission",
                    true,
                    "Application is currently running without Administrator privileges (UAC)."
                        .to_string(),
                    "Cannot start engine due to missing Administrator privileges (UAC)".to_string(),
                    "peepDPI is running as a standard user; the WinDivert driver or Windows Service cannot be started.".to_string(),
                )
            } else {
                (
                    "permission",
                    true,
                    "Uygulama şu an Yönetici yetkisi (UAC) olmadan çalışıyor.".to_string(),
                    "Yönetici yetkisi (UAC) eksikliği nedeniyle işlem başlatılamıyor".to_string(),
                    "peepDPI standart kullanıcı yetkisiyle çalışıyor; WinDivert sürücüsü veya Windows servisi başlatılamıyor.".to_string(),
                )
            }
        } else if !status.binaries_ok {
            if is_en {
                (
                    "driver",
                    true,
                    "Core GoodbyeDPI or WinDivert files are missing or quarantined by antivirus."
                        .to_string(),
                    "GoodbyeDPI or WinDivert core binaries are missing".to_string(),
                    "One or more required files (`goodbyedpi.exe`, `WinDivert.dll`, or `.sys`) are missing from the core engine folder.".to_string(),
                )
            } else {
                (
                    "driver",
                    true,
                    "Çekirdek GoodbyeDPI veya WinDivert dosyaları eksik / antivirüs tarafından karantinaya alınmış.".to_string(),
                    "GoodbyeDPI veya WinDivert çekirdek dosyaları bulunamıyor".to_string(),
                    "Çekirdek klasöründeki `goodbyedpi.exe`, `WinDivert.dll` veya `.sys` dosyalarından biri eksik.".to_string(),
                )
            }
        } else if let Some(err) = latest_error {
            let cat = infer_category_from_log(err);
            let src = localize_log_source(&err.source, is_en);
            let clean_msg = sanitize_private_text(&localize_log_message(&err.message, is_en));
            if is_en {
                (
                    cat,
                    true,
                    format!(
                        "Latest error log detected ([{}] {}).",
                        src,
                        truncate_chars(&clean_msg, 90)
                    ),
                    truncate_chars(&clean_msg, 68),
                    format!(
                        "Auto-detected latest error ({} · {}):\n> {}",
                        err.timestamp, src, clean_msg
                    ),
                )
            } else {
                (
                    cat,
                    true,
                    format!(
                        "Son hata kaydı algılandı ([{}] {}).",
                        src,
                        truncate_chars(&clean_msg, 90)
                    ),
                    truncate_chars(&clean_msg, 68),
                    format!(
                        "Otomatik algılanan son hata ({} · {}):\n> {}",
                        err.timestamp, src, clean_msg
                    ),
                )
            }
        } else if status.watchdog_restarts > 0 {
            if is_en {
                (
                    "connection",
                    true,
                    format!(
                        "Watchdog had to restart the engine {} time(s) during this session.",
                        status.watchdog_restarts
                    ),
                    format!(
                        "Engine exits unexpectedly on profile {} ({} recoveries)",
                        profile_label, status.watchdog_restarts
                    ),
                    format!(
                        "While Instant Mode was active, the GoodbyeDPI engine exited unexpectedly and was restarted {} time(s) by Watchdog.",
                        status.watchdog_restarts
                    ),
                )
            } else {
                (
                    "connection",
                    true,
                    format!(
                        "Watchdog bu oturumda motoru {} kez yeniden başlatmak zorunda kaldı.",
                        status.watchdog_restarts
                    ),
                    format!(
                        "{} profilinde motor beklenmedik şekilde kapanıyor ({} kurtarma)",
                        profile_label, status.watchdog_restarts
                    ),
                    format!(
                        "Anlık Mod çalışırken GoodbyeDPI motoru beklenmedik şekilde sonlandı ve Watchdog tarafından {} kez yeniden başlatıldı.",
                        status.watchdog_restarts
                    ),
                )
            }
        } else if let Some(chk) = diag_problem {
            let cat = match chk.id.as_str() {
                "processes" | "service" => "service",
                "admin" => "permission",
                "binaries" | "antivirus" | "kaspersky" => "driver",
                _ => "connection",
            };
            let (chk_title, clean_sum, clean_det) = localize_diag_check(chk, is_en);
            if is_en {
                (
                    cat,
                    true,
                    format!(
                        "Warning found in system diagnostics: {} — {}",
                        chk_title, clean_sum
                    ),
                    truncate_chars(&format!("{}: {}", chk_title, clean_sum), 68),
                    format!("System diagnostics finding ({}): {}", chk_title, clean_det),
                )
            } else {
                (
                    cat,
                    true,
                    format!(
                        "Sistem tanısında uyarı bulundu: {} — {}",
                        chk_title, clean_sum
                    ),
                    truncate_chars(&format!("{}: {}", chk_title, clean_sum), 68),
                    format!("Sistem tanısı bulgusu ({}): {}", chk_title, clean_det),
                )
            }
        } else if let Some(warn) = latest_warn {
            let cat = infer_category_from_log(warn);
            let src = localize_log_source(&warn.source, is_en);
            let clean_msg = sanitize_private_text(&localize_log_message(&warn.message, is_en));
            if is_en {
                (
                    cat,
                    true,
                    format!(
                        "Latest warning log detected ([{}] {}).",
                        src,
                        truncate_chars(&clean_msg, 90)
                    ),
                    truncate_chars(&clean_msg, 68),
                    format!(
                        "Auto-detected latest warning ({} · {}):\n> {}",
                        warn.timestamp, src, clean_msg
                    ),
                )
            } else {
                (
                    cat,
                    true,
                    format!(
                        "Son uyarı kaydı algılandı ([{}] {}).",
                        src,
                        truncate_chars(&clean_msg, 90)
                    ),
                    truncate_chars(&clean_msg, 68),
                    format!(
                        "Otomatik algılanan son uyarı ({} · {}):\n> {}",
                        warn.timestamp, src, clean_msg
                    ),
                )
            }
        } else if is_en {
            (
                "connection",
                false,
                "No active error logs detected; prepared a clean template based on the selected category.".to_string(),
                format!("Connection / access issue with profile {}", profile_label),
                format!(
                    "Issue experienced while using profile {} in {}:",
                    profile_label, mode_label
                ),
            )
        } else {
            (
                "connection",
                false,
                "Sistemde aktif bir hata kaydı algılanmadı; kategoriye göre başlık ve açıklama şablonu hazırlandı.".to_string(),
                format!("{} profili ile bağlantı / erişim sorunu", profile_label),
                format!(
                    "{} profilini {} üzerinde kullanırken yaşadığım sorun:",
                    profile_label, mode_label
                ),
            )
        };

    let final_category = forced_category
        .map(normalize_category)
        .unwrap_or(detected_cat);

    let (suggested_title, context_detail) = if forced_category.is_some()
        && final_category != detected_cat
    {
        let title_body = if is_en {
            match final_category {
                "connection" => format!("Unable to connect with profile {}", profile_label),
                "service" => format!("Windows Service ({}) startup/management issue", svc_state),
                "dns" => format!(
                    "DNS redirection ({}) or adapter DNS issue",
                    settings.dns_preset_id
                ),
                "driver" => "WinDivert driver or antivirus conflict".to_string(),
                "updater" => format!("v{} in-app updater issue", CURRENT_VERSION),
                "permission" => "Administrator privilege (UAC) or autostart task issue".to_string(),
                "ui" => "UI or system tray visual/behavior issue".to_string(),
                _ => "Unexpected application behavior".to_string(),
            }
        } else {
            match final_category {
                "connection" => format!("{} profili ile bağlantı kurulamıyor", profile_label),
                "service" => format!("Windows Servisi ({}) başlatma/yönetim sorunu", svc_state),
                "dns" => format!(
                    "DNS yönlendirme ({}) veya adaptör DNS sorunu",
                    settings.dns_preset_id
                ),
                "driver" => "WinDivert sürücüsü veya antivirüs çakışması".to_string(),
                "updater" => format!("v{} uygulama içi güncelleme sorunu", CURRENT_VERSION),
                "permission" => "Yönetici yetkisi (UAC) veya başlangıç görevi sorunu".to_string(),
                "ui" => "Arayüz veya sistem tepsisi görünüm/davranış sorunu".to_string(),
                _ => "Uygulamada karşılaşılan beklenmedik durum".to_string(),
            }
        };
        let detail = if is_en {
            match final_category {
                "connection" => format!(
                    "Experiencing trouble reaching target websites while using profile {} ({}).",
                    profile_label, mode_label
                ),
                "service" => format!(
                    "GoodbyeDPI Windows Service state: {}. Issue occurred while installing, starting, or cleaning the service.",
                    svc_state
                ),
                "dns" => format!(
                    "DNS resolution or adapter DNS assignment failed while using built-in DNS `{}`.",
                    settings.dns_preset_id
                ),
                "driver" => "Traffic is blocked while loading the WinDivert driver or with security software enabled.".to_string(),
                "updater" => format!(
                    "An error occurred during update check, SHA-256 verification, or restart on peepDPI v{}.",
                    CURRENT_VERSION
                ),
                "permission" => "Issue occurred while elevating with UAC or configuring the UAC-free autostart task.".to_string(),
                "ui" => "Unexpected behavior occurred in the application window, theme, or system tray menu.".to_string(),
                _ => "Encountered the issue described below.".to_string(),
            }
        } else {
            match final_category {
                "connection" => format!(
                    "{} profili ({}) kullanılırken hedef sitelere erişimde sorun yaşanıyor.",
                    profile_label, mode_label
                ),
                "service" => format!(
                    "GoodbyeDPI Windows servisi durumu: {}. Servis kurulumu, başlatma veya temizleme sırasında sorun oluştu.",
                    svc_state
                ),
                "dns" => format!(
                    "Aktif dahili DNS ayarı `{}` kullanılırken DNS çözümleme veya adaptör DNS ataması başarısız oluyor.",
                    settings.dns_preset_id
                ),
                "driver" => "WinDivert sürücüsü yüklenirken veya güvenlik yazılımı açıkken trafik engelleniyor.".to_string(),
                "updater" => format!(
                    "peepDPI v{} sürümünde güncelleme kontrolü, SHA-256 doğrulama veya yeniden başlatma sırasında hata oluştu.",
                    CURRENT_VERSION
                ),
                "permission" => "Yönetici izni (UAC) veya UAC'siz başlangıç görevi yapılandırılırken sorun yaşandı.".to_string(),
                "ui" => "Uygulama penceresi, tema veya sistem tepsisi menüsünde beklenmedik bir davranış oluştu.".to_string(),
                _ => "Aşağıda detaylarını belirttiğim sorunla karşılaştım.".to_string(),
            }
        };
        (
            format!("{} {}", category_prefix(final_category, is_en), title_body),
            detail,
        )
    } else {
        (
            format!(
                "{} {}",
                category_prefix(final_category, is_en),
                raw_title_body
            ),
            detected_detail,
        )
    };

    let blacklist_note = if settings.blacklist_enabled {
        if is_en {
            format!("Enabled ({} domains)", settings.blacklist_domains.len())
        } else {
            format!("Açık ({} domain)", settings.blacklist_domains.len())
        }
    } else if is_en {
        "Disabled (All traffic)".to_string()
    } else {
        "Kapalı (Tüm trafik)".to_string()
    };

    let suggested_description = if is_en {
        format!(
            "{context_detail}\n\n\
            **Active Configuration:**\n\
            - Run Mode: {mode_label}\n\
            - Selected Profile: {profile_label}\n\
            - Built-in DNS: {dns}\n\
            - Blacklist: {blacklist_note}\n\n\
            **Steps to Reproduce:**\n\
            1. \n\
            2. \n\n\
            **Expected Behavior:**\n\
            ",
            dns = settings.dns_preset_id,
        )
    } else {
        format!(
            "{context_detail}\n\n\
            **Aktif Yapılandırma:**\n\
            - Çalışma Modu: {mode_label}\n\
            - Seçili Profil: {profile_label}\n\
            - Dahili DNS: {dns}\n\
            - Blacklist: {blacklist_note}\n\n\
            **Sorunu Yeniden Üretme Adımları:**\n\
            1. \n\
            2. \n\n\
            **Beklenen Davranış:**\n\
            ",
            dns = settings.dns_preset_id,
        )
    };

    let diagnostics_summary_lines = build_diagnostics_summary_lines(status, diagnostics, is_en);

    let error_log_preview: Vec<String> = error_logs
        .iter()
        .rev()
        .take(25)
        .rev()
        .map(|l| format_log_line(l, is_en))
        .collect();

    let recent_log_preview: Vec<String> = logs
        .iter()
        .rev()
        .take(30)
        .rev()
        .map(|l| format_log_line(l, is_en))
        .collect();

    BugReportSuggestion {
        category: final_category.to_string(),
        auto_detected,
        detected_issue_summary: detected_summary,
        suggested_title,
        suggested_description,
        error_log_count: error_logs.len(),
        total_log_count: logs.len(),
        diagnostics_summary_lines,
        error_log_preview,
        recent_log_preview,
    }
}

pub fn compute_report_signature(
    version: &str,
    category: &str,
    arch: &str,
    report_id: &str,
) -> String {
    let payload = format!("peepdpi-issue-guard-v1|{version}|{category}|{arch}|{report_id}");
    let mut hasher = Sha256::new();
    hasher.update(payload.as_bytes());
    let digest = hasher.finalize();
    let hex: String = digest.iter().map(|b| format!("{b:02x}")).collect();
    hex[..16].to_string()
}

fn generate_report_id() -> String {
    let nanos = Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64;
    let pid = std::process::id() as u64;
    let mixed = nanos ^ (pid.wrapping_mul(0x9E37_79B9_7F4A_7C15));
    format!("{:012x}", mixed & 0xFFFF_FFFF_FFFF)
}

pub fn percent_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for &b in input.as_bytes() {
        let unreserved = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~');
        if unreserved {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

pub fn build_bug_report(
    submission: &BugReportSubmission,
    status: &AppStatus,
    settings: &AppSettings,
    diagnostics: &DiagnosticsReport,
    logs: &[LogEntry],
    profiles: &[Profile],
) -> Result<BugReportBuildResult, String> {
    let is_en = resolve_is_english(submission.language.as_deref(), settings);

    let title = submission.title.trim();
    if title.is_empty() {
        return Err(if is_en {
            "Bug report title cannot be empty.".into()
        } else {
            "Hata raporu başlığı boş olamaz.".into()
        });
    }
    let description = submission.description.trim();
    if description.is_empty() {
        return Err(if is_en {
            "Bug report description cannot be empty.".into()
        } else {
            "Hata raporu açıklaması boş olamaz.".into()
        });
    }

    let category = normalize_category(&submission.category);
    let arch = if status.arch == "x86" { "x86" } else { "x86_64" };
    let report_id = generate_report_id();
    let sig = compute_report_signature(CURRENT_VERSION, category, arch, &report_id);

    let profile_label = profiles
        .iter()
        .find(|p| p.id == settings.selected_profile_id)
        .map(|p| p.short_label.as_str())
        .unwrap_or(&settings.selected_profile_id);

    let mode_label = if settings.run_mode == "service" {
        if is_en {
            "Windows Service"
        } else {
            "Windows Servisi"
        }
    } else if is_en {
        "Instant Mode"
    } else {
        "Anlık Mod"
    };

    let blacklist_label = if settings.blacklist_enabled {
        if is_en {
            format!("Enabled ({} domains)", settings.blacklist_domains.len())
        } else {
            format!("Açık ({} domain)", settings.blacklist_domains.len())
        }
    } else if is_en {
        "Disabled".to_string()
    } else {
        "Kapalı".to_string()
    };

    let clean_desc = sanitize_private_text(description);

    let mut base_sections = if is_en {
        format!(
            "### Bug Description\n\
            {clean_desc}\n\n\
            ### Application Info\n\
            - **peepDPI Version:** `v{CURRENT_VERSION}`\n\
            - **Architecture:** `{arch}`\n\
            - **Category:** `{cat_label}` (`{category}`)\n\
            - **Run Mode:** `{mode_label}` · **Profile:** `{profile_label}`\n\
            - **Built-in DNS:** `{dns}` · **Blacklist:** `{blacklist_label}`\n\
            - **Privileges:** `{perm}`\n",
            cat_label = category_label(category, true),
            dns = settings.dns_preset_id,
            perm = if status.is_admin {
                "Administrator"
            } else {
                "Standard User"
            },
        )
    } else {
        format!(
            "### Hata Açıklaması\n\
            {clean_desc}\n\n\
            ### Uygulama Bilgileri\n\
            - **peepDPI Sürümü:** `v{CURRENT_VERSION}`\n\
            - **Mimari:** `{arch}`\n\
            - **Kategori:** `{cat_label}` (`{category}`)\n\
            - **Çalışma Modu:** `{mode_label}` · **Profil:** `{profile_label}`\n\
            - **Dahili DNS:** `{dns}` · **Blacklist:** `{blacklist_label}`\n\
            - **Yetki:** `{perm}`\n",
            cat_label = category_label(category, false),
            dns = settings.dns_preset_id,
            perm = if status.is_admin {
                "Yönetici"
            } else {
                "Standart Kullanıcı"
            },
        )
    };

    if submission.include_diagnostics {
        let diag_lines = build_diagnostics_summary_lines(status, diagnostics, is_en);
        if !diag_lines.is_empty() {
            base_sections.push_str(if is_en {
                "\n### System Diagnostics Summary (Optional)\n"
            } else {
                "\n### Sistem Tanı Özeti (İsteğe Bağlı)\n"
            });
            for line in diag_lines {
                base_sections.push_str(&format!("- {line}\n"));
            }
        }
    }

    let selected_log_lines: Vec<String> = if submission.include_logs {
        if submission.logs_scope == "all" {
            logs.iter()
                .rev()
                .take(30)
                .rev()
                .map(|l| format_log_line(l, is_en))
                .collect()
        } else {
            let mut lines: Vec<String> = logs
                .iter()
                .rev()
                .filter(|l| l.level == "error" || l.level == "warn")
                .take(25)
                .map(|l| format_log_line(l, is_en))
                .collect();
            lines.reverse();
            lines
        }
    } else {
        Vec::new()
    };

    let footer = format!(
        "\n<!-- peepdpi-app-report:v1 | version={CURRENT_VERSION} | category={category} | arch={arch} | id={report_id} | sig={sig} -->"
    );

    let assemble = |log_slice: &[String], note_trimmed: bool| -> String {
        let mut body = base_sections.clone();
        if submission.include_logs {
            body.push_str(if is_en {
                "\n### Application Logs (Optional · User Paths Masked)\n"
            } else {
                "\n### Hata Logları (İsteğe Bağlı · Kullanıcı Yolları Maskelenmiştir)\n"
            });
            if log_slice.is_empty() {
                body.push_str(if is_en {
                    "_No log entries found for the selected scope._\n"
                } else {
                    "_Seçili kapsamda log kaydı bulunmadı._\n"
                });
            } else {
                if note_trimmed {
                    body.push_str(if is_en {
                        "_(Only the most recent lines were included due to URL length limits.)_\n"
                    } else {
                        "_(URL uzunluk sınırı nedeniyle yalnızca en güncel satırlar eklendi.)_\n"
                    });
                }
                body.push_str("```text\n");
                for line in log_slice {
                    body.push_str(line);
                    body.push('\n');
                }
                body.push_str("```\n");
            }
        }
        body.push_str(&footer);
        body
    };

    let full_markdown = assemble(&selected_log_lines, false);
    let url_prefix = format!(
        "{REPO_URL}/issues/new?template=app-report.md&title={}&body=",
        percent_encode(title)
    );

    let mut url_body = full_markdown.clone();
    let mut truncated = false;

    if url_prefix.len() + percent_encode(&url_body).len() > MAX_URL_LENGTH {
        truncated = true;
        // Progressively trim oldest log lines while keeping the newest entries and verification footer
        let mut keep = selected_log_lines.len();
        while keep > 0 {
            keep = keep.saturating_sub(2);
            let start = selected_log_lines.len().saturating_sub(keep);
            let candidate = assemble(&selected_log_lines[start..], true);
            if url_prefix.len() + percent_encode(&candidate).len() <= MAX_URL_LENGTH {
                url_body = candidate;
                break;
            }
        }
        if url_prefix.len() + percent_encode(&url_body).len() > MAX_URL_LENGTH {
            // Even without logs, description itself is very long; trim description safely
            let max_desc = 1200;
            let short_desc = truncate_chars(&clean_desc, max_desc);
            let fallback_body = if is_en {
                format!(
                    "### Bug Description\n{short_desc}\n\n_(Description was shortened due to URL length limits; you can copy the full text from the app.)_\n\n### Application Info\n- **peepDPI Version:** `v{CURRENT_VERSION}`\n- **Architecture:** `{arch}`\n- **Category:** `{}` (`{category}`)\n{footer}",
                    category_label(category, true)
                )
            } else {
                format!(
                    "### Hata Açıklaması\n{short_desc}\n\n_(Açıklama URL sınırı nedeniyle kısaltıldı; tam metni uygulamadan kopyalayabilirsiniz.)_\n\n### Uygulama Bilgileri\n- **peepDPI Sürümü:** `v{CURRENT_VERSION}`\n- **Mimari:** `{arch}`\n- **Kategori:** `{}` (`{category}`)\n{footer}",
                    category_label(category, false)
                )
            };
            url_body = fallback_body;
        }
    }

    let issue_url = format!("{url_prefix}{}", percent_encode(&url_body));

    Ok(BugReportBuildResult {
        issue_url,
        markdown_body: full_markdown,
        truncated_for_url: truncated,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{DiagnosticCheck, ServiceStatus};

    fn sample_status() -> AppStatus {
        AppStatus {
            is_admin: true,
            arch: "x86_64".into(),
            instant_running: false,
            instant_pid: None,
            active_profile_id: None,
            active_command: None,
            started_at: None,
            service: ServiceStatus {
                installed: false,
                running: false,
                state_text: "Kurulu Değil".into(),
                binary_path: None,
                windivert_running: false,
                windivert14_running: false,
            },
            binary_dir: None,
            binaries_ok: true,
            testing: false,
            autostart_enabled: false,
            watchdog_restarts: 0,
            hotkey_registered: false,
            hotkey_shortcut: "Ctrl+Alt+P".into(),
            hotkey_error: None,
            edition: "turkey".into(),
            current_network_name: None,
            paused_by_process: None,
            triggered_by_process: None,
            mini_mode: false,
        }
    }

    #[test]
    fn test_sanitize_private_text() {
        let raw = r"Hata: C:\Users\Emir Can\AppData\Roaming\peepDPI\settings.json ve D:/users/Ali/test.log";
        let clean = sanitize_private_text(raw);
        assert_eq!(
            clean,
            r"Hata: C:\Users\<USER>\AppData\Roaming\peepDPI\settings.json ve D:/Users/<USER>/test.log"
        );
    }

    #[test]
    fn test_signature_consistency_and_format() {
        let sig = compute_report_signature("1.0.2", "connection", "x86_64", "a1b2c3d4e5f6");
        assert_eq!(sig.len(), 16);
        assert!(sig.chars().all(|c| matches!(c, '0'..='9' | 'a'..='f')));
        // Deterministic
        assert_eq!(
            sig,
            compute_report_signature("1.0.2", "connection", "x86_64", "a1b2c3d4e5f6")
        );
    }

    #[test]
    fn test_percent_encode_turkish() {
        assert_eq!(percent_encode("A B"), "A%20B");
        assert_eq!(percent_encode("Ş"), "%C5%9E");
    }

    #[test]
    fn test_url_truncation_keeps_verification_footer() {
        let status = sample_status();
        let mut settings = AppSettings::default();
        settings.language = "tr".into();
        let diag = DiagnosticsReport {
            checked_at: "12:00:00".into(),
            checks: vec![DiagnosticCheck {
                id: "admin".into(),
                title: "Yönetici Yetkisi".into(),
                status: "ok".into(),
                summary: "Aktif".into(),
                detail: "OK".into(),
                action_hint: None,
            }],
            detected_antivirus: vec![],
            kaspersky_detected: false,
            windivert_processes: vec![],
            binary_dir: None,
        };
        let huge_logs: Vec<LogEntry> = (0..40)
            .map(|i| LogEntry {
                id: i,
                timestamp: "12:00:00".into(),
                level: "error".into(),
                source: "Anlık Mod".into(),
                message: format!("Uzun hata satiri #{i}: {}", "X".repeat(250)),
            })
            .collect();

        let sub = BugReportSubmission {
            category: "connection".into(),
            title: "[Bağlantı] Test raporu".into(),
            description: "Kısa açıklama".into(),
            include_diagnostics: true,
            include_logs: true,
            logs_scope: "errors".into(),
            language: Some("tr".into()),
        };

        let res = build_bug_report(&sub, &status, &settings, &diag, &huge_logs, &[]).unwrap();
        assert!(res.truncated_for_url);
        assert!(res.issue_url.len() <= MAX_URL_LENGTH);
        assert!(res.issue_url.contains("peepdpi-app-report%3Av1"));
        assert!(res.markdown_body.contains("### Hata Açıklaması"));
        assert!(res.markdown_body.contains("<!-- peepdpi-app-report:v1 |"));
    }

    #[test]
    fn test_english_bug_report_generation() {
        let status = sample_status();
        let mut settings = AppSettings::default();
        settings.language = "en".into();
        let diag = DiagnosticsReport {
            checked_at: "12:00:00".into(),
            checks: vec![DiagnosticCheck {
                id: "admin".into(),
                title: "Yönetici Yetkisi".into(),
                status: "ok".into(),
                summary: "Aktif".into(),
                detail: "OK".into(),
                action_hint: None,
            }],
            detected_antivirus: vec![],
            kaspersky_detected: false,
            windivert_processes: vec![],
            binary_dir: None,
        };
        let logs = vec![LogEntry {
            id: 1,
            timestamp: "12:00:00".into(),
            level: "info".into(),
            source: "Sistem".into(),
            message: "peepDPI v1.0.7 başlatıldı (Mimari: x86_64, Yetki: Yönetici).".into(),
        }];

        let suggestion = generate_suggestion(
            &status,
            &settings,
            &diag,
            &logs,
            &[],
            None,
            Some("en"),
        );
        assert!(suggestion.suggested_title.starts_with("[Connection]"));
        assert!(suggestion.suggested_description.contains("**Active Configuration:**"));
        assert!(suggestion.diagnostics_summary_lines.iter().any(|l| l.contains("Administrator Privileges")));
        assert!(suggestion.diagnostics_summary_lines.iter().any(|l| l.contains("Service Status: Not Installed")));
        assert!(suggestion.recent_log_preview[0].contains("[System] peepDPI v1.0.7 started (Arch: x86_64, Privileges: Administrator)."));

        let sub = BugReportSubmission {
            category: "connection".into(),
            title: suggestion.suggested_title.clone(),
            description: suggestion.suggested_description.clone(),
            include_diagnostics: true,
            include_logs: true,
            logs_scope: "all".into(),
            language: Some("en".into()),
        };
        let built = build_bug_report(&sub, &status, &settings, &diag, &logs, &[]).unwrap();
        assert!(built.markdown_body.contains("### Bug Description"));
        assert!(built.markdown_body.contains("### Application Info"));
        assert!(built.markdown_body.contains("### System Diagnostics Summary (Optional)"));
        assert!(built.markdown_body.contains("### Application Logs (Optional · User Paths Masked)"));
        assert!(built.markdown_body.contains("<!-- peepdpi-app-report:v1 |"));
    }
}

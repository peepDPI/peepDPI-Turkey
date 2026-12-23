use crate::engine::{zapret_profiles, EngineKind};
use crate::models::{AppSettings, CustomDnsConfig, CustomProfile, DnsPreset, Profile};
use std::fs;
use std::path::{Path, PathBuf};

pub fn default_profile_id() -> &'static str {
    if cfg!(feature = "global") {
        "global_default"
    } else {
        "turkey_default"
    }
}

#[cfg(feature = "global")]
fn goodbyedpi_builtin_profiles() -> Vec<Profile> {
    vec![
        Profile {
            id: "global_default".into(),
            name: "Global Standard (-9 + Built-in DNS)".into(),
            short_label: "Global (-9)".into(),
            description: "Recommended universal DPI bypass mode (-9) with built-in DNS redirection. Works across most ISPs worldwide without changing Windows DNS settings.".into(),
            base_args: vec!["-9".into()],
            uses_dns_redir: true,
            has_ttl: false,
            is_aggressive: false,
            recommended: true,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Recommended".into(), "Built-in DNS".into(), "Mode -9".into()],
            note: "Universal GoodbyeDPI -9 preset".into(),
        },
        Profile {
            id: "global_nodns".into(),
            name: "Global Standard (-9, System DNS)".into(),
            short_label: "Global No-DNS".into(),
            description: "Standard universal DPI bypass (-9) without internal DNS redirection. Ideal when using Windows 11 native DNS-over-HTTPS (DoH) or custom router DNS.".into(),
            base_args: vec!["-9".into()],
            uses_dns_redir: false,
            has_ttl: false,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["System DNS".into(), "DoH Friendly".into(), "Mode -9".into()],
            note: "Pairs with Windows 11 DoH".into(),
        },
        Profile {
            id: "global_balanced".into(),
            name: "Balanced Mode (-5 + Built-in DNS)".into(),
            short_label: "Balanced (-5)".into(),
            description: "Balanced packet fragmentation (-5) combined with built-in DNS redirection. Try this if -9 causes slowdowns on specific websites.".into(),
            base_args: vec!["-5".into()],
            uses_dns_redir: true,
            has_ttl: false,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Balanced".into(), "Built-in DNS".into(), "Mode -5".into()],
            note: "Universal GoodbyeDPI -5 preset".into(),
        },
        Profile {
            id: "global_sni_frag".into(),
            name: "SNI Fragmentation (-e 2 --native-frag + DNS)".into(),
            short_label: "SNI Frag".into(),
            description: "Splits HTTPS ClientHello SNI packets at byte 2 using native fragmentation for strict TLS/SNI inspection equipment.".into(),
            base_args: vec!["-e".into(), "2".into(), "--native-frag".into()],
            uses_dns_redir: true,
            has_ttl: false,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["SNI Split".into(), "Native Frag".into(), "Built-in DNS".into()],
            note: "Effective against strict HTTPS SNI filters".into(),
        },
        Profile {
            id: "global_wrong_checksum".into(),
            name: "Fake Packet / Wrong Checksum (-9 --wrong-checksum)".into(),
            short_label: "Checksum (-9)".into(),
            description: "Aggressive mode injecting fake packets with invalid TCP checksums for stateful DPI appliances that ignore basic fragmentation.".into(),
            base_args: vec!["-9".into(), "--wrong-checksum".into()],
            uses_dns_redir: true,
            has_ttl: false,
            is_aggressive: true,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Aggressive".into(), "Wrong Checksum".into(), "Built-in DNS".into()],
            note: "For strict stateful DPI filters".into(),
        },
        Profile {
            id: "global_ttl5".into(),
            name: "TTL Hop Limit (-5 --set-ttl 5 + DNS)".into(),
            short_label: "TTL 5 (-5)".into(),
            description: "Combines -5 fragmentation with hop-limited fake packets (TTL 5) and built-in DNS redirection for ISP boxes closer to the edge.".into(),
            base_args: vec!["-5".into(), "--set-ttl".into(), "5".into()],
            uses_dns_redir: true,
            has_ttl: true,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["TTL 5".into(), "Built-in DNS".into(), "Mode -5".into()],
            note: "Hop-limited fake packet preset".into(),
        },
        Profile {
            id: "global_minimal".into(),
            name: "Safe Minimal (-1, System DNS)".into(),
            short_label: "Minimal (-1)".into(),
            description: "Most compatible minimal bypass mode (-1) with no TTL or internal DNS changes. Lowest risk of affecting online games or banking sites.".into(),
            base_args: vec!["-1".into()],
            uses_dns_redir: false,
            has_ttl: false,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Minimal".into(), "System DNS".into(), "Mode -1".into()],
            note: "Lightest compatibility preset".into(),
        },
    ]
}

#[cfg(not(feature = "global"))]
fn goodbyedpi_builtin_profiles() -> Vec<Profile> {
    vec![
        Profile {
            id: "turkey_default".into(),
            name: "Standart Türkiye (DNS Yönlendirmeli)".into(),
            short_label: "Standart TR".into(),
            description: "Türkiye'deki çoğu internet sağlayıcısı için önerilen varsayılan profil. DNS engelini kendisi aşar; Windows'ta DNS ayarı yapmanız gerekmez.".into(),
            base_args: vec!["-5".into(), "--set-ttl".into(), "5".into()],
            uses_dns_redir: true,
            has_ttl: true,
            is_aggressive: false,
            recommended: true,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Önerilen".into(), "Dahili DNS".into(), "TTL 5".into()],
            note: "Orijinal dosya: turkey_dnsredir.cmd".into(),
        },
        Profile {
            id: "superonline_alt1".into(),
            name: "Alternatif 1 — Superonline (TTL 3)".into(),
            short_label: "Alt. 1 (SO)".into(),
            description: "Superonline Fiber için TTL 3 kullanan ilk alternatif. DNS yönlendirmesi yapmaz; siteler açılmazsa Adaptör DNS ekranından bir DNS sunucusu seçin.".into(),
            base_args: vec!["--set-ttl".into(), "3".into()],
            uses_dns_redir: false,
            has_ttl: true,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Superonline".into(), "Manuel DNS".into(), "TTL 3".into()],
            note: "Orijinal dosya: turkey_dnsredir_alternative_superonline.cmd".into(),
        },
        Profile {
            id: "superonline_alt2".into(),
            name: "Alternatif 2 — Superonline (TTL Yok)".into(),
            short_label: "Alt. 2 (SO)".into(),
            description: "TTL ayarı yüzünden bazı siteler yavaş açılıyorsa veya açılmıyorsa önerilir. DNS yönlendirmesi yapmaz; Adaptör DNS ekranından bir DNS sunucusu seçin.".into(),
            base_args: vec!["-5".into()],
            uses_dns_redir: false,
            has_ttl: false,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Superonline".into(), "Manuel DNS".into(), "TTL Yok".into()],
            note: "Orijinal dosya: turkey_dnsredir_alternative2_superonline.cmd".into(),
        },
        Profile {
            id: "superonline_alt3".into(),
            name: "Alternatif 3 — Superonline (TTL 3 + DNS)".into(),
            short_label: "Alt. 3 (SO)".into(),
            description: "Alternatif 1'in dahili DNS yönlendirmeli sürümü. Windows ayarlarından ayrıca DNS değiştirmenize gerek yoktur.".into(),
            base_args: vec!["--set-ttl".into(), "3".into()],
            uses_dns_redir: true,
            has_ttl: true,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Superonline".into(), "Dahili DNS".into(), "TTL 3".into()],
            note: "Orijinal dosya: turkey_dnsredir_alternative3_superonline.cmd".into(),
        },
        Profile {
            id: "superonline_alt4".into(),
            name: "Alternatif 4 — Superonline (TTL Yok + DNS)".into(),
            short_label: "Alt. 4 (SO)".into(),
            description: "TTL kaynaklı site yavaşlıklarını önler ve dahili DNS yönlendirmesi sunar. Çoğu Superonline kullanıcısı için dengeli seçenektir.".into(),
            base_args: vec!["-5".into()],
            uses_dns_redir: true,
            has_ttl: false,
            is_aggressive: false,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Superonline".into(), "Dahili DNS".into(), "TTL Yok".into()],
            note: "Orijinal dosya: turkey_dnsredir_alternative4_superonline.cmd".into(),
        },
        Profile {
            id: "superonline_alt5".into(),
            name: "Alternatif 5 — Agresif Mod (-9 + DNS)".into(),
            short_label: "Alt. 5 (-9)".into(),
            description: "Daha agresif DPI atlatma (-9) ile dahili DNS yönlendirmesini birleştirir. Diğer yöntemler sonuç vermezse deneyin.".into(),
            base_args: vec!["-9".into()],
            uses_dns_redir: true,
            has_ttl: false,
            is_aggressive: true,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Superonline".into(), "Dahili DNS".into(), "Agresif -9".into()],
            note: "Orijinal dosya: turkey_dnsredir_alternative5_superonline.cmd".into(),
        },
        Profile {
            id: "superonline_alt6".into(),
            name: "Alternatif 6 — Agresif Mod (-9)".into(),
            short_label: "Alt. 6 (-9)".into(),
            description: "Agresif DPI atlatma (-9) uygular. DNS yönlendirmesi yapmaz; siteler açılmazsa Adaptör DNS ekranından bir DNS sunucusu seçin.".into(),
            base_args: vec!["-9".into()],
            uses_dns_redir: false,
            has_ttl: false,
            is_aggressive: true,
            recommended: false,
            is_custom: false,
            engine: EngineKind::Goodbyedpi,
            tags: vec!["Superonline".into(), "Manuel DNS".into(), "Agresif -9".into()],
            note: "Orijinal dosya: turkey_dnsredir_alternative6_superonline.cmd".into(),
        },
    ]
}

/// Built-in profiles: the edition's GoodbyeDPI presets, then the experimental zapret ones.
pub fn get_builtin_profiles() -> Vec<Profile> {
    let mut profiles = goodbyedpi_builtin_profiles();
    profiles.extend(zapret_profiles());
    profiles
}

pub fn validate_custom_args(raw: &str) -> Result<Vec<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Parametre alanı boş olamaz (ör. -5 --set-ttl 5).".into());
    }
    const FORBIDDEN: &[char] = &['"', '\r', '\n', '&', '|', ';', '<', '>', '`', '$'];
    if trimmed.chars().any(|c| FORBIDDEN.contains(&c)) {
        return Err("Parametrelerde güvenlik nedeniyle tırnak veya kabuk karakterleri (\", &, |, ;, <, >) kullanılamaz.".into());
    }
    let parts: Vec<String> = trimmed
        .split_whitespace()
        .map(|s| s.to_string())
        .collect();
    if parts.is_empty() {
        return Err("En az bir parametre girmelisiniz.".into());
    }
    Ok(parts)
}

pub fn custom_to_profile(cp: &CustomProfile) -> Profile {
    let args = validate_custom_args(&cp.args).unwrap_or_else(|_| vec!["-5".into()]);
    let has_ttl = args.iter().any(|a| a.contains("ttl"));
    let is_aggressive = args.iter().any(|a| a == "-9" || a == "-6");
    let mut tags = vec!["Özel Profil".to_string()];
    tags.push(if cp.uses_dns_redir {
        "Dahili DNS".into()
    } else {
        "Manuel DNS".into()
    });
    if has_ttl {
        tags.push("TTL".into());
    }

    Profile {
        id: cp.id.clone(),
        name: cp.name.clone(),
        short_label: if cp.short_label.trim().is_empty() {
            cp.name.chars().take(16).collect()
        } else {
            cp.short_label.clone()
        },
        description: if cp.description.trim().is_empty() {
            format!("Kullanıcı tanımlı parametreler: {}", cp.args.trim())
        } else {
            cp.description.clone()
        },
        base_args: args,
        uses_dns_redir: cp.uses_dns_redir,
        has_ttl,
        is_aggressive,
        recommended: false,
        is_custom: true,
        engine: EngineKind::Goodbyedpi,
        tags,
        note: "Kullanıcı tarafından oluşturulan özel profil".into(),
    }
}

/// The profile's short label in the interface language, for texts the backend shows itself.
/// Built-in profiles carry their edition's language; mirrors the shortLabels in `src/i18n.tsx`.
pub fn short_label_in(profile: &Profile, english: bool) -> &str {
    match (profile.id.as_str(), english) {
        ("turkey_default", true) => "Standard TR",
        ("global_nodns", false) => "Global DNS'siz",
        ("global_balanced", false) => "Dengeli (-5)",
        ("global_sni_frag", false) => "SNI Parçala",
        _ => &profile.short_label,
    }
}

pub fn get_all_profiles(custom_profiles: &[CustomProfile]) -> Vec<Profile> {
    let mut all = get_builtin_profiles();
    for cp in custom_profiles {
        all.push(custom_to_profile(cp));
    }
    all
}

pub fn find_profile_in(profile_id: &str, custom_profiles: &[CustomProfile]) -> Option<Profile> {
    let profile_id = crate::engine::current_profile_id(profile_id);
    get_all_profiles(custom_profiles)
        .into_iter()
        .find(|p| p.id == profile_id)
}

pub fn get_dns_presets() -> Vec<DnsPreset> {
    vec![
        DnsPreset {
            id: "yandex".into(),
            name: "Yandex DNS (Port 1253)".into(),
            ipv4: "77.88.8.8".into(),
            ipv4_port: 1253,
            ipv6: "2a02:6b8::feed:0ff".into(),
            ipv6_port: 1253,
            note: "Türkiye ISS'lerinin 53. port DNS zorlamasını aşmak için orijinal varsayılan (Port 1253).".into(),
        },
        DnsPreset {
            id: "cloudflare".into(),
            name: "Cloudflare DNS".into(),
            ipv4: "1.1.1.1".into(),
            ipv4_port: 53,
            ipv6: "2606:4700:4700::1111".into(),
            ipv6_port: 53,
            note: "Yüksek hız ve gizlilik odaklı DNS (Port 53).".into(),
        },
        DnsPreset {
            id: "google".into(),
            name: "Google Public DNS".into(),
            ipv4: "8.8.8.8".into(),
            ipv4_port: 53,
            ipv6: "2001:4860:4860::8888".into(),
            ipv6_port: 53,
            note: "Google genel DNS sunucuları (Port 53).".into(),
        },
        DnsPreset {
            id: "adguard".into(),
            name: "AdGuard DNS".into(),
            ipv4: "94.140.14.14".into(),
            ipv4_port: 53,
            ipv6: "2a10:50c0::ad1:ff".into(),
            ipv6_port: 53,
            note: "Reklam ve izleyici engelleme destekli DNS (Port 53).".into(),
        },
        DnsPreset {
            id: "custom".into(),
            name: "Özel DNS".into(),
            ipv4: "77.88.8.8".into(),
            ipv4_port: 1253,
            ipv6: "".into(),
            ipv6_port: 1253,
            note: "Kendi IPv4/IPv6 adresinizi ve portunuzu belirleyin.".into(),
        },
    ]
}

pub fn resolve_dns_config(dns_preset_id: &str, custom: &CustomDnsConfig) -> CustomDnsConfig {
    if dns_preset_id == "custom" {
        return custom.clone();
    }
    if let Some(preset) = get_dns_presets().into_iter().find(|d| d.id == dns_preset_id) {
        CustomDnsConfig {
            ipv4: preset.ipv4,
            ipv4_port: preset.ipv4_port,
            ipv6: preset.ipv6,
            ipv6_port: preset.ipv6_port,
        }
    } else {
        CustomDnsConfig::default()
    }
}

pub fn sanitize_domain(raw: &str) -> Option<String> {
    let mut s = raw.trim().to_lowercase();
    for prefix in ["https://", "http://"] {
        if let Some(rest) = s.strip_prefix(prefix) {
            s = rest.to_string();
        }
    }
    if let Some((host, _)) = s.split_once('/') {
        s = host.to_string();
    }
    if let Some((host, _)) = s.split_once(':') {
        s = host.to_string();
    }
    let s = s.trim_matches('.').to_string();
    if s.len() < 3 || !s.contains('.') {
        return None;
    }
    if s.chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '-')
    {
        Some(s)
    } else {
        None
    }
}

pub fn blacklist_file_path(for_service: bool) -> PathBuf {
    if for_service {
        let prog_data =
            std::env::var("PROGRAMDATA").unwrap_or_else(|_| "C:\\ProgramData".into());
        PathBuf::from(prog_data).join("peepDPI").join("blacklist.txt")
    } else {
        let base = std::env::var("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| std::env::temp_dir());
        base.join("peepDPI").join("blacklist.txt")
    }
}

/// The domains a connection is limited to; empty when it covers all sites.
pub fn effective_domains(enabled: bool, domains: &[String]) -> Vec<String> {
    if !enabled {
        return Vec::new();
    }
    let mut clean: Vec<String> = domains.iter().filter_map(|d| sanitize_domain(d)).collect();
    clean.sort();
    clean.dedup();
    clean
}

pub fn sync_blacklist_file(
    enabled: bool,
    domains: &[String],
    for_service: bool,
) -> Result<Option<PathBuf>, String> {
    let clean = effective_domains(enabled, domains);
    if clean.is_empty() {
        return Ok(None);
    }

    let path = blacklist_file_path(for_service);
    if let Some(parent) = path.parent() {
        if fs::create_dir_all(parent).is_err() && for_service {
            // Fallback to APPDATA if ProgramData is not writable
            let fallback = blacklist_file_path(false);
            if let Some(fp) = fallback.parent() {
                fs::create_dir_all(fp)
                    .map_err(|e| format!("Blacklist klasörü oluşturulamadı: {e}"))?;
            }
            fs::write(&fallback, clean.join("\r\n") + "\r\n")
                .map_err(|e| format!("Blacklist dosyası yazılamadı: {e}"))?;
            return Ok(Some(fallback));
        }
    }

    fs::write(&path, clean.join("\r\n") + "\r\n")
        .map_err(|e| format!("Blacklist dosyası yazılamadı: {e}"))?;
    Ok(Some(path))
}

pub fn build_profile_args(
    profile: &Profile,
    dns_preset_id: &str,
    custom_dns: &CustomDnsConfig,
    force_dns_redir: Option<bool>,
    blacklist_path: Option<&Path>,
) -> Vec<String> {
    let mut args = profile.base_args.clone();
    if force_dns_redir.unwrap_or(profile.uses_dns_redir) {
        args.extend(dns_redirect_args(&resolve_dns_config(dns_preset_id, custom_dns)));
    }

    if let Some(bl) = blacklist_path {
        args.push("--blacklist".into());
        args.push(bl.display().to_string());
    }

    args
}

/// GoodbyeDPI options that redirect DNS queries to the given resolver.
pub fn dns_redirect_args(dns: &CustomDnsConfig) -> Vec<String> {
    let mut args = Vec::new();
    for (flag, port_flag, ip, port) in [
        ("--dns-addr", "--dns-port", &dns.ipv4, dns.ipv4_port),
        ("--dnsv6-addr", "--dnsv6-port", &dns.ipv6, dns.ipv6_port),
    ] {
        let ip = ip.trim();
        if ip.is_empty() {
            continue;
        }
        args.push(flag.into());
        args.push(ip.to_string());
        if port > 0 {
            args.push(port_flag.into());
            args.push(port.to_string());
        }
    }
    args
}

pub fn format_args_preview(args: &[String]) -> String {
    args.iter()
        .map(|a| {
            if a.contains(' ') {
                format!("\"{a}\"")
            } else {
                a.clone()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn settings_file_path() -> PathBuf {
    let base = std::env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    base.join("peepDPI").join("settings.json")
}

pub fn load_settings() -> AppSettings {
    let path = settings_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(mut parsed) = serde_json::from_str::<AppSettings>(&content) {
            // Existing users upgrading from v1.0.3 already have settings.json on disk;
            // keep onboarding dismissed unless explicitly saved as false.
            if !content.contains("onboardingCompleted") {
                parsed.onboarding_completed = true;
            }
            if !content.contains("closeBehavior") {
                parsed.close_behavior = if parsed.minimize_to_tray {
                    "tray".into()
                } else {
                    "exit".into()
                };
            }
            let current = crate::engine::current_profile_id(&parsed.selected_profile_id).to_string();
            parsed.selected_profile_id = current;
            for id in &mut parsed.failover_profile_ids {
                *id = crate::engine::current_profile_id(id).to_string();
            }
            let mut seen = std::collections::HashSet::new();
            parsed.failover_profile_ids.retain(|id| seen.insert(id.clone()));
            return parsed;
        }
    }
    AppSettings::default()
}

pub fn save_settings(settings: &AppSettings) -> Result<(), String> {
    let path = settings_file_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Ayar klasörü oluşturulamadı: {e}"))?;
    }
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Ayarlar serileştirilemedi: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Ayarlar kaydedilemedi: {e}"))?;
    Ok(())
}

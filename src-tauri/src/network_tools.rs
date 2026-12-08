//! Browser QUIC (HTTP/3) policy management and Discord Voice / RTC diagnostics.
//!
//! GoodbyeDPI manipulates TCP streams, whereas modern Chromium browsers default
//! to QUIC (UDP port 443 / HTTP/3). Disabling QUIC via official Windows
//! enterprise policy (`QuicAllowed = 0`) forces Chromium traffic over TCP so
//! GoodbyeDPI bypass works reliably. All changes are strictly user-triggered
//! and 1-click reversible.

use crate::models::{BrowserQuicEntry, BrowserQuicStatus, DiscordVoiceReport, VoiceCheckItem};
use crate::system::{hidden_command, probe_url};
use chrono::Local;
use std::net::UdpSocket;
use std::path::PathBuf;
use std::time::{Duration, Instant};

struct BrowserDef {
    id: &'static str,
    name: &'static str,
    registry_path: &'static str,
}

const BROWSERS: &[BrowserDef] = &[
    BrowserDef {
        id: "chrome",
        name: "Google Chrome",
        registry_path: r"HKLM\SOFTWARE\Policies\Google\Chrome",
    },
    BrowserDef {
        id: "edge",
        name: "Microsoft Edge",
        registry_path: r"HKLM\SOFTWARE\Policies\Microsoft\Edge",
    },
    BrowserDef {
        id: "brave",
        name: "Brave Browser",
        registry_path: r"HKLM\SOFTWARE\Policies\BraveSoftware\Brave",
    },
    BrowserDef {
        id: "opera",
        name: "Opera / Opera GX",
        registry_path: r"HKLM\SOFTWARE\Policies\Opera Software",
    },
    BrowserDef {
        id: "vivaldi",
        name: "Vivaldi",
        registry_path: r"HKLM\SOFTWARE\Policies\Vivaldi",
    },
];

fn detect_browser_installed(id: &str) -> bool {
    let pf = std::env::var("ProgramFiles").unwrap_or_else(|_| r"C:\Program Files".into());
    let pf86 =
        std::env::var("ProgramFiles(x86)").unwrap_or_else(|_| r"C:\Program Files (x86)".into());
    let local = std::env::var("LOCALAPPDATA").unwrap_or_default();

    let candidates: Vec<PathBuf> = match id {
        "chrome" => vec![
            PathBuf::from(&pf).join(r"Google\Chrome\Application\chrome.exe"),
            PathBuf::from(&pf86).join(r"Google\Chrome\Application\chrome.exe"),
            PathBuf::from(&local).join(r"Google\Chrome\Application\chrome.exe"),
        ],
        "edge" => vec![
            PathBuf::from(&pf86).join(r"Microsoft\Edge\Application\msedge.exe"),
            PathBuf::from(&pf).join(r"Microsoft\Edge\Application\msedge.exe"),
        ],
        "brave" => vec![
            PathBuf::from(&pf).join(r"BraveSoftware\Brave-Browser\Application\brave.exe"),
            PathBuf::from(&pf86).join(r"BraveSoftware\Brave-Browser\Application\brave.exe"),
            PathBuf::from(&local).join(r"BraveSoftware\Brave-Browser\Application\brave.exe"),
        ],
        "opera" => vec![
            PathBuf::from(&local).join(r"Programs\Opera\opera.exe"),
            PathBuf::from(&local).join(r"Programs\Opera GX\opera.exe"),
            PathBuf::from(&pf).join(r"Opera\opera.exe"),
            PathBuf::from(&pf).join(r"Opera GX\opera.exe"),
        ],
        "vivaldi" => vec![
            PathBuf::from(&local).join(r"Vivaldi\Application\vivaldi.exe"),
            PathBuf::from(&pf).join(r"Vivaldi\Application\vivaldi.exe"),
        ],
        _ => Vec::new(),
    };

    candidates.iter().any(|p| p.is_file())
}

fn query_quic_disabled_policy(registry_path: &str) -> bool {
    let Ok(out) = hidden_command("reg.exe")
        .args(["query", registry_path, "/v", "QuicAllowed"])
        .output()
    else {
        return false;
    };
    if !out.status.success() {
        return false;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    parse_reg_quic_disabled(&text)
}

pub fn parse_reg_quic_disabled(reg_stdout: &str) -> bool {
    for line in reg_stdout.lines() {
        let lower = line.to_lowercase();
        if lower.contains("quicallowed") && lower.contains("reg_dword") {
            let tokens: Vec<&str> = lower.split_whitespace().collect();
            if let Some(last) = tokens.last() {
                return *last == "0x0" || *last == "0";
            }
        }
    }
    false
}

pub fn get_browser_quic_status() -> BrowserQuicStatus {
    let browsers: Vec<BrowserQuicEntry> = BROWSERS
        .iter()
        .map(|b| BrowserQuicEntry {
            id: b.id.to_string(),
            name: b.name.to_string(),
            installed: detect_browser_installed(b.id),
            quic_disabled: query_quic_disabled_policy(b.registry_path),
            registry_path: b.registry_path.to_string(),
        })
        .collect();

    let any_disabled = browsers.iter().any(|b| b.quic_disabled);
    let installed_list: Vec<&BrowserQuicEntry> = browsers.iter().filter(|b| b.installed).collect();
    let all_installed_disabled =
        !installed_list.is_empty() && installed_list.iter().all(|b| b.quic_disabled);

    BrowserQuicStatus {
        browsers,
        any_disabled,
        all_installed_disabled,
    }
}

pub fn set_browser_quic_policy(browser_id: &str, disable_quic: bool) -> Result<String, String> {
    let def = BROWSERS
        .iter()
        .find(|b| b.id == browser_id)
        .ok_or_else(|| format!("Geçersiz tarayıcı kimliği: {browser_id}"))?;

    if disable_quic {
        let out = hidden_command("reg.exe")
            .args([
                "add",
                def.registry_path,
                "/v",
                "QuicAllowed",
                "/t",
                "REG_DWORD",
                "/d",
                "0",
                "/f",
            ])
            .output()
            .map_err(|e| format!("Kayıt defteri komutu çalıştırılamadı: {e}"))?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(format!(
                "{} QUIC politikası yazılamadı (Yönetici yetkisi gerekir): {err}",
                def.name
            ));
        }
        Ok(format!(
            "{} için QUIC (HTTP/3) kapatıldı. Değişikliğin etkili olması için tarayıcıyı yeniden başlatın.",
            def.name
        ))
    } else {
        let out = hidden_command("reg.exe")
            .args(["delete", def.registry_path, "/v", "QuicAllowed", "/f"])
            .output()
            .map_err(|e| format!("Kayıt defteri komutu çalıştırılamadı: {e}"))?;
        if !out.status.success() && query_quic_disabled_policy(def.registry_path) {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(format!(
                "{} QUIC politikası kaldırılamadı: {err}",
                def.name
            ));
        }
        Ok(format!(
            "{} QUIC (HTTP/3) ayarı varsayılana döndürüldü.",
            def.name
        ))
    }
}

pub fn set_all_browsers_quic_policy(disable_quic: bool) -> Result<String, String> {
    let status = get_browser_quic_status();
    let targets: Vec<&BrowserQuicEntry> = if disable_quic {
        let inst: Vec<&BrowserQuicEntry> = status.browsers.iter().filter(|b| b.installed).collect();
        if inst.is_empty() {
            status.browsers.iter().collect()
        } else {
            inst
        }
    } else {
        status
            .browsers
            .iter()
            .filter(|b| b.quic_disabled || b.installed)
            .collect()
    };

    let mut affected = 0usize;
    for b in targets {
        set_browser_quic_policy(&b.id, disable_quic)?;
        affected += 1;
    }

    if disable_quic {
        Ok(format!(
            "{affected} tarayıcıda QUIC (HTTP/3) kapatıldı. Değişiklik için açık tarayıcıları kapatıp yeniden açın."
        ))
    } else {
        Ok(format!(
            "{affected} tarayıcıda QUIC (HTTP/3) politikası varsayılana sıfırlandı."
        ))
    }
}

/// Sends a genuine RFC 5389 STUN Binding Request over UDP to verify outbound
/// UDP NAT traversal required by Discord Voice / RTC channels.
fn probe_udp_stun() -> VoiceCheckItem {
    // Standard 20-byte RFC 5389 STUN Binding Request (Magic Cookie 0x2112A442)
    let request: [u8; 20] = [
        0x00, 0x01, 0x00, 0x00, // Type: Binding Request, Length: 0
        0x21, 0x12, 0xA4, 0x42, // Magic Cookie
        0x70, 0x65, 0x65, 0x70, 0x44, 0x50, 0x49, 0x56, 0x31, 0x30, 0x39, 0x01, // 12-byte TxID
    ];

    const STUN_SERVERS: &[(&str, &str)] = &[
        ("stun.cloudflare.com:3478", "Cloudflare STUN"),
        ("stun.l.google.com:19302", "Google STUN"),
    ];

    for &(addr, label) in STUN_SERVERS {
        let Ok(sock) = UdpSocket::bind("0.0.0.0:0") else {
            continue;
        };
        let _ = sock.set_read_timeout(Some(Duration::from_millis(2800)));
        let _ = sock.set_write_timeout(Some(Duration::from_millis(1500)));

        let start = Instant::now();
        if sock.connect(addr).is_err() {
            continue;
        }
        if sock.send(&request).is_err() {
            continue;
        }
        let mut buf = [0u8; 256];
        if let Ok(n) = sock.recv(&mut buf) {
            let elapsed = start.elapsed().as_millis() as u64;
            // Valid STUN Binding Success Response starts with 0x01 0x01 and magic cookie
            if n >= 20
                && buf[0] == 0x01
                && buf[1] == 0x01
                && buf[4..8] == [0x21, 0x12, 0xA4, 0x42]
            {
                return VoiceCheckItem {
                    id: "udp_stun".into(),
                    label: "UDP NAT / Ses (STUN)".into(),
                    ok: true,
                    latency_ms: Some(elapsed),
                    detail: format!("{label} üzerinden UDP ses yolu doğrulandı ({elapsed} ms)"),
                };
            }
        }
    }

    VoiceCheckItem {
        id: "udp_stun".into(),
        label: "UDP NAT / Ses (STUN)".into(),
        ok: false,
        latency_ms: None,
        detail: "UDP STUN yanıtı alınamadı — güvenlik duvarı, simetrik NAT veya ISS UDP kısıtlaması olabilir.".into(),
    }
}

async fn probe_discord_voice_dns() -> VoiceCheckItem {
    const VOICE_HOSTS: &[&str] = &[
        "rotterdam.discord.media:443",
        "frankfurt.discord.media:443",
        "bucharest.discord.media:443",
    ];

    let start = Instant::now();
    for &host in VOICE_HOSTS {
        if let Ok(Ok(mut addrs)) =
            tokio::time::timeout(Duration::from_millis(3200), tokio::net::lookup_host(host)).await
        {
            if let Some(first) = addrs.next() {
                let ms = start.elapsed().as_millis() as u64;
                let region = host.split('.').next().unwrap_or("eu");
                return VoiceCheckItem {
                    id: "voice_dns".into(),
                    label: "Discord Ses Sunucusu DNS".into(),
                    ok: true,
                    latency_ms: Some(ms),
                    detail: format!(
                        "{region}.discord.media çözümlendi ({} · {ms} ms)",
                        first.ip()
                    ),
                };
            }
        }
    }

    VoiceCheckItem {
        id: "voice_dns".into(),
        label: "Discord Ses Sunucusu DNS".into(),
        ok: false,
        latency_ms: None,
        detail: "Discord Avrupa ses sunucuları (*.discord.media) DNS ile çözümlenemedi.".into(),
    }
}

/// Runs a 4-point Discord Voice / RTC diagnostic (Gateway, Media, UDP STUN, Voice DNS).
pub async fn run_discord_voice_check() -> DiscordVoiceReport {
    let (gateway_res, media_res, voice_dns, udp_stun) = tokio::join!(
        probe_url("https://gateway.discord.gg", 4500),
        probe_url("https://media.discordapp.net", 4500),
        probe_discord_voice_dns(),
        tokio::task::spawn_blocking(probe_udp_stun),
    );

    let udp_item = udp_stun.unwrap_or_else(|_| VoiceCheckItem {
        id: "udp_stun".into(),
        label: "UDP NAT / Ses (STUN)".into(),
        ok: false,
        latency_ms: None,
        detail: "UDP testi tamamlanamadı.".into(),
    });

    let gateway_item = VoiceCheckItem {
        id: "voice_gateway".into(),
        label: "Discord Voice Gateway".into(),
        ok: gateway_res.ok,
        latency_ms: gateway_res.latency_ms,
        detail: gateway_res.detail,
    };

    let media_item = VoiceCheckItem {
        id: "voice_media".into(),
        label: "Discord Media / RTC".into(),
        ok: media_res.ok,
        latency_ms: media_res.latency_ms,
        detail: media_res.detail,
    };

    let checks = vec![gateway_item, media_item, voice_dns, udp_item];
    let overall_ok = checks.iter().all(|c| c.ok);
    let dns_ok = checks.iter().find(|c| c.id == "voice_dns").map(|c| c.ok).unwrap_or(false);
    let udp_ok = checks.iter().find(|c| c.id == "udp_stun").map(|c| c.ok).unwrap_or(false);

    let (rec_tr, rec_en) = if overall_ok {
        (
            "Discord ses kanalları için tüm kontroller (Gateway, Media, DNS, UDP STUN) sağlıklı görünüyor. Tarayıcıda Discord kullanıyorsanız aşağıdan tarayıcı QUIC (HTTP/3) özelliğini kapatmak ses/yayın kararlılığını artırır.".into(),
            "All 4 Discord Voice/RTC checks (Gateway, Media, Voice DNS, UDP STUN) passed. If you use Discord in a browser, disabling browser QUIC (HTTP/3) below further improves reliability.".into(),
        )
    } else if !dns_ok {
        (
            "Discord ses sunucuları (*.discord.media) DNS üzerinden çözümlenemiyor — 'RTC Bağlanıyor' hatasının en yaygın sebebidir. DNS & DoH sekmesinden Cloudflare (1.1.1.1) veya Quad9 DoH açın ya da dahili DNS kullanan bir profil seçin.".into(),
            "Discord voice servers (*.discord.media) failed DNS resolution — the most common cause of 'RTC Connecting' loops. Enable Cloudflare (1.1.1.1) or Quad9 DoH under Adapter DNS & DoH, or use a profile with Built-in DNS.".into(),
        )
    } else if !udp_ok {
        (
            "UDP STUN trafiği yanıt vermiyor — Windows Güvenlik Duvarı veya modem/ISS UDP kısıtlaması Discord ses kanallarını engelleyebilir. Ayrıca TTL içermeyen bir profil (ör. Alt. 4 veya Balanced -5) denemeniz önerilir.".into(),
            "Outbound UDP STUN traffic did not respond — Windows Firewall or router/ISP UDP filtering may block Discord Voice. Trying a non-TTL profile (e.g. Alt. 4 or Balanced -5) is also recommended.".into(),
        )
    } else {
        (
            "Discord Voice Gateway veya Media uç noktası engelleniyor. Yukarıdaki Tek Tık Discord Onarım aracını çalıştırın ve tarayıcı kullanıyorsanız QUIC (HTTP/3) politikasını kapatın.".into(),
            "Discord Voice Gateway or Media endpoints are blocked. Run the 1-Click Discord Repair tool above and disable browser QUIC (HTTP/3) if using Discord Web.".into(),
        )
    };

    DiscordVoiceReport {
        checked_at: Local::now().format("%H:%M:%S").to_string(),
        overall_ok,
        checks,
        recommendation_tr: rec_tr,
        recommendation_en: rec_en,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_reg_quic_disabled() {
        let disabled = "\nHKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\n    QuicAllowed    REG_DWORD    0x0\n";
        let enabled = "\nHKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\n    QuicAllowed    REG_DWORD    0x1\n";
        assert!(parse_reg_quic_disabled(disabled));
        assert!(!parse_reg_quic_disabled(enabled));
        assert!(!parse_reg_quic_disabled(""));
    }
}

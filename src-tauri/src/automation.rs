use crate::models::{
    ActiveNetworkInfo, DiscordEndpointCheck, NetworkProfileRule, RemoteBlacklistResult,
};
use crate::profiles::sanitize_domain;
use crate::system::{detect_primary_route_ipv4, hidden_command, probe_url};
use std::collections::HashSet;
use std::time::Duration;

const MAX_REMOTE_BLACKLIST_BYTES: usize = 1_048_576; // 1 MiB
const MAX_REMOTE_BLACKLIST_DOMAINS: usize = 15_000;

/// Normalizes a Windows executable name (e.g. "C:\...\Discord.exe" -> "discord.exe").
pub fn sanitize_process_name(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }
    let file_part = trimmed
        .rsplit(|c| c == '\\' || c == '/')
        .next()
        .unwrap_or(trimmed)
        .trim()
        .to_lowercase();
    if file_part.is_empty() || file_part.len() > 64 {
        return None;
    }
    let with_ext = if file_part.ends_with(".exe") {
        file_part
    } else {
        format!("{file_part}.exe")
    };
    if with_ext.len() < 5 || with_ext.len() > 64 {
        return None;
    }
    if with_ext
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '.' | '_' | '-'))
    {
        Some(with_ext)
    } else {
        None
    }
}

/// Returns the lowercase `.exe` names of all currently running processes using
/// native Win32 ToolHelp32 (zero subprocess spawning, sub-millisecond overhead).
#[cfg(windows)]
pub fn list_running_process_names() -> HashSet<String> {
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };

    let mut set = HashSet::new();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE || snap.is_null() {
            return set;
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

        if Process32FirstW(snap, &mut entry) != 0 {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = String::from_utf16_lossy(&entry.szExeFile[..len]).to_lowercase();
                if !name.is_empty() {
                    set.insert(name);
                }
                if Process32NextW(snap, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snap);
    }
    set
}

#[cfg(not(windows))]
pub fn list_running_process_names() -> HashSet<String> {
    HashSet::new()
}

/// Parses `netsh wlan show interfaces` stdout to extract active Wi-Fi SSID and adapter name.
pub fn parse_netsh_wlan_ssid(stdout: &str) -> (Option<String>, Option<String>) {
    let mut iface: Option<String> = None;
    let mut ssid: Option<String> = None;
    for line in stdout.lines() {
        let trimmed = line.trim();
        let Some((lhs, rhs)) = trimmed.split_once(':') else {
            continue;
        };
        let key = lhs.trim();
        let val = rhs.trim();
        if val.is_empty() {
            continue;
        }
        if key.eq_ignore_ascii_case("Name") || key.eq_ignore_ascii_case("Ad") {
            if iface.is_none() {
                iface = Some(val.to_string());
            }
        } else if key.eq_ignore_ascii_case("SSID") {
            ssid = Some(val.to_string());
            break;
        }
    }
    (ssid, iface)
}

/// Detects the current Windows network name (Wi-Fi SSID if connected via Wi-Fi,
/// otherwise the Windows active Network Connection Profile name for Ethernet).
pub fn detect_active_network() -> ActiveNetworkInfo {
    let local_ipv4 = detect_primary_route_ipv4();

    // 1. Fast Wi-Fi SSID check via netsh wlan
    if let Ok(out) = hidden_command("netsh.exe")
        .args(["wlan", "show", "interfaces"])
        .output()
    {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            let (ssid, iface) = parse_netsh_wlan_ssid(&text);
            if let Some(ssid_name) = ssid {
                return ActiveNetworkInfo {
                    network_name: Some(ssid_name),
                    connection_type: "wifi".into(),
                    interface_name: iface,
                    local_ipv4,
                };
            }
        }
    }

    // 2. Fallback to Windows NetConnectionProfile (works for Ethernet & Wi-Fi)
    let ps = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
    $p = Get-NetConnectionProfile -ErrorAction SilentlyContinue | Where-Object { $_.IPv4Connectivity -ne 'Disconnected' } | Select-Object -First 1
    if ($p) {
        [PSCustomObject]@{
            name = [string]$p.Name
            iface = [string]$p.InterfaceAlias
        } | ConvertTo-Json -Compress
    }
} catch {}
"#;
    if let Ok(out) = hidden_command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", ps])
        .output()
    {
        let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) {
            let name = v
                .get("name")
                .and_then(|s| s.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from);
            let iface = v
                .get("iface")
                .and_then(|s| s.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from);
            let conn_type = iface
                .as_deref()
                .map(|i| {
                    let lower = i.to_lowercase();
                    if lower.contains("wi-fi") || lower.contains("wifi") || lower.contains("wlan") {
                        "wifi"
                    } else if lower.contains("ethernet") || lower.contains("lan") {
                        "ethernet"
                    } else {
                        "unknown"
                    }
                })
                .unwrap_or("unknown")
                .to_string();
            return ActiveNetworkInfo {
                network_name: name,
                connection_type: conn_type,
                interface_name: iface,
                local_ipv4,
            };
        }
    }

    ActiveNetworkInfo {
        network_name: None,
        connection_type: "unknown".into(),
        interface_name: None,
        local_ipv4,
    }
}

/// Finds the first matching per-network rule (case-insensitive exact match or `*` prefix/suffix wildcard).
pub fn match_network_rule<'a>(
    network_name: &str,
    rules: &'a [NetworkProfileRule],
) -> Option<&'a NetworkProfileRule> {
    let target = network_name.trim().to_lowercase();
    if target.is_empty() {
        return None;
    }

    // Exact match first
    if let Some(exact) = rules
        .iter()
        .find(|r| r.network_name.trim().to_lowercase() == target)
    {
        return Some(exact);
    }

    // Simple wildcard support (e.g. "iPhone*", "*Guest*")
    rules.iter().find(|r| {
        let pat = r.network_name.trim().to_lowercase();
        if !pat.contains('*') {
            return false;
        }
        if pat == "*" {
            return true;
        }
        if let Some(inner) = pat.strip_prefix('*').and_then(|s| s.strip_suffix('*')) {
            !inner.is_empty() && target.contains(inner)
        } else if let Some(prefix) = pat.strip_suffix('*') {
            !prefix.is_empty() && target.starts_with(prefix)
        } else if let Some(suffix) = pat.strip_prefix('*') {
            !suffix.is_empty() && target.ends_with(suffix)
        } else {
            false
        }
    })
}

/// Validates a remote blacklist URL (HTTPS only, blocks loopback / link-local / private hosts).
pub fn validate_remote_blacklist_url(raw_url: &str) -> Result<String, String> {
    let trimmed = raw_url.trim();
    if !trimmed.starts_with("https://") {
        return Err(
            "Güvenlik nedeniyle yalnızca https:// ile başlayan uzak domain listesi adresleri desteklenir."
                .into(),
        );
    }
    let rest = trimmed.trim_start_matches("https://");
    let host_port = rest.split('/').next().unwrap_or("");
    let host = host_port
        .split('@')
        .last()
        .unwrap_or(host_port)
        .split(':')
        .next()
        .unwrap_or("")
        .to_lowercase();

    if host.is_empty()
        || !host.contains('.')
        || host == "localhost"
        || host.ends_with(".local")
        || host.starts_with("127.")
        || host.starts_with("10.")
        || host.starts_with("192.168.")
        || host.starts_with("169.254.")
        || host.starts_with('[')
    {
        return Err("Geçersiz veya yerel ağ adresi; lütfen herkese açık bir HTTPS adresi girin.".into());
    }

    Ok(trimmed.to_string())
}

/// Parses plain-text domain list content (ignoring `#`, `//`, `!` comments and invalid tokens).
pub fn parse_blacklist_text(content: &str) -> Vec<String> {
    let mut domains: Vec<String> = Vec::new();
    for line in content.lines() {
        let no_hash = line.split('#').next().unwrap_or("");
        let bytes = no_hash.as_bytes();
        let mut end = bytes.len();
        let mut i = 0;
        while i + 1 < bytes.len() {
            if bytes[i] == b'/' && bytes[i + 1] == b'/' && (i == 0 || bytes[i - 1] != b':') {
                end = i;
                break;
            }
            i += 1;
        }
        let stripped = no_hash[..end].trim();
        if stripped.is_empty() || stripped.starts_with('!') {
            continue;
        }
        for token in stripped.split(|c: char| c.is_whitespace() || c == ',' || c == ';') {
            let t = token.trim();
            if t.is_empty() {
                continue;
            }
            // Skip hosts-file leading IP tokens like 0.0.0.0 / 127.0.0.1
            if t == "0.0.0.0" || t == "127.0.0.1" || t == "::1" {
                continue;
            }
            if let Some(clean) = sanitize_domain(t) {
                domains.push(clean);
                if domains.len() >= MAX_REMOTE_BLACKLIST_DOMAINS * 2 {
                    break;
                }
            }
        }
    }
    domains.sort();
    domains.dedup();
    domains.truncate(MAX_REMOTE_BLACKLIST_DOMAINS);
    domains
}

/// Fetches a remote HTTPS plain-text domain list safely (1 MiB cap, 12s timeout).
pub async fn fetch_remote_blacklist(raw_url: &str) -> Result<RemoteBlacklistResult, String> {
    let url = validate_remote_blacklist_url(raw_url)?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .connect_timeout(Duration::from_secs(8))
        .redirect(reqwest::redirect::Policy::limited(4))
        .user_agent(format!("peepDPI/{}", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("HTTP istemcisi başlatılamadı: {e}"))?;

    let mut resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Uzak liste indirilemedi: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Uzak liste sunucusu hata döndürdü (HTTP {}).",
            resp.status().as_u16()
        ));
    }

    let mut buf: Vec<u8> = Vec::new();
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("Liste okunurken bağlantı kesildi: {e}"))?
    {
        if buf.len() + chunk.len() > MAX_REMOTE_BLACKLIST_BYTES {
            return Err("Uzak domain listesi 1 MB sınırını aşıyor.".into());
        }
        buf.extend_from_slice(&chunk);
    }

    let text = String::from_utf8_lossy(&buf);
    let domains = parse_blacklist_text(&text);
    if domains.is_empty() {
        return Err("İndirilen dosyada geçerli alan adı bulunamadı.".into());
    }

    Ok(RemoteBlacklistResult {
        url,
        fetched_count: domains.len(),
        domains,
    })
}

/// Concurrently probes all 4 critical Discord endpoints to isolate "Update failed - retrying" issues.
pub async fn probe_discord_endpoints() -> Vec<DiscordEndpointCheck> {
    const TARGETS: &[(&str, &str)] = &[
        ("Discord Web & API", "https://discord.com"),
        ("Discord Desktop Updater", "https://updates.discord.com"),
        ("Discord Gateway", "https://gateway.discord.gg"),
        ("Discord CDN", "https://cdn.discordapp.com"),
    ];

    let mut join_set = tokio::task::JoinSet::new();
    for (idx, &(label, url)) in TARGETS.iter().enumerate() {
        join_set.spawn(async move {
            let res = probe_url(url, 4800).await;
            (
                idx,
                DiscordEndpointCheck {
                    label: label.to_string(),
                    url: url.to_string(),
                    ok: res.ok,
                    latency_ms: res.latency_ms,
                    http_status: res.http_status,
                    detail: res.detail,
                },
            )
        });
    }

    let mut indexed = Vec::with_capacity(TARGETS.len());
    while let Some(res) = join_set.join_next().await {
        if let Ok(pair) = res {
            indexed.push(pair);
        }
    }
    indexed.sort_by_key(|(i, _)| *i);
    indexed.into_iter().map(|(_, item)| item).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sanitize_process_name() {
        assert_eq!(
            sanitize_process_name("C:\\Program Files\\Discord\\Discord.exe"),
            Some("discord.exe".into())
        );
        assert_eq!(sanitize_process_name("vgc"), Some("vgc.exe".into()));
        assert_eq!(sanitize_process_name("bad;cmd.exe"), None);
        assert_eq!(sanitize_process_name("   "), None);
    }

    #[test]
    fn test_parse_netsh_wlan_ssid() {
        let sample = "
    Ad                     : Wi-Fi
    Durum                  : bağlandı
    SSID                   : Superonline_5G
    BSSID                  : aa:bb:cc:dd:ee:ff
";
        let (ssid, iface) = parse_netsh_wlan_ssid(sample);
        assert_eq!(ssid, Some("Superonline_5G".into()));
        assert_eq!(iface, Some("Wi-Fi".into()));
    }

    #[test]
    fn test_match_network_rule_exact_and_wildcard() {
        let rules = vec![
            NetworkProfileRule {
                id: "1".into(),
                network_name: "Ev_WiFi".into(),
                action: "profile".into(),
                profile_id: Some("superonline_alt4".into()),
            },
            NetworkProfileRule {
                id: "2".into(),
                network_name: "iPhone*".into(),
                action: "profile".into(),
                profile_id: Some("turkey_default".into()),
            },
        ];
        assert_eq!(
            match_network_rule("ev_wifi", &rules).map(|r| r.id.as_str()),
            Some("1")
        );
        assert_eq!(
            match_network_rule("iPhone 15 Pro", &rules).map(|r| r.id.as_str()),
            Some("2")
        );
        assert!(match_network_rule("OfficeNet", &rules).is_none());
    }

    #[test]
    fn test_parse_blacklist_text_and_url_validation() {
        let txt = "# comment\nhttps://Discord.com/app\n0.0.0.0 roblox.com\ndiscord.com\ninvalid domain!\n";
        let parsed = parse_blacklist_text(txt);
        assert_eq!(
            parsed,
            vec!["discord.com".to_string(), "roblox.com".to_string()]
        );
        assert!(validate_remote_blacklist_url("http://example.com/list.txt").is_err());
        assert!(validate_remote_blacklist_url("https://127.0.0.1/list.txt").is_err());
        assert!(validate_remote_blacklist_url("https://raw.githubusercontent.com/user/repo/main/list.txt").is_ok());
    }
}

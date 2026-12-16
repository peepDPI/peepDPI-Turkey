use crate::models::{
    GithubRelease, ReleaseAsset, UpdateCheckResult, UpdateDownloadProgress,
};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::io::AsyncWriteExt;

#[cfg(not(feature = "global"))]
pub const GITHUB_OWNER: &str = "peepDPI";
#[cfg(not(feature = "global"))]
pub const GITHUB_REPO: &str = "peepDPI-Turkey";
#[cfg(not(feature = "global"))]
pub const REPO_URL: &str = "https://github.com/peepDPI/peepDPI-Turkey";

#[cfg(feature = "global")]
pub const GITHUB_OWNER: &str = "peepDPI";
#[cfg(feature = "global")]
pub const GITHUB_REPO: &str = "peepDPI-Global";
#[cfg(feature = "global")]
pub const REPO_URL: &str = "https://github.com/peepDPI/peepDPI-Global";

pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Deserialize)]
struct RawGhAsset {
    name: String,
    browser_download_url: String,
    size: u64,
    #[serde(default)]
    download_count: u64,
}

#[derive(Debug, Deserialize)]
struct RawGhRelease {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    published_at: Option<String>,
    html_url: String,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    assets: Vec<RawGhAsset>,
}

fn build_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .connect_timeout(Duration::from_secs(12))
        .user_agent(format!("peepDPI/{CURRENT_VERSION} (+{REPO_URL})"))
        .build()
        .map_err(|e| format!("HTTP istemcisi başlatılamadı: {e}"))
}

/// Parses `v1.2.3` / `1.2.3-beta.1` into the numeric core and the pre-release part.
fn parse_semver(ver: &str) -> ((u64, u64, u64), Option<&str>) {
    let cleaned = ver
        .trim()
        .trim_start_matches('v')
        .trim_start_matches('V');
    let cleaned = cleaned.split('+').next().unwrap_or(cleaned);
    let (base, pre) = match cleaned.split_once('-') {
        Some((base, pre)) if !pre.is_empty() => (base, Some(pre)),
        _ => (cleaned.trim_end_matches('-'), None),
    };
    let mut parts = base.split('.').map(|s| s.parse::<u64>().unwrap_or(0));
    (
        (
            parts.next().unwrap_or(0),
            parts.next().unwrap_or(0),
            parts.next().unwrap_or(0),
        ),
        pre,
    )
}

/// SemVer precedence for pre-release parts: numeric identifiers compare as numbers,
/// numeric ones sort before text ones, and a longer list wins when all shared ones match.
fn compare_prerelease(a: &str, b: &str) -> std::cmp::Ordering {
    use std::cmp::Ordering;
    let mut left = a.split('.');
    let mut right = b.split('.');
    loop {
        match (left.next(), right.next()) {
            (None, None) => return Ordering::Equal,
            (None, Some(_)) => return Ordering::Less,
            (Some(_), None) => return Ordering::Greater,
            (Some(x), Some(y)) => {
                let ord = match (x.parse::<u64>(), y.parse::<u64>()) {
                    (Ok(n), Ok(m)) => n.cmp(&m),
                    (Ok(_), Err(_)) => Ordering::Less,
                    (Err(_), Ok(_)) => Ordering::Greater,
                    (Err(_), Err(_)) => x.cmp(y),
                };
                if ord != Ordering::Equal {
                    return ord;
                }
            }
        }
    }
}

/// True when `latest` is a later version than `current`. A release outranks its own
/// pre-releases, so `v1.2.0` is an update for `1.2.0-beta.1`.
pub fn is_newer_version(latest: &str, current: &str) -> bool {
    use std::cmp::Ordering;
    let (latest_core, latest_pre) = parse_semver(latest);
    let (current_core, current_pre) = parse_semver(current);
    match latest_core.cmp(&current_core) {
        Ordering::Greater => true,
        Ordering::Less => false,
        Ordering::Equal => match (latest_pre, current_pre) {
            (None, Some(_)) => true,
            (Some(a), Some(b)) => compare_prerelease(a, b) == Ordering::Greater,
            _ => false,
        },
    }
}

fn map_raw_release(r: RawGhRelease) -> GithubRelease {
    let title = r
        .name
        .filter(|n| !n.trim().is_empty())
        .unwrap_or_else(|| r.tag_name.clone());
    GithubRelease {
        tag_name: r.tag_name,
        name: title,
        body: r.body.unwrap_or_default(),
        published_at: r.published_at.unwrap_or_default(),
        html_url: r.html_url,
        prerelease: r.prerelease,
        assets: r
            .assets
            .into_iter()
            .map(|a| ReleaseAsset {
                name: a.name,
                download_url: a.browser_download_url,
                size: a.size,
                download_count: a.download_count,
            })
            .collect(),
    }
}

fn merge_latest_into_releases(
    latest: Option<GithubRelease>,
    list: Vec<GithubRelease>,
) -> Vec<GithubRelease> {
    let mut merged: Vec<GithubRelease> = Vec::with_capacity(list.len() + 1);
    if let Some(rel) = latest {
        merged.push(rel);
    }
    for item in list {
        if !merged
            .iter()
            .any(|existing| existing.tag_name.eq_ignore_ascii_case(&item.tag_name))
        {
            merged.push(item);
        }
    }
    merged
}

pub async fn fetch_latest_release() -> Result<GithubRelease, String> {
    let url = format!(
        "https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/releases/latest"
    );
    let client = build_client(15)?;
    let resp = client
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| format!("GitHub Releases bağlantısı başarısız: {e}"))?;

    if !resp.status().is_success() {
        let code = resp.status().as_u16();
        return Err(if code == 403 {
            "GitHub API istek limiti aşıldı, biraz sonra tekrar deneyin.".into()
        } else if code == 404 {
            "Henüz yayımlanmış bir GitHub Release bulunamadı.".into()
        } else {
            format!("GitHub API hata döndürdü (HTTP {code}).")
        });
    }

    let text = resp
        .text()
        .await
        .map_err(|e| format!("Release yanıtı okunamadı: {e}"))?;
    let raw: RawGhRelease = serde_json::from_str(&text)
        .map_err(|e| format!("Release verisi ayrıştırılamadı: {e}"))?;
    Ok(map_raw_release(raw))
}

async fn fetch_releases_list_only() -> Result<Vec<GithubRelease>, String> {
    let url = format!(
        "https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/releases?per_page=20"
    );
    let client = build_client(15)?;
    let resp = client
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| format!("GitHub Releases bağlantısı başarısız: {e}"))?;

    if !resp.status().is_success() {
        let code = resp.status().as_u16();
        return Err(if code == 403 {
            "GitHub API istek limiti aşıldı, biraz sonra tekrar deneyin.".into()
        } else if code == 404 {
            "Henüz yayımlanmış bir GitHub Release bulunamadı.".into()
        } else {
            format!("GitHub API hata döndürdü (HTTP {code}).")
        });
    }

    let text = resp
        .text()
        .await
        .map_err(|e| format!("Release yanıtı okunamadı: {e}"))?;

    let raw: Vec<RawGhRelease> = serde_json::from_str(&text)
        .map_err(|e| format!("Release verisi ayrıştırılamadı: {e}"))?;

    Ok(stable_releases(raw))
}

/// Drafts and pre-releases (betas) are never shown in the app or offered as updates.
fn stable_releases(raw: Vec<RawGhRelease>) -> Vec<GithubRelease> {
    raw.into_iter()
        .filter(|r| !r.draft && !r.prerelease)
        .map(map_raw_release)
        .collect()
}

pub async fn fetch_releases() -> Result<Vec<GithubRelease>, String> {
    let (latest_res, list_res) = tokio::join!(fetch_latest_release(), fetch_releases_list_only());
    match (latest_res, list_res) {
        (Ok(latest), Ok(list)) => Ok(merge_latest_into_releases(Some(latest), list)),
        (Err(_), Ok(list)) => Ok(list),
        (Ok(latest), Err(_)) => Ok(vec![latest]),
        (Err(_), Err(e)) => Err(e),
    }
}

fn pick_installer_asset(assets: &[ReleaseAsset]) -> Option<&ReleaseAsset> {
    assets
        .iter()
        .find(|a| {
            let lower = a.name.to_lowercase();
            lower.ends_with("-setup.exe") || lower.ends_with("_setup.exe")
        })
        .or_else(|| {
            assets
                .iter()
                .find(|a| a.name.to_lowercase().ends_with(".exe"))
        })
}

fn pick_checksum_asset(assets: &[ReleaseAsset]) -> Option<&ReleaseAsset> {
    assets
        .iter()
        .find(|a| a.name.eq_ignore_ascii_case("SHA256SUMS.txt"))
}

pub async fn check_for_updates() -> Result<UpdateCheckResult, String> {
    let latest = match fetch_latest_release().await {
        Ok(rel) => rel,
        Err(_) => {
            let releases = fetch_releases_list_only().await?;
            releases
                .iter()
                .find(|r| !r.prerelease)
                .or_else(|| releases.first())
                .cloned()
                .ok_or_else(|| "Henüz yayımlanmış sürüm bulunamadı.".to_string())?
        }
    };

    let update_available = is_newer_version(&latest.tag_name, CURRENT_VERSION);
    let asset = pick_installer_asset(&latest.assets);
    let checksum = pick_checksum_asset(&latest.assets);

    Ok(UpdateCheckResult {
        current_version: format!("v{CURRENT_VERSION}"),
        latest_version: latest.tag_name.clone(),
        update_available,
        release_name: latest.name.clone(),
        release_notes: latest.body.clone(),
        published_at: latest.published_at.clone(),
        download_url: asset.map(|a| a.download_url.clone()),
        asset_name: asset.map(|a| a.name.clone()),
        asset_size: asset.map(|a| a.size),
        checksum_url: checksum.map(|c| c.download_url.clone()),
        html_url: latest.html_url.clone(),
    })
}

fn parse_expected_sha256(sums_text: &str, asset_name: &str) -> Option<String> {
    let cleaned = sums_text.trim_start_matches('\u{feff}');
    for line in cleaned.lines() {
        let trimmed = line.trim().trim_start_matches('\u{feff}');
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let mut parts = trimmed.split_whitespace();
        let (Some(hash), Some(file)) = (parts.next(), parts.next()) else {
            continue;
        };
        let file = file.trim_start_matches('*');
        if file.eq_ignore_ascii_case(asset_name)
            && hash.len() == 64
            && hash.chars().all(|c| c.is_ascii_hexdigit())
        {
            return Some(hash.to_lowercase());
        }
    }
    None
}

/// Checks a downloaded installer's SHA-256 against the release's `SHA256SUMS.txt`.
/// Fails closed: a missing entry is treated exactly like a mismatch.
fn verify_against_sums(sums_text: &str, asset_name: &str, actual_hash: &str) -> Result<(), String> {
    let expected_hash = parse_expected_sha256(sums_text, asset_name).ok_or_else(|| {
        format!(
            "SHA256SUMS.txt içinde {asset_name} için geçerli bir SHA-256 kaydı yok. Kurulum güvenlik nedeniyle iptal edildi."
        )
    })?;
    if !expected_hash.eq_ignore_ascii_case(actual_hash) {
        return Err(format!(
            "SHA-256 doğrulaması başarısız! Dosya bozulmuş veya değiştirilmiş olabilir. Beklenen: {}, Hesaplanan: {}. Kurulum güvenlik nedeniyle iptal edildi.",
            &expected_hash[..12],
            actual_hash.get(..12).unwrap_or(actual_hash)
        ));
    }
    Ok(())
}

/// Downloads the installer and verifies it against `SHA256SUMS.txt`.
/// Returns the installer path and its verified SHA-256; any missing or
/// failed integrity check is an error, so callers never run an unverified file.
pub async fn download_installer(
    app: &AppHandle,
    download_url: &str,
    asset_name: &str,
    checksum_url: Option<&str>,
) -> Result<(PathBuf, String), String> {
    let allowed_prefix = format!(
        "https://github.com/{GITHUB_OWNER}/{GITHUB_REPO}/releases/download/"
    );
    if !download_url.starts_with(&allowed_prefix) {
        return Err("Yalnızca resmi peepDPI GitHub Releases bağlantıları indirilebilir.".into());
    }
    let cs_url = checksum_url.ok_or_else(|| {
        "Bu sürümde SHA256SUMS.txt bulunamadı; doğrulanamayan güncelleme kurulmaz. Lütfen kurulum dosyasını GitHub Releases sayfasından elle indirip doğrulayın.".to_string()
    })?;
    if !cs_url.starts_with(&allowed_prefix) {
        return Err("Geçersiz SHA256SUMS.txt bağlantı kaynağı.".into());
    }

    let safe_name: String = asset_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' '))
        .collect();
    if !safe_name.to_lowercase().ends_with(".exe") {
        return Err("Güncelleme dosyası geçerli bir .exe kurulum paketi değil.".into());
    }

    let client = build_client(300)?;

    // Fetch the checksum list before the installer so a release without a
    // usable SHA256SUMS.txt is rejected without downloading anything.
    let cs_resp = client
        .get(cs_url)
        .send()
        .await
        .map_err(|e| format!("SHA256SUMS.txt indirilemedi: {e}"))?;
    if !cs_resp.status().is_success() {
        return Err(format!(
            "SHA256SUMS.txt indirilemedi (HTTP {}). Kurulum güvenlik nedeniyle iptal edildi.",
            cs_resp.status().as_u16()
        ));
    }
    let sums_text = cs_resp
        .text()
        .await
        .map_err(|e| format!("SHA256SUMS.txt okunamadı: {e}"))?;
    if parse_expected_sha256(&sums_text, asset_name).is_none() {
        return Err(format!(
            "SHA256SUMS.txt içinde {asset_name} için geçerli bir SHA-256 kaydı yok. Kurulum güvenlik nedeniyle iptal edildi."
        ));
    }

    let update_dir = std::env::temp_dir().join("peepDPI-update");
    tokio::fs::create_dir_all(&update_dir)
        .await
        .map_err(|e| format!("Geçici güncelleme klasörü oluşturulamadı: {e}"))?;
    let dest_path = update_dir.join(&safe_name);

    let _ = app.emit(
        "update-download-progress",
        UpdateDownloadProgress {
            downloaded: 0,
            total: None,
            percent: 0.0,
            status: "Güncelleme indiriliyor...".into(),
        },
    );

    let mut resp = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("İndirme başlatılamadı: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "İndirme başarısız oldu (HTTP {}).",
            resp.status().as_u16()
        ));
    }

    let total = resp.content_length();
    let mut file = tokio::fs::File::create(&dest_path)
        .await
        .map_err(|e| format!("Kurulum dosyası oluşturulamadı: {e}"))?;

    let mut hasher = Sha256::new();
    let mut downloaded: u64 = 0;
    let mut last_emit = Instant::now();

    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("İndirme sırasında bağlantı kesildi: {e}"))?
    {
        hasher.update(&chunk);
        file.write_all(&chunk)
            .await
            .map_err(|e| format!("Dosyaya yazılamadı: {e}"))?;
        downloaded += chunk.len() as u64;

        if last_emit.elapsed() >= Duration::from_millis(80) {
            let percent = total
                .map(|t| {
                    if t > 0 {
                        (downloaded as f64 / t as f64) * 100.0
                    } else {
                        0.0
                    }
                })
                .unwrap_or(0.0);
            let _ = app.emit(
                "update-download-progress",
                UpdateDownloadProgress {
                    downloaded,
                    total,
                    percent,
                    status: "İndiriliyor...".into(),
                },
            );
            last_emit = Instant::now();
        }
    }

    file.flush()
        .await
        .map_err(|e| format!("Dosya tamamlanamadı: {e}"))?;
    drop(file);

    let digest = hasher.finalize();
    let actual_hash: String = digest.iter().map(|b| format!("{b:02x}")).collect();

    let _ = app.emit(
        "update-download-progress",
        UpdateDownloadProgress {
            downloaded,
            total: total.or(Some(downloaded)),
            percent: 100.0,
            status: "SHA-256 bütünlüğü doğrulanıyor...".into(),
        },
    );

    if let Err(e) = verify_against_sums(&sums_text, asset_name, &actual_hash) {
        let _ = tokio::fs::remove_file(&dest_path).await;
        return Err(e);
    }

    let _ = app.emit(
        "update-download-progress",
        UpdateDownloadProgress {
            downloaded,
            total: total.or(Some(downloaded)),
            percent: 100.0,
            status: "SHA-256 doğrulandı — otomatik güncelleniyor ve yeniden başlatılıyor...".into(),
        },
    );

    Ok((dest_path, actual_hash))
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;

        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((triple >> 6) & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(triple & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

fn encode_powershell_utf16le_base64(script: &str) -> String {
    let mut utf16_bytes = Vec::with_capacity(script.len() * 2);
    for unit in script.encode_utf16() {
        utf16_bytes.extend_from_slice(&unit.to_le_bytes());
    }
    encode_base64(&utf16_bytes)
}

#[cfg(windows)]
fn ps_single_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

#[cfg(windows)]
pub fn launch_inplace_update(
    installer_path: &Path,
    reconnect_after: bool,
    is_admin: bool,
) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};

    // NOTE: Do NOT combine DETACHED_PROCESS (0x00000008) with CREATE_NO_WINDOW for powershell.exe;
    // Windows PowerShell 5.1 silently exits before running -EncodedCommand when detached from console host.
    // CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP hides the window cleanly and survives parent exit.
    const CREATE_NO_WINDOW: u32 = 0x08000000;
    const CREATE_NEW_PROCESS_GROUP: u32 = 0x00000200;

    let current_pid = std::process::id();
    let current_exe = std::env::current_exe()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();
    let installer_str = installer_path.to_string_lossy().to_string();
    let log_path = std::env::temp_dir()
        .join("peepDPI-update")
        .join("update.log")
        .to_string_lossy()
        .to_string();

    let args_literal = if reconnect_after {
        "@('--updated', '--autoconnect')"
    } else {
        "@('--updated')"
    };

    let script = format!(
        r#"$ErrorActionPreference = 'SilentlyContinue'
$oldPid = {current_pid}
$installer = {installer_q}
$fallbackExe = {fallback_q}
$logFile = {log_q}
$launchArgs = {args_literal}
$isAdmin = {is_admin_ps}

function Write-Log($msg) {{
  try {{
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Add-Content -LiteralPath $logFile -Value "[$ts] $msg" -Encoding UTF8
  }} catch {{}}
}}

Write-Log "peepDPI otomatik guncelleme baslatildi (oldPid=$oldPid, isAdmin=$isAdmin)"

for ($i = 0; $i -lt 100; $i++) {{
  if (-not (Get-Process -Id $oldPid -ErrorAction SilentlyContinue)) {{ break }}
  Start-Sleep -Milliseconds 150
}}
Start-Sleep -Milliseconds 500

$exitCode = -1
for ($attempt = 1; $attempt -le 2; $attempt++) {{
  Write-Log "NSIS sessiz otomatik guncelleme denemesi #$attempt (/S /UPDATE)"
  try {{
    if ($isAdmin) {{
      $p = Start-Process -FilePath $installer -ArgumentList '/S', '/UPDATE' -Wait -PassThru -WindowStyle Hidden -ErrorAction Stop
    }} else {{
      $p = Start-Process -FilePath $installer -ArgumentList '/S', '/UPDATE' -Verb RunAs -Wait -PassThru -ErrorAction Stop
    }}
    if ($null -ne $p) {{ $exitCode = [int]$p.ExitCode }}
  }} catch {{
    Write-Log "Kurulum baslatma hatasi: $($_.Exception.Message)"
    $exitCode = -1
  }}
  Write-Log "NSIS cikis kodu: $exitCode"
  if ($exitCode -eq 0) {{ break }}
  Start-Sleep -Milliseconds 1500
}}

if ($exitCode -ne 0) {{
  Write-Log "Sessiz guncelleme basarisiz ($exitCode), pasif kurulum (/P /UPDATE) aciliyor"
  try {{
    $p2 = Start-Process -FilePath $installer -ArgumentList '/P', '/UPDATE' -Wait -PassThru -ErrorAction Stop
    if ($null -ne $p2) {{ $exitCode = [int]$p2.ExitCode }}
  }} catch {{
    Write-Log "Pasif kurulum hatasi: $($_.Exception.Message)"
  }}
}}

$targetExe = $null
foreach ($regPath in @('HKLM:\Software\peepdpi\peepDPI', 'HKLM:\Software\WOW6432Node\peepdpi\peepDPI')) {{
  try {{
    $regDir = (Get-ItemProperty -Path $regPath -ErrorAction SilentlyContinue).'(default)'
    if ($regDir) {{
      $cand = Join-Path $regDir 'peepdpi.exe'
      if (Test-Path -LiteralPath $cand) {{
        $targetExe = $cand
        break
      }}
    }}
  }} catch {{}}
}}

if (-not $targetExe) {{
  $pf = Join-Path $env:ProgramFiles 'peepDPI\peepdpi.exe'
  if (Test-Path -LiteralPath $pf) {{ $targetExe = $pf }}
}}
if (-not $targetExe -and $fallbackExe -and (Test-Path -LiteralPath $fallbackExe)) {{
  $targetExe = $fallbackExe
}}

if ($targetExe) {{
  $workDir = Split-Path -Parent $targetExe
  Write-Log "Uygulama yeniden baslatiliyor: $targetExe ($($launchArgs -join ' '))"
  try {{
    Start-Process -FilePath $targetExe -ArgumentList $launchArgs -WorkingDirectory $workDir -ErrorAction Stop
  }} catch {{
    Write-Log "Yeniden baslatma hatasi: $($_.Exception.Message)"
  }}
}} else {{
  Write-Log "HATA: Yeniden baslatilacak peepdpi.exe bulunamadi."
}}

if ($exitCode -eq 0) {{
  Start-Sleep -Milliseconds 500
  Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue
}}
"#,
        current_pid = current_pid,
        installer_q = ps_single_quote(&installer_str),
        fallback_q = ps_single_quote(&current_exe),
        log_q = ps_single_quote(&log_path),
        args_literal = args_literal,
        is_admin_ps = if is_admin { "$true" } else { "$false" },
    );

    let encoded = encode_powershell_utf16le_base64(&script);
    let ps_exe = std::env::var("SystemRoot")
        .map(|root| {
            PathBuf::from(root)
                .join("System32")
                .join("WindowsPowerShell")
                .join("v1.0")
                .join("powershell.exe")
        })
        .ok()
        .filter(|p| p.is_file())
        .unwrap_or_else(|| PathBuf::from("powershell.exe"));

    Command::new(ps_exe)
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-WindowStyle",
            "Hidden",
            "-EncodedCommand",
            &encoded,
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP)
        .spawn()
        .map_err(|e| format!("Otomatik güncelleme yardımcısı başlatılamadı: {e}"))?;

    Ok(())
}

#[cfg(not(windows))]
pub fn launch_inplace_update(
    _installer_path: &Path,
    _reconnect_after: bool,
    _is_admin: bool,
) -> Result<(), String> {
    Err("Yalnızca Windows desteklenir.".into())
}

/// Only official links may be handed to the shell: the GitHub organization or the
/// website. Prefixes end in "/" so look-alike hosts such as "peepdpi.com.example"
/// or "github.com/peepDPI-fake" are rejected.
fn is_official_url(url: &str) -> bool {
    url.starts_with(&format!("{REPO_URL}/"))
        || url == REPO_URL
        || url.starts_with("https://github.com/peepDPI/")
        || url == "https://peepdpi.com"
        || url.starts_with("https://peepdpi.com/")
}

#[cfg(windows)]
pub fn open_repo_url(url: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    if !is_official_url(url) {
        return Err("Yalnızca resmi peepDPI bağlantıları açılabilir.".into());
    }

    let verb: Vec<u16> = OsStr::new("open").encode_wide().chain(Some(0)).collect();
    let target: Vec<u16> = OsStr::new(url).encode_wide().chain(Some(0)).collect();

    let res = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            target.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    if (res as isize) <= 32 {
        return Err("Tarayıcı açılamadı.".into());
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn open_repo_url(_url: &str) -> Result<(), String> {
    Err("Yalnızca Windows desteklenir.".into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn version_comparison_handles_prereleases() {
        use super::is_newer_version as newer;
        assert!(newer("v1.2.0", "1.1.2"));
        assert!(!newer("v1.1.2", "1.1.2"));
        assert!(!newer("v1.1.2", "1.2.0-beta.1"));
        assert!(newer("v1.2.0-beta.1", "1.1.2"));
        assert!(newer("v1.2.0", "1.2.0-beta.1"));
        assert!(!newer("v1.2.0-beta.1", "1.2.0"));
        assert!(newer("v1.2.0-beta.2", "1.2.0-beta.1"));
        assert!(newer("v1.2.0-beta.10", "1.2.0-beta.2"));
        assert!(newer("v1.2.0-rc.1", "1.2.0-beta.3"));
        assert!(!newer("v1.2.0-beta.1", "1.2.0-beta.1"));
        assert!(newer("V1.10.0", "1.9.9"));
    }

    #[test]
    fn release_list_hides_betas_and_drafts() {
        let json = r#"[
            {"tag_name":"v1.2.0","html_url":"https://x/1","prerelease":false,"draft":false},
            {"tag_name":"v1.2.0-beta.2","html_url":"https://x/2","prerelease":true,"draft":false},
            {"tag_name":"v1.3.0","html_url":"https://x/3","prerelease":false,"draft":true},
            {"tag_name":"v1.1.2","html_url":"https://x/4"}
        ]"#;
        let raw: Vec<super::RawGhRelease> = serde_json::from_str(json).unwrap();
        let tags: Vec<String> = super::stable_releases(raw)
            .into_iter()
            .map(|r| r.tag_name)
            .collect();
        assert_eq!(tags, vec!["v1.2.0", "v1.1.2"]);
    }

    #[test]
    fn official_url_check_rejects_look_alikes() {
        use super::{is_official_url, REPO_URL};
        assert!(is_official_url(REPO_URL));
        assert!(is_official_url(&format!("{REPO_URL}/releases/latest")));
        assert!(is_official_url("https://github.com/peepDPI/peepDPI-Global/wiki"));
        assert!(is_official_url("https://peepdpi.com"));
        assert!(is_official_url("https://peepdpi.com/indir"));
        assert!(!is_official_url("https://peepdpi.com.evil.example/x"));
        assert!(!is_official_url("https://peepdpi.community"));
        assert!(!is_official_url("https://github.com/peepDPI-fake/x"));
        assert!(!is_official_url("http://peepdpi.com/"));
        assert!(!is_official_url("file:///C:/Windows/System32/cmd.exe"));
    }

    use super::*;

    #[test]
    fn test_is_newer_version() {
        assert!(is_newer_version("v1.0.2", "1.0.1"));
        assert!(is_newer_version("1.1.0", "1.0.9"));
        assert!(!is_newer_version("v1.0.2", "1.0.2"));
        assert!(!is_newer_version("v1.0.1", "1.0.2"));
    }

    #[test]
    fn test_parse_expected_sha256_handles_bom() {
        let hash = "fcfb2e84f49b2ba2cca5369a8d099db3db7a208668252b51d643b76750395224";
        let with_bom = format!("\u{feff}{hash}  peepDPI_1.0.2_x64-setup.exe\n");
        assert_eq!(
            parse_expected_sha256(&with_bom, "peepDPI_1.0.2_x64-setup.exe"),
            Some(hash.to_string())
        );
    }

    const SAMPLE_HASH: &str = "fcfb2e84f49b2ba2cca5369a8d099db3db7a208668252b51d643b76750395224";
    const SAMPLE_ASSET: &str = "peepDPI_1.0.2_x64-setup.exe";

    #[test]
    fn test_parse_expected_sha256_skips_malformed_lines() {
        let sums = format!("garbage\nzzzz  {SAMPLE_ASSET}\n{SAMPLE_HASH} *{SAMPLE_ASSET}\n");
        assert_eq!(
            parse_expected_sha256(&sums, SAMPLE_ASSET),
            Some(SAMPLE_HASH.to_string())
        );
    }

    #[test]
    fn test_parse_expected_sha256_rejects_non_hex() {
        let bad = "g".repeat(64);
        assert_eq!(
            parse_expected_sha256(&format!("{bad}  {SAMPLE_ASSET}\n"), SAMPLE_ASSET),
            None
        );
    }

    #[test]
    fn test_verify_against_sums_accepts_match() {
        let sums = format!("{}  {SAMPLE_ASSET}\n", SAMPLE_HASH.to_uppercase());
        assert!(verify_against_sums(&sums, SAMPLE_ASSET, SAMPLE_HASH).is_ok());
    }

    #[test]
    fn test_verify_against_sums_rejects_mismatch() {
        let sums = format!("{SAMPLE_HASH}  {SAMPLE_ASSET}\n");
        let other = "0".repeat(64);
        assert!(verify_against_sums(&sums, SAMPLE_ASSET, &other).is_err());
    }

    #[test]
    fn test_verify_against_sums_rejects_missing_entry() {
        let sums = format!("{SAMPLE_HASH}  some-other-file.exe\n");
        assert!(verify_against_sums(&sums, SAMPLE_ASSET, SAMPLE_HASH).is_err());
        assert!(verify_against_sums("", SAMPLE_ASSET, SAMPLE_HASH).is_err());
    }

    #[test]
    fn test_encode_powershell_utf16le_base64() {
        // "hi" in UTF-16LE is [0x68, 0x00, 0x69, 0x00] -> "aABpAA=="
        assert_eq!(encode_powershell_utf16le_base64("hi"), "aABpAA==");
        // "a" in UTF-16LE is [0x61, 0x00] -> "YQA="
        assert_eq!(encode_powershell_utf16le_base64("a"), "YQA=");
        // "abc" in UTF-16LE is [0x61,0,0x62,0,0x63,0] -> "YQBiAGMA"
        assert_eq!(encode_powershell_utf16le_base64("abc"), "YQBiAGMA");
    }

    #[cfg(windows)]
    #[test]
    fn test_hidden_powershell_encoded_command_executes() {
        use std::os::windows::process::CommandExt;
        use std::process::{Command, Stdio};

        const CREATE_NO_WINDOW: u32 = 0x08000000;
        const CREATE_NEW_PROCESS_GROUP: u32 = 0x00000200;

        let marker = std::env::temp_dir().join(format!(
            "peepdpi-ps-test-{}.txt",
            std::process::id()
        ));
        let _ = std::fs::remove_file(&marker);

        let script = format!(
            "Set-Content -LiteralPath {} -Value 'UPDATER_OK' -Encoding UTF8",
            ps_single_quote(&marker.to_string_lossy())
        );
        let encoded = encode_powershell_utf16le_base64(&script);

        let status = Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-EncodedCommand",
                &encoded,
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP)
            .status()
            .expect("spawn powershell");

        assert!(status.success());
        let content = std::fs::read_to_string(&marker).expect("marker file should exist");
        assert!(content.contains("UPDATER_OK"));
        let _ = std::fs::remove_file(&marker);
    }
}

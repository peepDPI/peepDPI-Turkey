use crate::models::{
    ConnectionProbeResult, DefenderExclusionStatus, DiagnosticCheck, DiagnosticsReport,
    DnsBenchmarkEntry, DohProviderInfo, DohServerEntry, DohStatus, IspDetectionResult,
    NetworkAdapterInfo, ServiceStatus,
};
use chrono::Local;
use std::fs;
use std::net::Ipv4Addr;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::str::FromStr;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
pub const CREATE_NO_WINDOW: u32 = 0x08000000;

pub fn hidden_command(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

pub fn hidden_tokio_command(program: &str) -> tokio::process::Command {
    let mut cmd = tokio::process::Command::new(program);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

#[cfg(windows)]
pub fn is_admin() -> bool {
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::Security::{
        GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY,
    };
    use windows_sys::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};

    unsafe {
        let mut token: HANDLE = std::ptr::null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
            return false;
        }
        let mut elevation = TOKEN_ELEVATION { TokenIsElevated: 0 };
        let mut returned_len: u32 = 0;
        let ok = GetTokenInformation(
            token,
            TokenElevation,
            &mut elevation as *mut _ as *mut _,
            std::mem::size_of::<TOKEN_ELEVATION>() as u32,
            &mut returned_len,
        );
        CloseHandle(token);
        ok != 0 && elevation.TokenIsElevated != 0
    }
}

#[cfg(not(windows))]
pub fn is_admin() -> bool {
    false
}

#[cfg(windows)]
pub fn relaunch_as_admin() -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let exe = std::env::current_exe().map_err(|e| format!("Uygulama yolu alınamadı: {e}"))?;
    let verb: Vec<u16> = OsStr::new("runas").encode_wide().chain(Some(0)).collect();
    let file: Vec<u16> = exe.as_os_str().encode_wide().chain(Some(0)).collect();
    let params: Vec<u16> = OsStr::new("--relaunch")
        .encode_wide()
        .chain(Some(0))
        .collect();

    let res = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            file.as_ptr(),
            params.as_ptr(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };

    if (res as isize) <= 32 {
        return Err(format!(
            "Yönetici yetkisi alınamadı veya UAC penceresi iptal edildi (kod: {}).",
            res as isize
        ));
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn relaunch_as_admin() -> Result<(), String> {
    Err("Yalnızca Windows desteklenir.".into())
}

pub fn detect_arch() -> &'static str {
    let proc_arch = std::env::var("PROCESSOR_ARCHITECTURE").unwrap_or_default();
    let wow64 = std::env::var("PROCESSOR_ARCHITEW6432").is_ok();
    if proc_arch.eq_ignore_ascii_case("AMD64") || wow64 || cfg!(target_arch = "x86_64") {
        "x86_64"
    } else {
        "x86"
    }
}

pub fn has_required_binaries(dir: &Path) -> bool {
    let exe = dir.join("goodbyedpi.exe");
    let dll = dir.join("WinDivert.dll");
    let sys64 = dir.join("WinDivert64.sys");
    let sys32 = dir.join("WinDivert32.sys");
    exe.is_file() && dll.is_file() && (sys64.is_file() || sys32.is_file())
}

pub fn resolve_binary_dir(app: &AppHandle, arch: &str) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();

    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("resources").join(arch));
        candidates.push(res_dir.join(arch));
    }

    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            candidates.push(exe_dir.join("resources").join(arch));
            candidates.push(exe_dir.join(arch));
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("resources").join(arch));
        candidates.push(cwd.join("src-tauri").join("resources").join(arch));
        candidates.push(cwd.join(arch));
        if let Some(parent) = cwd.parent() {
            candidates.push(parent.join(arch));
        }
    }

    candidates.into_iter().find(|dir| has_required_binaries(dir))
}

pub fn stage_service_binaries(src_dir: &Path, arch: &str) -> PathBuf {
    let prog_data = std::env::var("PROGRAMDATA").unwrap_or_else(|_| "C:\\ProgramData".into());
    let dest_dir = PathBuf::from(prog_data).join("peepDPI").join(arch);

    if fs::create_dir_all(&dest_dir).is_err() {
        return src_dir.to_path_buf();
    }

    let files = [
        "goodbyedpi.exe",
        "WinDivert.dll",
        "WinDivert64.sys",
        "WinDivert32.sys",
    ];

    for file in files {
        let src = src_dir.join(file);
        if !src.is_file() {
            continue;
        }
        let dst = dest_dir.join(file);
        let needs_copy = match (fs::metadata(&src), fs::metadata(&dst)) {
            (Ok(s), Ok(d)) => s.len() != d.len(),
            (Ok(_), Err(_)) => true,
            _ => false,
        };
        if needs_copy {
            if let Err(_) = fs::copy(&src, &dst) {
                if !dst.is_file() {
                    return src_dir.to_path_buf();
                }
            }
        }
    }

    if has_required_binaries(&dest_dir) {
        dest_dir
    } else {
        src_dir.to_path_buf()
    }
}

const SERVICE_RUNNING_TEXT: &str = "Çalışıyor";

fn parse_sc_state(stdout: &str) -> (bool, bool, String) {
    let upper = stdout.to_uppercase();
    if upper.contains("1060") || !upper.contains("STATE") {
        return (false, false, "Kurulu Değil".into());
    }
    for line in stdout.lines() {
        let trimmed = line.trim();
        let line_upper = trimmed.to_uppercase();
        if line_upper.starts_with("STATE") {
            if line_upper.contains(": 4") || line_upper.contains("RUNNING") {
                return (true, true, SERVICE_RUNNING_TEXT.into());
            } else if line_upper.contains(": 2") || line_upper.contains("START_PENDING") {
                return (true, true, "Başlatılıyor".into());
            } else if line_upper.contains(": 3") || line_upper.contains("STOP_PENDING") {
                return (true, false, "Durduruluyor".into());
            } else if line_upper.contains(": 1") || line_upper.contains("STOPPED") {
                return (true, false, "Durduruldu".into());
            } else {
                return (true, false, trimmed.to_string());
            }
        }
    }
    (false, false, "Bilinmiyor".into())
}

fn query_single_service_running(name: &str) -> (bool, bool, String) {
    match hidden_command("sc.exe").args(["query", name]).output() {
        Ok(out) => {
            let text = String::from_utf8_lossy(&out.stdout).to_string();
            if !out.status.success() {
                (false, false, "Kurulu Değil".into())
            } else {
                parse_sc_state(&text)
            }
        }
        Err(_) => (false, false, "Sorgulanamadı".into()),
    }
}

pub fn query_service_status() -> ServiceStatus {
    let (installed, running, state_text) = query_single_service_running("GoodbyeDPI");
    let (_, windivert_running, _) = query_single_service_running("WinDivert");
    let (_, windivert14_running, _) = query_single_service_running("WinDivert14");

    let binary_path = if installed {
        hidden_command("sc.exe")
            .args(["qc", "GoodbyeDPI"])
            .output()
            .ok()
            .and_then(|out| {
                let text = String::from_utf8_lossy(&out.stdout).to_string();
                text.lines()
                    .find(|l| l.to_uppercase().contains("BINARY_PATH_NAME"))
                    .and_then(|l| l.split_once(':'))
                    .map(|(_, rhs)| rhs.trim().to_string())
            })
    } else {
        None
    };

    ServiceStatus {
        installed,
        running,
        state_text,
        binary_path,
        windivert_running,
        windivert14_running,
    }
}

pub fn install_and_start_service(
    exe_path: &Path,
    args: &[String],
    profile_name: &str,
) -> Result<Vec<String>, String> {
    let mut notes = Vec::new();

    // Stop & remove existing GoodbyeDPI service cleanly
    let _ = hidden_command("sc.exe")
        .args(["stop", "GoodbyeDPI"])
        .output();
    let _ = hidden_command("sc.exe")
        .args(["delete", "GoodbyeDPI"])
        .output();
    std::thread::sleep(Duration::from_millis(450));

    let formatted_args: Vec<String> = args
        .iter()
        .map(|a| {
            if a.contains(' ') {
                format!("\"{a}\"")
            } else {
                a.clone()
            }
        })
        .collect();

    let bin_path = if formatted_args.is_empty() {
        format!("\"{}\"", exe_path.display())
    } else {
        format!("\"{}\" {}", exe_path.display(), formatted_args.join(" "))
    };

    let create_out = hidden_command("sc.exe")
        .arg("create")
        .arg("GoodbyeDPI")
        .arg("binPath=")
        .arg(&bin_path)
        .arg("start=")
        .arg("auto")
        .output()
        .map_err(|e| format!("sc create çalıştırılamadı: {e}"))?;

    if !create_out.status.success() {
        let msg = String::from_utf8_lossy(&create_out.stdout).trim().to_string();
        let err = String::from_utf8_lossy(&create_out.stderr).trim().to_string();
        return Err(format!(
            "Hizmet oluşturulamadı (Yönetici yetkisi gerekir): {} {}",
            msg, err
        ));
    }
    notes.push(format!("Windows servisi oluşturuldu: {}", bin_path));

    let desc = format!(
        "peepDPI — Turkiye icin DPI/DNS atlatma servisi ({})",
        profile_name.replace('"', "")
    );
    let _ = hidden_command("sc.exe")
        .args(["description", "GoodbyeDPI", &desc])
        .output();

    let start_out = hidden_command("sc.exe")
        .args(["start", "GoodbyeDPI"])
        .output()
        .map_err(|e| format!("sc start çalıştırılamadı: {e}"))?;

    if !start_out.status.success() {
        let msg = String::from_utf8_lossy(&start_out.stdout).trim().to_string();
        let err = String::from_utf8_lossy(&start_out.stderr).trim().to_string();
        return Err(format!("Hizmet başlatılamadı: {} {}", msg, err));
    }
    notes.push("GoodbyeDPI Windows servisi başlatıldı (otomatik başlangıç aktif).".into());

    Ok(notes)
}

pub fn start_existing_service() -> Result<String, String> {
    let out = hidden_command("sc.exe")
        .args(["start", "GoodbyeDPI"])
        .output()
        .map_err(|e| format!("sc start çalıştırılamadı: {e}"))?;

    if out.status.success() {
        Ok("GoodbyeDPI servisi başlatıldı.".into())
    } else {
        let text = String::from_utf8_lossy(&out.stdout).trim().to_string();
        Err(format!("Servis başlatılamadı: {text}"))
    }
}

/// Waits until the GoodbyeDPI service reports that it is running, or the time is up.
pub fn wait_until_service_runs(limit: Duration) -> bool {
    let deadline = Instant::now() + limit;
    loop {
        // A service that is still starting also counts as "running" in the status query.
        let (_, running, state_text) = query_single_service_running("GoodbyeDPI");
        if running && state_text == SERVICE_RUNNING_TEXT {
            return true;
        }
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
}

pub fn stop_existing_service() -> Result<String, String> {
    let out = hidden_command("sc.exe")
        .args(["stop", "GoodbyeDPI"])
        .output()
        .map_err(|e| format!("sc stop çalıştırılamadı: {e}"))?;

    if out.status.success() {
        Ok("GoodbyeDPI servisi durduruldu.".into())
    } else {
        let text = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if text.contains("1062") {
            Ok("GoodbyeDPI servisi zaten durdurulmuş.".into())
        } else {
            Err(format!("Servis durdurulamadı: {text}"))
        }
    }
}

/// Stops the WinDivert driver service so the next engine loads its own driver build.
/// The driver only stops once no process holds a handle to it.
pub fn stop_windivert_driver() {
    for svc in ["WinDivert", "WinDivert14"] {
        let _ = hidden_command("sc.exe").args(["stop", svc]).output();
    }
}

pub fn remove_all_services() -> Result<Vec<String>, String> {
    let mut results = Vec::new();
    for svc in ["GoodbyeDPI", "WinDivert", "WinDivert14"] {
        let stop = hidden_command("sc.exe").args(["stop", svc]).output();
        if let Ok(o) = stop {
            if o.status.success() {
                results.push(format!("{svc} servisi durduruldu."));
            }
        }
        let del = hidden_command("sc.exe").args(["delete", svc]).output();
        if let Ok(o) = del {
            if o.status.success() {
                results.push(format!("{svc} servisi kaldırıldı."));
            } else {
                let txt = String::from_utf8_lossy(&o.stdout);
                if txt.contains("1060") {
                    results.push(format!("{svc} servisi zaten kurulu değil."));
                } else if txt.contains("5") || txt.to_uppercase().contains("ACCESS") {
                    return Err(format!(
                        "{svc} kaldırılamadı: Yönetici yetkisi gerekli."
                    ));
                }
            }
        }
    }
    Ok(results)
}

pub fn list_network_adapters() -> Result<Vec<NetworkAdapterInfo>, String> {
    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$adapters = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Sort-Object -Property InterfaceMetric
$result = @()
foreach ($a in $adapters) {
    $dns = @()
    try {
        $d = Get-DnsClientServerAddress -InterfaceIndex $a.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue
        if ($d -and $d.ServerAddresses) { $dns = @($d.ServerAddresses) }
    } catch {}
    $isDhcp = $true
    try {
        $regPath = "HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\$($a.InterfaceGuid)"
        $ns = (Get-ItemProperty -Path $regPath -Name NameServer -ErrorAction SilentlyContinue).NameServer
        if (-not [string]::IsNullOrWhiteSpace($ns)) { $isDhcp = $false }
    } catch {}
    $result += [PSCustomObject]@{
        name = [string]$a.Name
        interfaceDescription = [string]$a.InterfaceDescription
        status = [string]$a.Status
        dnsServers = $dns
        isDhcpDns = $isDhcp
    }
}
if ($result.Count -eq 0) { "[]" } else { $result | ConvertTo-Json -Compress -Depth 3 }
"#;

    let out = hidden_command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("Ağ adaptörleri okunamadı: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(format!("Adaptör listesi alınamadı: {err}"));
    }

    let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if raw.is_empty() || raw == "[]" {
        return Ok(Vec::new());
    }

    // PowerShell ConvertTo-Json returns an object instead of array when count == 1
    if raw.starts_with('{') {
        let single: NetworkAdapterInfo = serde_json::from_str(&raw)
            .map_err(|e| format!("Adaptör verisi ayrıştırılamadı: {e}"))?;
        Ok(vec![single])
    } else {
        serde_json::from_str::<Vec<NetworkAdapterInfo>>(&raw)
            .map_err(|e| format!("Adaptör listesi ayrıştırılamadı: {e}"))
    }
}

pub fn set_adapter_dns(
    adapter_name: &str,
    primary: &str,
    secondary: Option<&str>,
) -> Result<String, String> {
    let primary = primary.trim();
    Ipv4Addr::from_str(primary).map_err(|_| format!("Geçersiz birincil IPv4 adresi: {primary}"))?;

    let mut addrs = vec![primary.to_string()];
    if let Some(sec) = secondary {
        let sec = sec.trim();
        if !sec.is_empty() {
            Ipv4Addr::from_str(sec)
                .map_err(|_| format!("Geçersiz ikincil IPv4 adresi: {sec}"))?;
            addrs.push(sec.to_string());
        }
    }

    let addrs_joined = addrs.join(",");
    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$iface = $env:GDPI_IFACE
$servers = $env:GDPI_DNS -split ','
Set-DnsClientServerAddress -InterfaceAlias $iface -ServerAddresses $servers -ErrorAction Stop
"#;

    let out = hidden_command("powershell.exe")
        .env("GDPI_IFACE", adapter_name)
        .env("GDPI_DNS", &addrs_joined)
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("DNS ayarlanamadı: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(format!(
            "DNS değiştirilemedi (Yönetici yetkisi gerekir): {err}"
        ));
    }

    let _ = flush_dns_cache();
    Ok(format!(
        "'{adapter_name}' adaptörü için DNS ({}) ayarlandı ve önbellek temizlendi.",
        addrs.join(" / ")
    ))
}

pub fn reset_adapter_dns_dhcp(adapter_name: &str) -> Result<String, String> {
    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Set-DnsClientServerAddress -InterfaceAlias $env:GDPI_IFACE -ResetServerAddresses -ErrorAction Stop
"#;

    let out = hidden_command("powershell.exe")
        .env("GDPI_IFACE", adapter_name)
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("DNS sıfırlanamadı: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(format!(
            "DNS otomatiğe alınamadı (Yönetici yetkisi gerekir): {err}"
        ));
    }

    let _ = flush_dns_cache();
    Ok(format!(
        "'{adapter_name}' adaptörünün DNS ayarı Otomatik (DHCP) olarak sıfırlandı."
    ))
}

pub fn flush_dns_cache() -> Result<String, String> {
    let out = hidden_command("ipconfig.exe")
        .arg("/flushdns")
        .output()
        .map_err(|e| format!("ipconfig /flushdns çalıştırılamadı: {e}"))?;

    if out.status.success() {
        Ok("Windows DNS önbelleği temizlendi.".into())
    } else {
        Err("DNS önbelleği temizlenemedi.".into())
    }
}

const AUTOSTART_TASK_NAME: &str = "peepDPI_AutoStart";

pub fn is_autostart_enabled() -> bool {
    hidden_command("schtasks.exe")
        .args(["/Query", "/TN", AUTOSTART_TASK_NAME])
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

pub fn set_autostart_enabled(enabled: bool) -> Result<String, String> {
    if enabled {
        let exe = std::env::current_exe()
            .map_err(|e| format!("Uygulama yolu alınamadı: {e}"))?;
        let action = format!("\"{}\" --minimized --autoconnect", exe.display());
        let out = hidden_command("schtasks.exe")
            .args([
                "/Create",
                "/TN",
                AUTOSTART_TASK_NAME,
                "/TR",
                &action,
                "/SC",
                "ONLOGON",
                "/RL",
                "HIGHEST",
                "/F",
            ])
            .output()
            .map_err(|e| format!("Görev Zamanlayıcı çalıştırılamadı: {e}"))?;

        if out.status.success() {
            Ok("Windows başlangıcında tepside otomatik başlatma (UAC'siz) etkinleştirildi.".into())
        } else {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            let msg = String::from_utf8_lossy(&out.stdout).trim().to_string();
            Err(format!(
                "Otomatik başlangıç görevi oluşturulamadı (Yönetici yetkisi gerekir): {msg} {err}"
            ))
        }
    } else {
        let out = hidden_command("schtasks.exe")
            .args(["/Delete", "/TN", AUTOSTART_TASK_NAME, "/F"])
            .output()
            .map_err(|e| format!("Görev Zamanlayıcı çalıştırılamadı: {e}"))?;

        if out.status.success() || !is_autostart_enabled() {
            Ok("Windows başlangıcında otomatik başlatma kapatıldı.".into())
        } else {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            Err(format!("Otomatik başlangıç görevi silinemedi: {err}"))
        }
    }
}

pub async fn probe_url(raw_url: &str, timeout_ms: u64) -> ConnectionProbeResult {
    let url = if raw_url.starts_with("http://") || raw_url.starts_with("https://") {
        raw_url.trim().to_string()
    } else {
        format!("https://{}", raw_url.trim())
    };

    let client = match reqwest::Client::builder()
        .timeout(Duration::from_millis(timeout_ms))
        .connect_timeout(Duration::from_millis(timeout_ms))
        .redirect(reqwest::redirect::Policy::limited(3))
        .pool_max_idle_per_host(0)
        .user_agent(format!(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) peepDPI/{}",
            env!("CARGO_PKG_VERSION")
        ))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return ConnectionProbeResult {
                url,
                ok: false,
                latency_ms: None,
                http_status: None,
                detail: format!("HTTP istemcisi oluşturulamadı: {e}"),
            };
        }
    };

    let start = Instant::now();
    let res = client.head(&url).send().await;
    let res = match res {
        Ok(resp) if resp.status().as_u16() == 405 => client.get(&url).send().await,
        other => other,
    };

    match res {
        Ok(resp) => {
            let ms = start.elapsed().as_millis() as u64;
            let code = resp.status().as_u16();
            ConnectionProbeResult {
                url,
                ok: true,
                latency_ms: Some(ms),
                http_status: Some(code),
                detail: format!("Erişim başarılı — HTTP {code} ({ms} ms)"),
            }
        }
        Err(e) => {
            let detail = if e.is_timeout() {
                "Zaman aşımı (DPI engeli veya yanıt yok)".into()
            } else if e.is_connect() {
                "Bağlantı reddedildi / TLS el sıkışması engellendi".into()
            } else {
                format!("Bağlantı hatası: {e}")
            };
            ConnectionProbeResult {
                url,
                ok: false,
                latency_ms: None,
                http_status: None,
                detail,
            }
        }
    }
}

/// The process id in a "name (PID 123)" entry of the diagnostics script.
fn listed_pid(entry: &str) -> Option<u32> {
    entry.rsplit_once("(PID ")?.1.strip_suffix(')')?.parse().ok()
}

/// DPI engines conflict when more than one program runs them. Everything peepDPI started
/// counts as one: a zapret profile runs its engine and a DNS companion side by side.
fn engines_conflict(own: usize, others: usize) -> bool {
    usize::from(own > 0) + others > 1
}

pub fn run_diagnostics(app: &AppHandle, admin: bool, arch: &str) -> DiagnosticsReport {
    let mut checks = Vec::new();

    // 1. Admin check
    checks.push(if admin {
        DiagnosticCheck {
            id: "admin".into(),
            title: "Yönetici Yetkisi (UAC)".into(),
            status: "ok".into(),
            summary: "Uygulama Yönetici olarak çalışıyor".into(),
            detail: "Bağlanmak, Windows servisini kullanmak ve DNS ayarlarını değiştirmek için gereken yetkiler var.".into(),
            action_hint: None,
        }
    } else {
        DiagnosticCheck {
            id: "admin".into(),
            title: "Yönetici Yetkisi (UAC)".into(),
            status: "error".into(),
            summary: "Yönetici yetkisi yok".into(),
            detail: "peepDPI'ın bağlanabilmesi için yönetici olarak başlatılması gerekir.".into(),
            action_hint: Some("relaunch_admin".into()),
        }
    });

    // 2. Binary integrity check
    let bin_dir = resolve_binary_dir(app, arch);
    checks.push(if let Some(ref dir) = bin_dir {
        DiagnosticCheck {
            id: "binaries".into(),
            title: format!("Çekirdek Dosyalar ({arch})"),
            status: "ok".into(),
            summary: "Gerekli dosyaların hepsi yerinde".into(),
            detail: format!("Konum: {}", dir.display()),
            action_hint: None,
        }
    } else {
        DiagnosticCheck {
            id: "binaries".into(),
            title: format!("Çekirdek Dosyalar ({arch})"),
            status: "error".into(),
            summary: "Gerekli dosyalardan bazıları bulunamadı".into(),
            detail: "Antivirüs yazılımı (ör. Windows Defender) WinDivert.dll veya WinDivert64.sys dosyasını karantinaya almış olabilir. Uygulama klasörünü dışlamalara ekleyin.".into(),
            action_hint: None,
        }
    });

    // 3. Antivirus & Kaspersky check + competing WinDivert processes
    let ps_diag = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$avList = @()
try {
    $avs = Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction SilentlyContinue
    if ($avs) { $avList = @($avs | ForEach-Object { $_.displayName } | Select-Object -Unique) }
} catch {}

$kasperskyProc = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(avp|avpui|kavfs|ksde|klnagent)' } | ForEach-Object { $_.ProcessName })
$kasperskySvc = @(Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^(AVP|KAVFS|KSDE)' -or $_.DisplayName -match 'Kaspersky' } | ForEach-Object { $_.Name })
$wdProcs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(goodbyedpi|winws|ciadpi|byedpi|spoofdpi)' } | ForEach-Object { "$($_.ProcessName) (PID $($_.Id))" })

[PSCustomObject]@{
    antivirus = $avList
    kasperskyFound = (($avList -join ' ') -match 'Kaspersky') -or ($kasperskyProc.Count -gt 0) -or ($kasperskySvc.Count -gt 0)
    windivertProcs = $wdProcs
} | ConvertTo-Json -Compress -Depth 3
"#;

    let mut detected_av: Vec<String> = Vec::new();
    let mut kaspersky_detected = false;
    let mut windivert_processes: Vec<String> = Vec::new();

    if let Ok(out) = hidden_command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", ps_diag])
        .output()
    {
        let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(arr) = val.get("antivirus").and_then(|v| v.as_array()) {
                detected_av = arr
                    .iter()
                    .filter_map(|x| x.as_str().map(String::from))
                    .collect();
            } else if let Some(s) = val.get("antivirus").and_then(|v| v.as_str()) {
                detected_av.push(s.to_string());
            }
            kaspersky_detected = val
                .get("kasperskyFound")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);

            if let Some(arr) = val.get("windivertProcs").and_then(|v| v.as_array()) {
                windivert_processes = arr
                    .iter()
                    .filter_map(|x| x.as_str().map(String::from))
                    .collect();
            } else if let Some(s) = val.get("windivertProcs").and_then(|v| v.as_str()) {
                windivert_processes.push(s.to_string());
            }
        }
    }

    checks.push(if kaspersky_detected {
        DiagnosticCheck {
            id: "antivirus".into(),
            title: "Antivirüs & Kaspersky Uyumluluğu".into(),
            status: "error".into(),
            summary: "Kaspersky tespit edildi — GoodbyeDPI'ı engelleyebilir!".into(),
            detail: "GoodbyeDPI Türkiye rehberine göre Kaspersky (devre dışı bırakılsa veya istisnalara eklense bile) WinDivert trafiğini engelleyerek GoodbyeDPI'ın çalışmasını bozabilmektedir. Çalışma sorunu yaşarsanız Kaspersky'yi kaldırmanız gerekebilir.".into(),
            action_hint: None,
        }
    } else {
        let av_text = if detected_av.is_empty() {
            "Kayıtlı üçüncü parti antivirüs tespit edilmedi".into()
        } else {
            format!("Tespit edilen güvenlik yazılımları: {}", detected_av.join(", "))
        };
        DiagnosticCheck {
            id: "antivirus".into(),
            title: "Antivirüs & Kaspersky Uyumluluğu".into(),
            status: "ok".into(),
            summary: "Kaspersky çakışması bulunmadı".into(),
            detail: format!("{av_text}. Windows Defender false-positive uyarısı verirse uygulama klasörünü dışlamalara ekleyebilirsiniz."),
            action_hint: None,
        }
    });

    // 4. WinDivert & service conflict check
    let svc = query_service_status();
    let own_engines = windivert_processes
        .iter()
        .filter(|p| listed_pid(p).is_some_and(crate::process_guard::is_own_engine))
        .count();
    checks.push(if engines_conflict(own_engines, windivert_processes.len() - own_engines) {
        DiagnosticCheck {
            id: "windivert".into(),
            title: "WinDivert & Süreç Çakışması".into(),
            status: "warn".into(),
            summary: format!("Birden fazla DPI süreci aktif ({})", windivert_processes.len()),
            detail: format!(
                "Çalışan süreçler: {}. Aynı anda birden fazla WinDivert uygulaması çalışması Discord ve tarayıcı bağlantılarını bozabilir.",
                windivert_processes.join(", ")
            ),
            action_hint: Some("clean_windivert".into()),
        }
    } else if svc.installed && svc.running {
        DiagnosticCheck {
            id: "windivert".into(),
            title: "WinDivert & Servis Durumu".into(),
            status: "ok".into(),
            summary: "GoodbyeDPI Windows servisi aktif".into(),
            detail: format!(
                "Servis yolu: {}. WinDivert sürücüsü: {}.",
                svc.binary_path.as_deref().unwrap_or("Bilinmiyor"),
                if svc.windivert_running { "Aktif" } else { "Beklemede" }
            ),
            action_hint: None,
        }
    } else if own_engines > 0 {
        DiagnosticCheck {
            id: "windivert".into(),
            title: "WinDivert & Servis Durumu".into(),
            status: "ok".into(),
            summary: "peepDPI bağlı, çakışma yok".into(),
            detail: format!("Çalışan süreçler: {}.", windivert_processes.join(", ")),
            action_hint: None,
        }
    } else if svc.windivert_running || svc.windivert14_running {
        DiagnosticCheck {
            id: "windivert".into(),
            title: "WinDivert Sürücü Durumu".into(),
            status: "warn".into(),
            summary: "WinDivert sürücüsü bellekte yüklü".into(),
            detail: "peepDPI bağlıyken bu normaldir. Bağlantı kapalıyken de yüklü kalıyorsa \"Takılı Sürücüyü Temizle\" düğmesini kullanın.".into(),
            action_hint: Some("clean_windivert".into()),
        }
    } else {
        DiagnosticCheck {
            id: "windivert".into(),
            title: "WinDivert & Servis Durumu".into(),
            status: "ok".into(),
            summary: "Çakışan WinDivert sürücüsü yok".into(),
            detail: "Sistem temiz; anlık mod veya Windows servisi sorunsuz başlatılabilir.".into(),
            action_hint: None,
        }
    });

    DiagnosticsReport {
        checked_at: Local::now().format("%H:%M:%S").to_string(),
        checks,
        detected_antivirus: detected_av,
        kaspersky_detected,
        windivert_processes,
        binary_dir: bin_dir.map(|p| p.display().to_string()),
    }
}

pub fn get_doh_providers() -> Vec<DohProviderInfo> {
    vec![
        DohProviderInfo {
            id: "cloudflare".into(),
            name: "Cloudflare DoH".into(),
            primary: "1.1.1.1".into(),
            secondary: "1.0.0.1".into(),
            doh_template: "https://cloudflare-dns.com/dns-query".into(),
            tag: "En Hızlı".into(),
        },
        DohProviderInfo {
            id: "google".into(),
            name: "Google DoH".into(),
            primary: "8.8.8.8".into(),
            secondary: "8.8.4.4".into(),
            doh_template: "https://dns.google/dns-query".into(),
            tag: "Kararlı".into(),
        },
        DohProviderInfo {
            id: "adguard".into(),
            name: "AdGuard DoH".into(),
            primary: "94.140.14.14".into(),
            secondary: "94.140.15.15".into(),
            doh_template: "https://dns.adguard-dns.com/dns-query".into(),
            tag: "Reklam Engelli".into(),
        },
        DohProviderInfo {
            id: "quad9".into(),
            name: "Quad9 DoH".into(),
            primary: "9.9.9.9".into(),
            secondary: "149.112.112.112".into(),
            doh_template: "https://dns.quad9.net/dns-query".into(),
            tag: "Güvenlik Odaklı".into(),
        },
    ]
}

pub fn get_doh_status() -> DohStatus {
    let providers = get_doh_providers();
    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$build = 0
try {
    $build = [int](Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -Name CurrentBuildNumber -ErrorAction Stop).CurrentBuildNumber
} catch {}
$cmd = Get-Command Get-DnsClientDohServerAddress -ErrorAction SilentlyContinue
$servers = @()
if ($cmd) {
    try {
        $raw = Get-DnsClientDohServerAddress -ErrorAction SilentlyContinue
        foreach ($item in $raw) {
            if ($item -and $item.ServerAddress) {
                $servers += [PSCustomObject]@{
                    serverAddress = [string]$item.ServerAddress
                    dohTemplate = [string]$item.DohTemplate
                    autoUpgrade = [bool]$item.AutoUpgrade
                    allowFallbackToUdp = [bool]$item.AllowFallbackToUdp
                }
            }
        }
    } catch {}
}
[PSCustomObject]@{
    build = $build
    supported = ([bool]$cmd) -and ($build -ge 22000)
    servers = $servers
} | ConvertTo-Json -Compress -Depth 4
"#;

    let mut supported = false;
    let mut os_build: u32 = 0;
    let mut configured_servers: Vec<DohServerEntry> = Vec::new();

    if let Ok(out) = hidden_command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
    {
        let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
            os_build = val.get("build").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
            supported = val
                .get("supported")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);

            if let Some(arr) = val.get("servers").and_then(|v| v.as_array()) {
                for item in arr {
                    if let Ok(entry) = serde_json::from_value::<DohServerEntry>(item.clone()) {
                        configured_servers.push(entry);
                    }
                }
            } else if let Some(obj) = val.get("servers").and_then(|v| v.as_object()) {
                if let Ok(entry) =
                    serde_json::from_value::<DohServerEntry>(serde_json::Value::Object(obj.clone()))
                {
                    configured_servers.push(entry);
                }
            }
        }
    }

    let note = if supported {
        "Windows 11 yerleşik DNS-over-HTTPS (DoH) şifrelemesi destekleniyor. Seçili sağlayıcıda DNS sorgularınız HTTPS üzerinden şifrelenir.".into()
    } else if os_build > 0 {
        format!(
            "Yerleşik Windows DoH desteği Windows 11 (Derleme 22000+) gerektirir (mevcut derleme: {os_build}). Standart DNS ayarları ve dahili DNS yönlendirmesini kullanabilirsiniz."
        )
    } else {
        "Windows DoH durumu okunamadı. Standart DNS ayarlarını kullanabilirsiniz.".into()
    };

    DohStatus {
        supported,
        os_build,
        configured_servers,
        providers,
        note,
    }
}

pub fn apply_adapter_dns_doh(
    adapter_name: &str,
    provider_id: &str,
    allow_fallback: bool,
) -> Result<String, String> {
    let provider = get_doh_providers()
        .into_iter()
        .find(|p| p.id == provider_id)
        .ok_or_else(|| format!("Geçersiz DoH sağlayıcısı: {provider_id}"))?;

    let status = get_doh_status();
    if !status.supported {
        return Err(
            "Yerleşik Windows DNS-over-HTTPS (DoH) desteği yalnızca Windows 11 (22000+) sürümlerinde kullanılabilir."
                .into(),
        );
    }

    let servers_joined = format!("{},{}", provider.primary, provider.secondary);
    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
$iface = $env:PEEP_IFACE
$servers = $env:PEEP_SERVERS -split ','
$tpl = $env:PEEP_TPL
$fb = ($env:PEEP_FALLBACK -eq 'true')

Set-DnsClientServerAddress -InterfaceAlias $iface -ServerAddresses $servers -ErrorAction Stop

foreach ($ip in $servers) {
    $existing = Get-DnsClientDohServerAddress -ServerAddress $ip -ErrorAction SilentlyContinue
    if ($existing) {
        Set-DnsClientDohServerAddress -ServerAddress $ip -DohTemplate $tpl -AutoUpgrade $true -AllowFallbackToUdp $fb -ErrorAction Stop
    } else {
        Add-DnsClientDohServerAddress -ServerAddress $ip -DohTemplate $tpl -AutoUpgrade $true -AllowFallbackToUdp $fb -ErrorAction Stop
    }
}
"#;

    let out = hidden_command("powershell.exe")
        .env("PEEP_IFACE", adapter_name)
        .env("PEEP_SERVERS", &servers_joined)
        .env("PEEP_TPL", &provider.doh_template)
        .env("PEEP_FALLBACK", if allow_fallback { "true" } else { "false" })
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("DoH ayarlanamadı: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(format!(
            "Şifreli DNS (DoH) etkinleştirilemedi (Yönetici yetkisi gerekir): {err}"
        ));
    }

    let _ = flush_dns_cache();
    Ok(format!(
        "'{adapter_name}' adaptörü için {} ({} / {}) şifreli DNS (DoH) etkinleştirildi.",
        provider.name, provider.primary, provider.secondary
    ))
}

pub fn disable_doh_servers(provider_id: Option<&str>) -> Result<String, String> {
    let providers = get_doh_providers();
    let targets: Vec<String> = if let Some(pid) = provider_id {
        let p = providers
            .into_iter()
            .find(|x| x.id == pid)
            .ok_or_else(|| format!("Geçersiz DoH sağlayıcısı: {pid}"))?;
        vec![p.primary, p.secondary]
    } else {
        providers
            .into_iter()
            .flat_map(|p| vec![p.primary, p.secondary])
            .collect()
    };

    let targets_joined = targets.join(",");
    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$cmd = Get-Command Set-DnsClientDohServerAddress -ErrorAction SilentlyContinue
if (-not $cmd) { exit 0 }
$servers = $env:PEEP_SERVERS -split ','
foreach ($ip in $servers) {
    try {
        $existing = Get-DnsClientDohServerAddress -ServerAddress $ip -ErrorAction SilentlyContinue
        if ($existing) {
            Set-DnsClientDohServerAddress -ServerAddress $ip -AutoUpgrade $false -AllowFallbackToUdp $true -ErrorAction SilentlyContinue
        }
    } catch {}
}
"#;

    let out = hidden_command("powershell.exe")
        .env("PEEP_SERVERS", &targets_joined)
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("DoH kapatılamadı: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(format!("DoH şifrelemesi kapatılamadı: {err}"));
    }

    let _ = flush_dns_cache();
    Ok("Şifreli DNS (DoH) otomatik yükseltmesi kapatıldı.".into())
}

pub fn reset_all_active_adapters_dhcp() -> Result<Vec<String>, String> {
    let adapters = list_network_adapters()?;
    let mut notes = Vec::new();
    for adapter in adapters {
        if adapter.is_dhcp_dns {
            notes.push(format!("'{}' zaten Otomatik (DHCP) modunda.", adapter.name));
        } else {
            reset_adapter_dns_dhcp(&adapter.name)?;
            notes.push(format!("'{}' DNS ayarı DHCP olarak sıfırlandı.", adapter.name));
        }
    }
    if notes.is_empty() {
        notes.push("Sıfırlanacak aktif ağ adaptörü bulunamadı.".into());
    }
    Ok(notes)
}

fn normalize_win_path(p: &str) -> String {
    p.trim()
        .replace('/', "\\")
        .trim_end_matches('\\')
        .to_lowercase()
}

pub fn get_defender_exclusion_status(
    binary_dir: Option<&Path>,
    is_admin: bool,
) -> DefenderExclusionStatus {
    let bin_str = binary_dir.map(|p| p.display().to_string());
    let Some(dir) = binary_dir else {
        return DefenderExclusionStatus {
            available: false,
            binary_dir: None,
            is_excluded: false,
            detail: "Çekirdek motor klasörü (goodbyedpi.exe) bulunamadı. Windows Defender dosyaları karantinaya almış olabilir.".into(),
        };
    };

    if !is_admin {
        return DefenderExclusionStatus {
            available: false,
            binary_dir: bin_str,
            is_excluded: false,
            detail: "Windows Defender dışlama listesini kontrol etmek ve düzenlemek için Yönetici yetkisi gereklidir.".into(),
        };
    }

    let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$svc = Get-Service -Name WinDefend -ErrorAction SilentlyContinue
if (-not $svc) {
    [PSCustomObject]@{ available = $false; paths = @(); err = 'Windows Defender servisi bulunamadı.' } | ConvertTo-Json -Compress
    exit 0
}
try {
    $pref = Get-MpPreference -ErrorAction Stop
    $paths = @()
    if ($pref.ExclusionPath) { $paths = @($pref.ExclusionPath | ForEach-Object { [string]$_ }) }
    [PSCustomObject]@{ available = $true; paths = $paths; err = '' } | ConvertTo-Json -Compress -Depth 3
} catch {
    [PSCustomObject]@{ available = $false; paths = @(); err = $_.Exception.Message } | ConvertTo-Json -Compress
}
"#;

    let out = match hidden_command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
    {
        Ok(o) => o,
        Err(e) => {
            return DefenderExclusionStatus {
                available: false,
                binary_dir: bin_str,
                is_excluded: false,
                detail: format!("Windows Defender durumu okunamadı: {e}"),
            };
        }
    };

    let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let parsed = match serde_json::from_str::<serde_json::Value>(&raw) {
        Ok(v) => v,
        Err(_) => {
            return DefenderExclusionStatus {
                available: false,
                binary_dir: bin_str,
                is_excluded: false,
                detail: "Windows Defender tercihleri okunamadı (üçüncü parti antivirüs aktif olabilir).".into(),
            };
        }
    };

    let available = parsed
        .get("available")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    if !available {
        let err_msg = parsed
            .get("err")
            .and_then(|v| v.as_str())
            .unwrap_or("Windows Defender etkin değil veya erişilemiyor.");
        return DefenderExclusionStatus {
            available: false,
            binary_dir: bin_str,
            is_excluded: false,
            detail: format!("Defender dışlama yönetimi kullanılamıyor: {err_msg}"),
        };
    }

    let mut excl_paths: Vec<String> = Vec::new();
    if let Some(arr) = parsed.get("paths").and_then(|v| v.as_array()) {
        excl_paths = arr
            .iter()
            .filter_map(|v| v.as_str().map(String::from))
            .collect();
    } else if let Some(s) = parsed.get("paths").and_then(|v| v.as_str()) {
        excl_paths.push(s.to_string());
    }

    let target_norm = normalize_win_path(&dir.display().to_string());
    let is_excluded = excl_paths.iter().any(|p| {
        let norm = normalize_win_path(p);
        !norm.is_empty()
            && (target_norm == norm || target_norm.starts_with(&format!("{norm}\\")))
    });

    let detail = if is_excluded {
        "peepDPI motor klasörü Windows Defender dışlama listesinde yer alıyor; yanlış pozitif karantina riski düşük.".into()
    } else {
        "peepDPI motor klasörü henüz Windows Defender dışlama listesinde değil. WinDivert karantina uyarısı yaşıyorsanız tek tıkla ekleyebilirsiniz.".into()
    };

    DefenderExclusionStatus {
        available: true,
        binary_dir: bin_str,
        is_excluded,
        detail,
    }
}

pub fn set_defender_exclusion(binary_dir: &Path, add: bool) -> Result<String, String> {
    if !has_required_binaries(binary_dir) {
        return Err(
            "Güvenlik doğrulaması başarısız: yalnızca geçerli peepDPI çekirdek klasörü için dışlama yapılabilir."
                .into(),
        );
    }

    let dir_str = binary_dir.display().to_string();
    let script = if add {
        r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-MpPreference -ExclusionPath $env:PEEP_EXCL_PATH -ErrorAction Stop
"#
    } else {
        r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Remove-MpPreference -ExclusionPath $env:PEEP_EXCL_PATH -ErrorAction Stop
"#
    };

    let out = hidden_command("powershell.exe")
        .env("PEEP_EXCL_PATH", &dir_str)
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("Windows Defender komutu çalıştırılamadı: {e}"))?;

    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(format!(
            "Windows Defender dışlama güncellenemedi (Kurcalamaya Karşı Koruma veya Yönetici yetkisi kontrol edin): {err}"
        ));
    }

    if add {
        Ok(format!(
            "Windows Defender dışlama listesine eklendi: {dir_str}"
        ))
    } else {
        Ok(format!(
            "Windows Defender dışlama listesinden kaldırıldı: {dir_str}"
        ))
    }
}

/// Zero-packet routing table query returning the local IPv4 address of the
/// active default-route interface (changes immediately on Wi-Fi/Ethernet switch or reconnect).
pub fn detect_primary_route_ipv4() -> Option<String> {
    use std::net::UdpSocket;

    for target in ["1.1.1.1:80", "8.8.8.8:80"] {
        if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
            if sock.connect(target).is_ok() {
                if let Ok(addr) = sock.local_addr() {
                    let ip = addr.ip();
                    if !ip.is_unspecified() && !ip.is_loopback() {
                        return Some(ip.to_string());
                    }
                }
            }
        }
    }
    None
}

/// Builds a minimal RFC 1035 standard UDP DNS A-record query packet.
pub fn build_dns_query_packet(tx_id: u16, domain: &str) -> Vec<u8> {
    let mut pkt = Vec::with_capacity(64);
    pkt.extend_from_slice(&tx_id.to_be_bytes());
    pkt.extend_from_slice(&0x0100u16.to_be_bytes()); // Standard query, RD=1
    pkt.extend_from_slice(&1u16.to_be_bytes()); // QDCOUNT=1
    pkt.extend_from_slice(&0u16.to_be_bytes()); // ANCOUNT=0
    pkt.extend_from_slice(&0u16.to_be_bytes()); // NSCOUNT=0
    pkt.extend_from_slice(&0u16.to_be_bytes()); // ARCOUNT=0
    for label in domain.trim_matches('.').split('.') {
        let bytes = label.as_bytes();
        if bytes.is_empty() || bytes.len() > 63 {
            continue;
        }
        pkt.push(bytes.len() as u8);
        pkt.extend_from_slice(bytes);
    }
    pkt.push(0); // Root label
    pkt.extend_from_slice(&1u16.to_be_bytes()); // QTYPE=A
    pkt.extend_from_slice(&1u16.to_be_bytes()); // QCLASS=IN
    pkt
}

pub fn is_valid_dns_response(tx_id: u16, buf: &[u8]) -> bool {
    if buf.len() < 12 {
        return false;
    }
    let resp_id = u16::from_be_bytes([buf[0], buf[1]]);
    let is_response = (buf[2] & 0x80) != 0;
    resp_id == tx_id && is_response
}

fn measure_single_dns_udp(ip: &str, port: u16, tx_base: u16) -> Option<u64> {
    use std::net::UdpSocket;

    let addr = format!("{ip}:{port}");
    let mut samples: Vec<u64> = Vec::with_capacity(3);

    for attempt in 0..3u16 {
        let sock = match UdpSocket::bind("0.0.0.0:0") {
            Ok(s) => s,
            Err(_) => continue,
        };
        let _ = sock.set_read_timeout(Some(Duration::from_millis(1100)));
        let _ = sock.set_write_timeout(Some(Duration::from_millis(800)));

        let tx_id = tx_base.wrapping_add(attempt);
        let query = build_dns_query_packet(tx_id, "example.com");
        let start = Instant::now();
        if sock.send_to(&query, &addr).is_err() {
            continue;
        }
        let mut resp = [0u8; 512];
        if let Ok((n, _)) = sock.recv_from(&mut resp) {
            if is_valid_dns_response(tx_id, &resp[..n]) {
                let ms = start.elapsed().as_millis().max(1) as u64;
                samples.push(ms);
            }
        }
    }

    if samples.is_empty() {
        None
    } else {
        samples.sort_unstable();
        Some(samples[samples.len() / 2])
    }
}

/// Benchmarks major public DNS resolvers concurrently via lightweight UDP queries
/// and sorts results fastest-first.
pub async fn run_dns_benchmark() -> Vec<DnsBenchmarkEntry> {
    struct TargetSpec {
        id: &'static str,
        name: &'static str,
        ip: &'static str,
        port: u16,
        secondary_ip: &'static str,
        builtin_preset_id: Option<&'static str>,
        doh_provider_id: Option<&'static str>,
        note: &'static str,
        tx_base: u16,
    }

    const SPECS: &[TargetSpec] = &[
        TargetSpec {
            id: "cloudflare",
            name: "Cloudflare DNS",
            ip: "1.1.1.1",
            port: 53,
            secondary_ip: "1.0.0.1",
            builtin_preset_id: Some("cloudflare"),
            doh_provider_id: Some("cloudflare"),
            note: "Global low-latency + DoH",
            tx_base: 0x4100,
        },
        TargetSpec {
            id: "yandex_dpi",
            name: "Yandex DNS (Port 1253)",
            ip: "77.88.8.8",
            port: 1253,
            secondary_ip: "77.88.8.1",
            builtin_preset_id: Some("yandex"),
            doh_provider_id: None,
            note: "Alt-port 1253 (ISP DNS bypass)",
            tx_base: 0x4200,
        },
        TargetSpec {
            id: "yandex_53",
            name: "Yandex DNS (Port 53)",
            ip: "77.88.8.8",
            port: 53,
            secondary_ip: "77.88.8.1",
            builtin_preset_id: None,
            doh_provider_id: None,
            note: "Standard port 53",
            tx_base: 0x4300,
        },
        TargetSpec {
            id: "google",
            name: "Google Public DNS",
            ip: "8.8.8.8",
            port: 53,
            secondary_ip: "8.8.4.4",
            builtin_preset_id: Some("google"),
            doh_provider_id: Some("google"),
            note: "Reliable global + DoH",
            tx_base: 0x4400,
        },
        TargetSpec {
            id: "adguard",
            name: "AdGuard DNS",
            ip: "94.140.14.14",
            port: 53,
            secondary_ip: "94.140.15.15",
            builtin_preset_id: Some("adguard"),
            doh_provider_id: Some("adguard"),
            note: "Ad/tracker blocking + DoH",
            tx_base: 0x4500,
        },
        TargetSpec {
            id: "quad9",
            name: "Quad9 DNS",
            ip: "9.9.9.9",
            port: 53,
            secondary_ip: "149.112.112.112",
            builtin_preset_id: None,
            doh_provider_id: Some("quad9"),
            note: "Security filtering + DoH",
            tx_base: 0x4600,
        },
    ];

    let mut handles = Vec::with_capacity(SPECS.len());
    for spec in SPECS {
        let id = spec.id.to_string();
        let name = spec.name.to_string();
        let ip = spec.ip.to_string();
        let port = spec.port;
        let secondary_ip = spec.secondary_ip.to_string();
        let builtin_preset_id = spec.builtin_preset_id.map(str::to_string);
        let doh_provider_id = spec.doh_provider_id.map(str::to_string);
        let note = spec.note.to_string();
        let tx_base = spec.tx_base;

        handles.push(tokio::task::spawn_blocking(move || {
            let latency_ms = measure_single_dns_udp(&ip, port, tx_base);
            DnsBenchmarkEntry {
                id,
                name,
                ip,
                port,
                secondary_ip,
                reachable: latency_ms.is_some(),
                latency_ms,
                builtin_preset_id,
                doh_provider_id,
                note,
            }
        }));
    }

    let mut results = Vec::with_capacity(handles.len());
    for h in handles {
        if let Ok(entry) = h.await {
            results.push(entry);
        }
    }

    results.sort_by(|a, b| match (a.latency_ms, b.latency_ms) {
        (Some(la), Some(lb)) => la.cmp(&lb),
        (Some(_), None) => std::cmp::Ordering::Less,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        (None, None) => a.name.cmp(&b.name),
    });
    results
}

/// Pure classifier mapping ISP / Organization strings to the optimal recommended profile.
pub fn classify_isp_recommendation(
    isp: &str,
    org: &str,
    asn: &str,
    country_code: &str,
    country: &str,
    is_global_edition: bool,
) -> IspDetectionResult {
    let combined = format!("{} {}", isp, org).to_lowercase();

    if is_global_edition {
        let (matched_key, rec_id, rec_name, backup, reason_tr, reason_en) =
            if combined.contains("superonline") || combined.contains("turkcell") {
                (
                    "superonline",
                    "global_balanced",
                    "Balanced Mode (-5 + Built-in DNS)",
                    Some("global_default"),
                    "Turkcell Superonline hattı algılandı. TTL içermeyen Dengeli Mod (-5 + Dahili DNS) en kararlı sonucu verir.",
                    "Turkcell Superonline detected. Balanced Mode (-5 + Built-in DNS) without TTL offers the highest stability.",
                )
            } else if combined.contains("rostelecom")
                || combined.contains("mts")
                || combined.contains("beeline")
                || combined.contains("megafon")
            {
                (
                    "cis_isp",
                    "global_wrong_checksum",
                    "Fake Packet / Wrong Checksum (-9 --wrong-checksum)",
                    Some("global_sni_frag"),
                    "Katı durumlu DPI algılandı; Yanlış Sağlama Toplamı (-9 --wrong-checksum) veya SNI Parçalama önerilir.",
                    "Strict stateful DPI ISP detected; Wrong Checksum (-9 --wrong-checksum) or SNI Fragmentation is recommended.",
                )
            } else {
                (
                    "global",
                    "global_default",
                    "Global Standard (-9 + Built-in DNS)",
                    Some("global_sni_frag"),
                    "Evrensel Global Standart (-9 + Dahili DNS) çoğu uluslararası İSS için en iyi başlangıç profilidir.",
                    "Global Standard (-9 + Built-in DNS) is the recommended starting profile for most ISPs worldwide; try SNI Fragmentation if needed.",
                )
            };

        return IspDetectionResult {
            isp: isp.to_string(),
            org: org.to_string(),
            asn: asn.to_string(),
            country_code: country_code.to_string(),
            country: country.to_string(),
            matched_key: matched_key.into(),
            recommended_profile_id: rec_id.into(),
            recommended_profile_name: rec_name.into(),
            backup_profile_id: backup.map(str::to_string),
            reason_tr: reason_tr.into(),
            reason_en: reason_en.into(),
        };
    }

    let (matched_key, rec_id, rec_name, backup, reason_tr, reason_en) =
        if combined.contains("superonline") || combined.contains("turkcell") {
            (
                "superonline",
                "superonline_alt4",
                "Alternatif 4 — Superonline (TTL Yok + DNS)",
                Some("superonline_alt3"),
                "Turkcell Superonline hattında TTL 5 bazı siteleri yavaşlatabilir; TTL Yok + Dahili DNS (Alternatif 4) en kararlı ve hızlı başlangıçtır.",
                "On Turkcell Superonline, TTL 5 can slow down some sites; Alternative 4 (No TTL + Built-in DNS) provides the most stable start.",
            )
        } else if combined.contains("turk telekom")
            || combined.contains("türk telekom")
            || combined.contains("ttnet")
            || combined.contains("avea")
        {
            (
                "turktelekom",
                "turkey_default",
                "Standart Türkiye (DNS Yönlendirmeli)",
                Some("superonline_alt4"),
                "Türk Telekom altyapısında Standart Türkiye (-5 --set-ttl 5 + Yandex Port 1253 DNS) en yüksek uyumluluğu sağlar.",
                "On Türk Telekom infrastructure, Standard Turkey (-5 --set-ttl 5 + Yandex Port 1253 DNS) provides the highest compatibility.",
            )
        } else if combined.contains("turknet")
            || combined.contains("turk.net")
            || combined.contains("gigafiber")
        {
            (
                "turknet",
                "turkey_default",
                "Standart Türkiye (DNS Yönlendirmeli)",
                Some("superonline_alt4"),
                "TurkNet hattında Standart Türkiye veya Windows 11 Şifreli DNS (DoH) ile en düşük gecikmeyi elde edebilirsiniz.",
                "On TurkNet, Standard Turkey or Windows 11 native DoH delivers the lowest latency.",
            )
        } else if combined.contains("vodafone") {
            (
                "vodafone",
                "turkey_default",
                "Standart Türkiye (DNS Yönlendirmeli)",
                Some("superonline_alt4"),
                "Vodafone Net hattında Standart Türkiye ile başlayın; fiber altyapısı Superonline üzerinden geliyorsa Alternatif 4'ü deneyin.",
                "Start with Standard Turkey on Vodafone Net; if your fiber runs over Superonline infrastructure, try Alternative 4.",
            )
        } else if combined.contains("turksat")
            || combined.contains("türksat")
            || combined.contains("kablonet")
        {
            (
                "kablonet",
                "turkey_default",
                "Standart Türkiye (DNS Yönlendirmeli)",
                Some("superonline_alt3"),
                "Türksat Kablonet bağlantılarında Standart Türkiye veya Alternatif 3 (TTL 3 + Dahili DNS) yüksek başarı verir.",
                "On Türksat Kablonet, Standard Turkey or Alternative 3 (TTL 3 + Built-in DNS) gives strong results.",
            )
        } else if combined.contains("netspeed")
            || combined.contains("millenicom")
            || combined.contains("comnet")
            || combined.contains("gibirnet")
            || combined.contains("fixnet")
        {
            (
                "alt_tr_isp",
                "turkey_default",
                "Standart Türkiye (DNS Yönlendirmeli)",
                Some("superonline_alt4"),
                "Alternatif Türkiye İSS altyapısı algılandı; Standart Türkiye profili önerilir.",
                "Turkish ISP infrastructure detected; Standard Turkey profile is recommended.",
            )
        } else {
            (
                "other",
                "turkey_default",
                "Standart Türkiye (DNS Yönlendirmeli)",
                Some("superonline_alt5"),
                "Standart Türkiye profili önerilir; en hızlı çalışan profili doğrulamak için Otomatik Test'i kullanabilirsiniz.",
                "Standard Turkey profile is recommended; run Smart Auto-Test to benchmark all profiles on your ISP.",
            )
        };

    IspDetectionResult {
        isp: isp.to_string(),
        org: org.to_string(),
        asn: asn.to_string(),
        country_code: country_code.to_string(),
        country: country.to_string(),
        matched_key: matched_key.into(),
        recommended_profile_id: rec_id.into(),
        recommended_profile_name: rec_name.into(),
        backup_profile_id: backup.map(str::to_string),
        reason_tr: reason_tr.into(),
        reason_en: reason_en.into(),
    }
}

/// Strictly on-demand ISP lookup (zero background telemetry; invoked only when
/// the user explicitly clicks "Detect My ISP"). Never logs or returns user IP.
pub async fn detect_isp_and_recommend() -> Result<IspDetectionResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(7))
        .connect_timeout(Duration::from_secs(5))
        .user_agent(format!("peepDPI/{}", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("HTTP istemcisi başlatılamadı: {e}"))?;

    let is_global = cfg!(feature = "global");

    // Primary: ipwho.is
    if let Ok(resp) = client.get("https://ipwho.is/").send().await {
        if resp.status().is_success() {
            if let Ok(body) = resp.text().await {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&body) {
                    if v.get("success").and_then(|s| s.as_bool()).unwrap_or(true) {
                        let conn = v.get("connection");
                        let isp = conn
                            .and_then(|c| c.get("isp"))
                            .and_then(|s| s.as_str())
                            .unwrap_or("")
                            .trim()
                            .to_string();
                        let org = conn
                            .and_then(|c| c.get("org"))
                            .and_then(|s| s.as_str())
                            .unwrap_or("")
                            .trim()
                            .to_string();
                        let asn = conn
                            .and_then(|c| c.get("asn"))
                            .and_then(|a| a.as_u64())
                            .map(|n| format!("AS{n}"))
                            .unwrap_or_default();
                        let cc = v
                            .get("country_code")
                            .and_then(|s| s.as_str())
                            .unwrap_or("")
                            .to_string();
                        let country = v
                            .get("country")
                            .and_then(|s| s.as_str())
                            .unwrap_or("")
                            .to_string();
                        if !isp.is_empty() || !org.is_empty() {
                            let display_isp = if isp.is_empty() { org.clone() } else { isp };
                            return Ok(classify_isp_recommendation(
                                &display_isp,
                                &org,
                                &asn,
                                &cc,
                                &country,
                                is_global,
                            ));
                        }
                    }
                }
            }
        }
    }

    // Fallback: ipapi.co
    let resp = client
        .get("https://ipapi.co/json/")
        .send()
        .await
        .map_err(|e| format!("İSS bilgisi sorgulanamadı (ağ bağlantınızı kontrol edin): {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("İSS sorgu servisi yanıt vermedi (HTTP {}).", resp.status().as_u16()));
    }
    let body = resp
        .text()
        .await
        .map_err(|e| format!("İSS yanıtı okunamadı: {e}"))?;
    let v: serde_json::Value = serde_json::from_str(&body)
        .map_err(|e| format!("İSS yanıtı çözümlenemedi: {e}"))?;

    let org = v
        .get("org")
        .and_then(|s| s.as_str())
        .unwrap_or("Bilinmeyen İSS")
        .trim()
        .to_string();
    let asn = v
        .get("asn")
        .and_then(|s| s.as_str())
        .unwrap_or("")
        .to_string();
    let cc = v
        .get("country_code")
        .and_then(|s| s.as_str())
        .unwrap_or("")
        .to_string();
    let country = v
        .get("country_name")
        .and_then(|s| s.as_str())
        .unwrap_or("")
        .to_string();

    Ok(classify_isp_recommendation(
        &org, &org, &asn, &cc, &country, is_global,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn own_engines_count_as_one_program() {
        assert_eq!(listed_pid("goodbyedpi (PID 1234)"), Some(1234));
        assert_eq!(listed_pid("goodbyedpi"), None);
        assert!(!engines_conflict(0, 0));
        assert!(!engines_conflict(1, 0));
        // zapret with its DNS companion
        assert!(!engines_conflict(2, 0));
        // only the Windows service
        assert!(!engines_conflict(0, 1));
        assert!(engines_conflict(1, 1));
        assert!(engines_conflict(0, 2));
    }

    #[test]
    fn test_dns_query_packet_encoding_and_validation() {
        let pkt = build_dns_query_packet(0xABCD, "example.com");
        assert!(pkt.len() > 20);
        assert_eq!(&pkt[0..2], &[0xAB, 0xCD]);
        assert!(!is_valid_dns_response(0xABCD, &pkt)); // QR bit is 0 (query)
        let mut fake_resp = pkt.clone();
        fake_resp[2] |= 0x80; // Set QR=1
        assert!(is_valid_dns_response(0xABCD, &fake_resp));
        assert!(!is_valid_dns_response(0x1234, &fake_resp));
    }

    #[test]
    fn test_isp_recommendation_superonline_and_turktelekom() {
        let so = classify_isp_recommendation(
            "Superonline Iletisim Hizmetleri A.S.",
            "Turkcell Superonline",
            "AS34984",
            "TR",
            "Turkey",
            false,
        );
        assert_eq!(so.matched_key, "superonline");
        assert_eq!(so.recommended_profile_id, "superonline_alt4");

        let tt = classify_isp_recommendation(
            "Turk Telekomunikasyon Anonim Sirketi",
            "TTNET",
            "AS9121",
            "TR",
            "Turkey",
            false,
        );
        assert_eq!(tt.matched_key, "turktelekom");
        assert_eq!(tt.recommended_profile_id, "turkey_default");
    }

    #[test]
    fn test_isp_recommendation_global_edition() {
        let g = classify_isp_recommendation(
            "Comcast Cable Communications",
            "Comcast",
            "AS7922",
            "US",
            "United States",
            true,
        );
        assert_eq!(g.recommended_profile_id, "global_default");
    }
}

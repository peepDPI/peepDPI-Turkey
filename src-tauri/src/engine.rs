//! DPI engines peepDPI can run: GoodbyeDPI (default) and zapret (winws / winws2).
//!
//! Every profile names its engine. This module finds the engine's files, turns a
//! profile into a command line and keeps the WinDivert driver consistent when the
//! engine changes, because each engine ships its own build of the driver.

use crate::models::{AppSettings, CustomDnsConfig, Profile};
use crate::process_guard;
use crate::profiles::{
    build_profile_args, dns_redirect_args, effective_domains, format_args_preview, resolve_dns_config,
};
use crate::system;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tokio::process::Child;

/// Placeholder in zapret profile arguments, replaced by `--hostlist=<file>` when the
/// domain list (blacklist) is enabled and removed otherwise.
pub const HOSTLIST_PLACEHOLDER: &str = "{hostlist}";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EngineKind {
    #[default]
    Goodbyedpi,
    Zapret,
    Zapret2,
}

impl EngineKind {
    pub fn exe_name(self) -> &'static str {
        match self {
            EngineKind::Goodbyedpi => "goodbyedpi.exe",
            EngineKind::Zapret => "winws.exe",
            EngineKind::Zapret2 => "winws2.exe",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            EngineKind::Goodbyedpi => "GoodbyeDPI",
            EngineKind::Zapret => "zapret",
            EngineKind::Zapret2 => "zapret2",
        }
    }

    /// Resource folder of a zapret engine; GoodbyeDPI uses the per-architecture folder.
    /// The folder of a zapret engine's files, under the app's resources.
    pub fn resource_folder(self) -> Option<&'static str> {
        match self {
            EngineKind::Goodbyedpi => None,
            EngineKind::Zapret => Some("zapret"),
            EngineKind::Zapret2 => Some("zapret2"),
        }
    }

    pub const ALL: [EngineKind; 3] = [EngineKind::Goodbyedpi, EngineKind::Zapret, EngineKind::Zapret2];
}

/// Everything needed to start one engine process.
pub struct EngineLaunch {
    pub kind: EngineKind,
    pub exe_path: PathBuf,
    pub work_dir: PathBuf,
    pub args: Vec<String>,
    pub preview: String,
    /// GoodbyeDPI as a DNS-only redirector next to a zapret engine (see `start_dns_companion`).
    pub dns_companion: Option<DnsCompanion>,
}

/// zapret has no DNS redirection of its own, and on ISPs that poison DNS its profiles
/// fail without it. GoodbyeDPI given only `--dns-addr`/`--dnsv6-addr` redirects DNS
/// and leaves every other packet alone, so it runs next to zapret for that.
pub struct DnsCompanion {
    pub exe_path: PathBuf,
    pub work_dir: PathBuf,
    pub args: Vec<String>,
    /// Resolver shown in the log, such as `77.88.8.8:1253`.
    pub target: String,
}

fn zapret_root_has_files(root: &Path, kind: EngineKind) -> bool {
    let bin = root.join("x86_64");
    bin.join(kind.exe_name()).is_file()
        && bin.join("cygwin1.dll").is_file()
        && bin.join("WinDivert.dll").is_file()
        && bin.join("WinDivert64.sys").is_file()
        && root.join("filters").is_dir()
}

/// Finds the folder zapret runs in (it holds `x86_64/`, `filters/` and, for zapret2, `lua/`).
fn resolve_zapret_root(app: &AppHandle, kind: EngineKind) -> Option<PathBuf> {
    let folder = kind.resource_folder()?;
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("resources").join(folder));
        candidates.push(res_dir.join(folder));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            candidates.push(exe_dir.join("resources").join(folder));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("resources").join(folder));
        candidates.push(cwd.join("src-tauri").join("resources").join(folder));
    }
    candidates.into_iter().find(|root| zapret_root_has_files(root, kind))
}

fn missing_files_message(kind: EngineKind, arch: &str) -> String {
    if kind != EngineKind::Goodbyedpi && arch != "x86_64" {
        return format!(
            "{} yalnızca 64-bit Windows'ta çalışır; bu sistem {arch}.",
            kind.label()
        );
    }
    format!(
        "{} veya WinDivert dosyaları bulunamadı. Antivirüs karantinasını kontrol edin.",
        kind.exe_name()
    )
}

/// Replaces the hostlist placeholder; with no list the placeholder is dropped.
pub fn expand_zapret_args(base_args: &[String], hostlist: Option<&Path>) -> Vec<String> {
    base_args
        .iter()
        .filter_map(|arg| {
            if arg == HOSTLIST_PLACEHOLDER {
                hostlist.map(|p| format!("--hostlist={}", p.display()))
            } else {
                Some(arg.clone())
            }
        })
        .collect()
}

/// Arguments for a profile. DNS options only apply to GoodbyeDPI; zapret has no DNS
/// redirection (see `DnsCompanion`) and takes the domain list through its hostlist
/// placeholder.
pub fn profile_args(
    profile: &Profile,
    dns_preset_id: &str,
    custom_dns: &CustomDnsConfig,
    force_dns_redir: Option<bool>,
    blacklist_path: Option<&Path>,
) -> Vec<String> {
    match profile.engine {
        EngineKind::Goodbyedpi => {
            build_profile_args(profile, dns_preset_id, custom_dns, force_dns_redir, blacklist_path)
        }
        EngineKind::Zapret | EngineKind::Zapret2 => expand_zapret_args(&profile.base_args, blacklist_path),
    }
}

/// Identifies everything in the settings that reaches the engines of a profile: its arguments,
/// the DNS redirection and the site list. A connection started with another key still runs
/// with older settings.
pub fn settings_key(profile: &Profile, settings: &AppSettings) -> String {
    let mut parts = profile_args(
        profile,
        &settings.dns_preset_id,
        &settings.custom_dns,
        settings.force_dns_redir,
        None,
    );
    if profile.engine != EngineKind::Goodbyedpi
        && settings.force_dns_redir.unwrap_or(profile.uses_dns_redir)
    {
        // Runs in the DNS companion, so it is not part of the engine's own arguments.
        parts.extend(dns_redirect_args(&resolve_dns_config(
            &settings.dns_preset_id,
            &settings.custom_dns,
        )));
    }
    parts.push("sites:".into());
    parts.extend(effective_domains(settings.blacklist_enabled, &settings.blacklist_domains));
    let digest = Sha256::digest(parts.join("\n").as_bytes());
    digest.iter().map(|b| format!("{b:02x}")).collect()
}

/// Makes the `@file` references of zapret arguments point into `root`, for the Windows
/// service, whose working folder is not zapret's own.
pub fn absolute_file_args(args: &[String], root: &Path) -> Vec<String> {
    args.iter()
        .map(|arg| match arg.split_once("=@") {
            Some((key, file)) if Path::new(file).is_relative() => {
                format!("{key}=@{}", root.join(file.replace('/', "\\")).display())
            }
            _ => arg.clone(),
        })
        .collect()
}

pub fn command_preview(kind: EngineKind, args: &[String]) -> String {
    format!("{} {}", kind.exe_name(), format_args_preview(args))
}

/// Resolves the engine's files and builds the command line for a profile.
pub fn build_launch(
    app: &AppHandle,
    arch: &str,
    profile: &Profile,
    dns_preset_id: &str,
    custom_dns: &CustomDnsConfig,
    force_dns_redir: Option<bool>,
    blacklist_path: Option<&Path>,
) -> Result<EngineLaunch, String> {
    let kind = profile.engine;
    let (exe_path, work_dir) = match kind {
        EngineKind::Goodbyedpi => {
            let dir = system::resolve_binary_dir(app, arch)
                .ok_or_else(|| missing_files_message(kind, arch))?;
            (dir.join(kind.exe_name()), dir)
        }
        EngineKind::Zapret | EngineKind::Zapret2 => {
            if arch != "x86_64" {
                return Err(missing_files_message(kind, arch));
            }
            let root = resolve_zapret_root(app, kind).ok_or_else(|| missing_files_message(kind, arch))?;
            (root.join("x86_64").join(kind.exe_name()), root)
        }
    };
    let args = profile_args(profile, dns_preset_id, custom_dns, force_dns_redir, blacklist_path);
    let mut preview = command_preview(kind, &args);
    let dns_companion = if kind != EngineKind::Goodbyedpi && force_dns_redir.unwrap_or(profile.uses_dns_redir) {
        dns_companion(app, arch, dns_preset_id, custom_dns)?
    } else {
        None
    };
    if let Some(c) = &dns_companion {
        preview = format!("{preview} + {}", command_preview(EngineKind::Goodbyedpi, &c.args));
    }
    Ok(EngineLaunch { kind, exe_path, work_dir, args, preview, dns_companion })
}

fn dns_companion(
    app: &AppHandle,
    arch: &str,
    dns_preset_id: &str,
    custom_dns: &CustomDnsConfig,
) -> Result<Option<DnsCompanion>, String> {
    let dns = resolve_dns_config(dns_preset_id, custom_dns);
    let args = dns_redirect_args(&dns);
    let Some(target) = dns_target(&dns) else {
        return Ok(None);
    };
    let dir = system::resolve_binary_dir(app, arch)
        .ok_or_else(|| missing_files_message(EngineKind::Goodbyedpi, arch))?;
    Ok(Some(DnsCompanion {
        exe_path: dir.join(EngineKind::Goodbyedpi.exe_name()),
        work_dir: dir,
        args,
        target,
    }))
}

fn dns_target(dns: &CustomDnsConfig) -> Option<String> {
    let (ip, port) = if !dns.ipv4.trim().is_empty() {
        (dns.ipv4.trim(), dns.ipv4_port)
    } else if !dns.ipv6.trim().is_empty() {
        (dns.ipv6.trim(), dns.ipv6_port)
    } else {
        return None;
    };
    Some(if port > 0 { format!("{ip}:{port}") } else { ip.to_string() })
}

/// Starts the DNS companion of a launch, if it has one. Call it after the engine has
/// started, so the engine's own WinDivert build is the loaded driver. The child is
/// killed when dropped.
pub async fn start_dns_companion(launch: &EngineLaunch) -> Result<Option<Child>, String> {
    let Some(c) = &launch.dns_companion else {
        return Ok(None);
    };
    let mut cmd = system::hidden_tokio_command(&c.exe_path.to_string_lossy());
    cmd.current_dir(&c.work_dir)
        .args(&c.args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .kill_on_drop(true);
    let mut child = process_guard::spawn_bound(&mut cmd).map_err(|e| e.to_string())?;
    tokio::time::sleep(Duration::from_millis(300)).await;
    if let Ok(Some(status)) = child.try_wait() {
        let code = status.code().map(|c| c.to_string()).unwrap_or_else(|| "bilinmiyor".into());
        return Err(format!("kod: {code}"));
    }
    Ok(Some(child))
}

/// Kills a process and waits for it, so its WinDivert handle is closed afterwards.
pub async fn stop_child(child: Option<Child>) {
    if let Some(mut child) = child {
        let _ = child.kill().await;
        let _ = child.wait().await;
    }
}

/// Built-in profile ids that were removed, mapped to the profile that replaces them, so
/// settings that still name an old id keep working.
pub fn current_profile_id(id: &str) -> &str {
    match id {
        "zapret_standard" | "zapret_split" => "zapret_autottl",
        "zapret2_standard" | "zapret2_split" => "zapret2_autottl",
        other => other,
    }
}

/// GoodbyeDPI and zapret ship different builds of the WinDivert driver under the same
/// service name. When the engine changes, the loaded driver is stopped so the next
/// engine loads its own build. Call after the previous engine process and its DNS
/// companion have exited.
pub async fn prepare_driver(last_engine: &Mutex<Option<EngineKind>>, next: EngineKind) {
    let previous = {
        let mut guard = last_engine.lock().unwrap();
        let previous = *guard;
        *guard = Some(next);
        previous
    };
    if previous.is_some_and(|p| p != next) {
        let _ = tokio::task::spawn_blocking(system::stop_windivert_driver).await;
        tokio::time::sleep(std::time::Duration::from_millis(300)).await;
    }
}

/// Image names of every engine, for cleaning up stray processes.
pub fn all_exe_names() -> impl Iterator<Item = &'static str> {
    EngineKind::ALL.into_iter().map(EngineKind::exe_name)
}

/// Folders this app starts engines from. The Windows service runs its own copies from
/// ProgramData, so those are not included.
fn engine_roots(app: &AppHandle, arch: &str) -> Vec<PathBuf> {
    let mut roots: Vec<PathBuf> = system::resolve_binary_dir(app, arch).into_iter().collect();
    roots.extend(
        [EngineKind::Zapret, EngineKind::Zapret2]
            .into_iter()
            .filter_map(|kind| resolve_zapret_root(app, kind)),
    );
    roots
}

/// Ends engines from this app's folders that this session did not start, such as engines
/// an earlier session left running when it ended without cleanup. Does nothing while the
/// Windows service runs, in case it fell back to running from these folders.
/// Returns how many processes were ended.
pub async fn end_leftover_engines(app: &AppHandle, arch: &str) -> usize {
    let roots = engine_roots(app, arch);
    let names: Vec<&'static str> = all_exe_names().collect();
    tokio::task::spawn_blocking(move || {
        if system::query_service_status().running {
            return 0;
        }
        process_guard::end_leftover_engines(&names, &roots)
    })
    .await
    .unwrap_or(0)
}

fn args(list: &[&str]) -> Vec<String> {
    list.iter().map(|s| s.to_string()).collect()
}

/// WinDivert filter and Discord voice / STUN block shared by every zapret (v1) profile.
fn zapret_v1(tcp80: &[&str], tcp443: &[&str]) -> Vec<String> {
    let mut v = args(&[
        "--wf-tcp=80,443",
        "--wf-udp=443",
        "--wf-raw-part=@filters/windivert_part.discord_media.txt",
        "--wf-raw-part=@filters/windivert_part.stun.txt",
        "--filter-tcp=80",
        HOSTLIST_PLACEHOLDER,
    ]);
    v.extend(args(tcp80));
    v.extend(args(&["--new", "--filter-tcp=443", HOSTLIST_PLACEHOLDER]));
    v.extend(args(tcp443));
    v.extend(args(&[
        "--new",
        "--filter-udp=443",
        HOSTLIST_PLACEHOLDER,
        "--dpi-desync=fake",
        "--dpi-desync-repeats=6",
        "--new",
        "--filter-l7=discord,stun",
        "--dpi-desync=fake",
    ]));
    v
}

/// Same layout for zapret2, whose strategies are Lua functions.
fn zapret_v2(tcp80: &[&str], tcp443: &[&str]) -> Vec<String> {
    let mut v = args(&[
        "--wf-tcp-out=80,443",
        "--wf-udp-out=443",
        "--wf-raw-part=@filters/windivert_part.discord_media.txt",
        "--wf-raw-part=@filters/windivert_part.stun.txt",
        "--lua-init=@lua/zapret-lib.lua",
        "--lua-init=@lua/zapret-antidpi.lua",
        "--filter-tcp=80",
        "--filter-l7=http",
        HOSTLIST_PLACEHOLDER,
        "--payload=http_req",
    ]);
    v.extend(args(tcp80));
    v.extend(args(&[
        "--new",
        "--filter-tcp=443",
        "--filter-l7=tls",
        HOSTLIST_PLACEHOLDER,
        "--payload=tls_client_hello",
    ]));
    v.extend(args(tcp443));
    v.extend(args(&[
        "--new",
        "--filter-udp=443",
        "--filter-l7=quic",
        HOSTLIST_PLACEHOLDER,
        "--payload=quic_initial",
        "--lua-desync=fake:blob=fake_default_quic:repeats=6",
        "--new",
        "--filter-l7=discord,stun",
        "--payload=discord_ip_discovery,stun",
        "--lua-desync=fake:blob=0x00000000000000000000000000000000:repeats=2",
    ]));
    v
}

struct ZapretText {
    name: &'static str,
    short_label: &'static str,
    description: &'static str,
}

fn zapret_profile(id: &str, engine: EngineKind, tr: ZapretText, en: ZapretText, base_args: Vec<String>) -> Profile {
    let global = cfg!(feature = "global");
    let text = if global { en } else { tr };
    Profile {
        id: id.into(),
        name: text.name.into(),
        short_label: text.short_label.into(),
        description: text.description.into(),
        base_args,
        uses_dns_redir: true,
        has_ttl: true,
        is_aggressive: false,
        recommended: false,
        is_custom: false,
        tags: if global {
            vec!["Experimental".into(), "Built-in DNS".into(), "Discord Voice".into()]
        } else {
            vec!["Deneysel".into(), "Dahili DNS".into(), "Discord Ses".into()]
        },
        note: format!("{} strategy (experimental)", engine.label()),
        engine,
    }
}

/// Experimental zapret profiles, shared by both editions. Only TTL-limited fakes got
/// through in field tests on a Türk Telekom line (md5sig fooling and split-only
/// strategies did not), so every profile sends fakes that expire before the server.
pub fn zapret_profiles() -> Vec<Profile> {
    vec![
        zapret_profile(
            "zapret_autottl",
            EngineKind::Zapret,
            ZapretText {
                name: "zapret — Sahte Paket + Otomatik TTL (Deneysel)",
                short_label: "zapret TTL",
                description: "Sahte paketlerin yalnızca DPI cihazına ulaşması için TTL'yi otomatik ayarlar. İlk olarak bunu deneyin. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
            },
            ZapretText {
                name: "zapret — Fake + Auto TTL (Experimental)",
                short_label: "zapret TTL",
                description: "Sets the TTL automatically so fake packets only reach the DPI device. Try this one first. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
            },
            zapret_v1(
                &["--dpi-desync=fake,multisplit", "--dpi-desync-split-pos=method+2", "--dpi-desync-autottl"],
                &["--dpi-desync=fake,multidisorder", "--dpi-desync-split-pos=1,midsld", "--dpi-desync-autottl"],
            ),
        ),
        zapret_profile(
            "zapret_ttl5",
            EngineKind::Zapret,
            ZapretText {
                name: "zapret — Sahte Paket + TTL 5 (Deneysel)",
                short_label: "zapret TTL5",
                description: "Sahte paketleri sabit TTL 5 ile gönderir. Otomatik TTL çalışmazsa deneyin. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
            },
            ZapretText {
                name: "zapret — Fake + TTL 5 (Experimental)",
                short_label: "zapret TTL5",
                description: "Sends fake packets with a fixed TTL of 5. Try it if Auto TTL does not work. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
            },
            zapret_v1(
                &["--dpi-desync=fake,multisplit", "--dpi-desync-split-pos=method+2", "--dpi-desync-ttl=5"],
                &["--dpi-desync=fake,multidisorder", "--dpi-desync-split-pos=2", "--dpi-desync-ttl=5"],
            ),
        ),
        zapret_profile(
            "zapret2_autottl",
            EngineKind::Zapret2,
            ZapretText {
                name: "zapret2 — Sahte Paket + Otomatik TTL (Deneysel)",
                short_label: "zapret2 TTL",
                description: "zapret'in yeni sürümüyle, TTL'si otomatik ayarlanan sahte paketler. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
            },
            ZapretText {
                name: "zapret2 — Fake + Auto TTL (Experimental)",
                short_label: "zapret2 TTL",
                description: "The newer zapret engine with automatically tuned TTL on fake packets. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
            },
            zapret_v2(
                &["--lua-desync=fake:blob=fake_default_http:ip_autottl=-1,3-20:ip_ttl=5", "--lua-desync=multisplit:pos=method+2"],
                &["--lua-desync=fake:blob=fake_default_tls:ip_autottl=-1,3-20:ip_ttl=5", "--lua-desync=multidisorder:pos=1,midsld"],
            ),
        ),
        zapret_profile(
            "zapret2_ttl5",
            EngineKind::Zapret2,
            ZapretText {
                name: "zapret2 — Sahte Paket + TTL 5 (Deneysel)",
                short_label: "zapret2 TTL5",
                description: "zapret'in yeni sürümüyle, sabit TTL 5 ile sahte paketler. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
            },
            ZapretText {
                name: "zapret2 — Fake + TTL 5 (Experimental)",
                short_label: "zapret2 TTL5",
                description: "The newer zapret engine with fake packets at a fixed TTL of 5. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
            },
            zapret_v2(
                &["--lua-desync=fake:blob=fake_default_http:ip_ttl=5", "--lua-desync=multisplit:pos=method+2"],
                &["--lua-desync=fake:blob=fake_default_tls:ip_ttl=5", "--lua-desync=multidisorder:pos=2"],
            ),
        ),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hostlist_placeholder_is_replaced_or_dropped() {
        let base = args(&["--filter-tcp=443", HOSTLIST_PLACEHOLDER, "--dpi-desync=fake"]);
        assert_eq!(expand_zapret_args(&base, None), args(&["--filter-tcp=443", "--dpi-desync=fake"]));
        let list = Path::new(r"C:\Users\A B\peepDPI\blacklist.txt");
        assert_eq!(
            expand_zapret_args(&base, Some(list)),
            args(&["--filter-tcp=443", r"--hostlist=C:\Users\A B\peepDPI\blacklist.txt", "--dpi-desync=fake"])
        );
    }

    #[test]
    fn settings_key_changes_only_with_what_reaches_the_engine() {
        let profiles = crate::profiles::get_builtin_profiles();
        for engine in [EngineKind::Goodbyedpi, EngineKind::Zapret, EngineKind::Zapret2] {
            let profile = profiles
                .iter()
                .find(|p| p.engine == engine && p.uses_dns_redir)
                .expect("a profile with DNS redirection");
            let mut base = AppSettings::default();
            base.dns_preset_id = "yandex".into();
            base.blacklist_domains = vec!["discord.com".into(), "roblox.com".into()];
            let key = |change: &dyn Fn(&mut AppSettings)| {
                let mut s = base.clone();
                change(&mut s);
                settings_key(profile, &s)
            };
            let same = key(&|_| {});
            assert_ne!(same, key(&|s| s.dns_preset_id = "cloudflare".into()), "{engine:?} DNS");
            assert_ne!(same, key(&|s| s.force_dns_redir = Some(false)), "{engine:?} DNS off");
            let listed = key(&|s| s.blacklist_enabled = true);
            assert_ne!(same, listed, "{engine:?} list on");
            assert_ne!(
                listed,
                key(&|s| {
                    s.blacklist_enabled = true;
                    s.blacklist_domains.pop();
                }),
                "{engine:?} list edited"
            );
            assert_eq!(
                listed,
                key(&|s| {
                    s.blacklist_enabled = true;
                    s.blacklist_domains.reverse();
                }),
                "{engine:?} list order"
            );
            // Nothing the engine uses: no need to reconnect.
            assert_eq!(same, key(&|s| s.blacklist_domains.clear()), "{engine:?} list is off");
            assert_eq!(same, key(&|s| s.theme = "light".into()), "{engine:?} theme");
        }
    }

    #[test]
    fn service_args_point_into_the_service_folder() {
        let root = Path::new(r"C:\ProgramData\peepDPI\zapret2");
        let given = args(&[
            "--wf-raw-part=@filters/windivert_part.stun.txt",
            "--lua-init=@lua/zapret-lib.lua",
            r"--hostlist=C:\ProgramData\peepDPI\blacklist.txt",
            r"--wf-raw=@C:\own\filter.txt",
        ]);
        assert_eq!(
            absolute_file_args(&given, root),
            args(&[
                r"--wf-raw-part=@C:\ProgramData\peepDPI\zapret2\filters\windivert_part.stun.txt",
                r"--lua-init=@C:\ProgramData\peepDPI\zapret2\lua\zapret-lib.lua",
                r"--hostlist=C:\ProgramData\peepDPI\blacklist.txt",
                r"--wf-raw=@C:\own\filter.txt",
            ])
        );
    }

    #[test]
    fn zapret_profiles_are_well_formed() {
        let profiles = zapret_profiles();
        assert_eq!(profiles.len(), 4);
        let mut ids: Vec<&str> = profiles.iter().map(|p| p.id.as_str()).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), 4, "profile ids must be unique");
        for p in &profiles {
            assert_ne!(p.engine, EngineKind::Goodbyedpi);
            // DNS goes through the GoodbyeDPI companion unless the user turns it off.
            assert!(p.uses_dns_redir);
            // Field tests: only TTL-limited fakes got through.
            assert!(p.base_args.iter().any(|a| a.contains("ttl")), "{}", p.id);
            // Every TCP block and the QUIC block carry the hostlist placeholder.
            let holders = p.base_args.iter().filter(|a| a.as_str() == HOSTLIST_PLACEHOLDER).count();
            assert_eq!(holders, 3, "{}", p.id);
            // zapret2 rejects the v1 filter names and vice versa.
            let v1_filter = p.base_args.iter().any(|a| a.starts_with("--wf-tcp="));
            let v2_filter = p.base_args.iter().any(|a| a.starts_with("--wf-tcp-out="));
            match p.engine {
                EngineKind::Zapret => assert!(v1_filter && !v2_filter, "{}", p.id),
                EngineKind::Zapret2 => assert!(v2_filter && !v1_filter, "{}", p.id),
                EngineKind::Goodbyedpi => unreachable!(),
            }
        }
    }

    #[test]
    fn removed_profile_ids_map_to_existing_profiles() {
        let ids: Vec<String> = zapret_profiles().into_iter().map(|p| p.id).collect();
        for old in ["zapret_standard", "zapret_split", "zapret2_standard", "zapret2_split"] {
            assert!(ids.iter().any(|id| id == current_profile_id(old)), "{old}");
        }
        assert_eq!(current_profile_id("turkey_default"), "turkey_default");
    }

    #[test]
    fn dns_target_prefers_ipv4_and_skips_empty_config() {
        let mut dns = CustomDnsConfig {
            ipv4: "77.88.8.8".into(),
            ipv4_port: 1253,
            ipv6: "2a02:6b8::feed:0ff".into(),
            ipv6_port: 1253,
        };
        assert_eq!(dns_target(&dns).as_deref(), Some("77.88.8.8:1253"));
        dns.ipv4 = " ".into();
        assert_eq!(dns_target(&dns).as_deref(), Some("2a02:6b8::feed:0ff:1253"));
        dns.ipv6.clear();
        assert_eq!(dns_target(&dns), None);
    }

    #[test]
    fn engine_kind_serializes_lowercase() {
        assert_eq!(serde_json::to_string(&EngineKind::Zapret2).unwrap(), "\"zapret2\"");
        let parsed: EngineKind = serde_json::from_str("\"goodbyedpi\"").unwrap();
        assert_eq!(parsed, EngineKind::Goodbyedpi);
    }
}

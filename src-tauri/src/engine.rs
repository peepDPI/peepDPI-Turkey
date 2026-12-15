//! DPI engines peepDPI can run: GoodbyeDPI (default) and zapret (winws / winws2).
//!
//! Every profile names its engine. This module finds the engine's files, turns a
//! profile into a command line and keeps the WinDivert driver consistent when the
//! engine changes, because each engine ships its own build of the driver.

use crate::models::{CustomDnsConfig, Profile};
use crate::profiles::{build_profile_args, format_args_preview};
use crate::system;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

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
    fn resource_folder(self) -> Option<&'static str> {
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
/// redirection and takes the domain list through its hostlist placeholder.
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
    let preview = command_preview(kind, &args);
    Ok(EngineLaunch { kind, exe_path, work_dir, args, preview })
}

/// GoodbyeDPI and zapret ship different builds of the WinDivert driver under the same
/// service name. When the engine changes, the loaded driver is stopped so the next
/// engine loads its own build. Call after the previous engine process has exited.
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
        uses_dns_redir: false,
        has_ttl: false,
        is_aggressive: false,
        recommended: false,
        is_custom: false,
        tags: if global {
            vec!["Experimental".into(), engine.label().into(), "Discord Voice".into()]
        } else {
            vec!["Deneysel".into(), engine.label().into(), "Discord Ses".into()]
        },
        note: format!("{} strategy (experimental)", engine.label()),
        engine,
    }
}

/// Experimental zapret profiles, shared by both editions.
pub fn zapret_profiles() -> Vec<Profile> {
    vec![
        zapret_profile(
            "zapret_standard",
            EngineKind::Zapret,
            ZapretText {
                name: "zapret — Standart (Deneysel)",
                short_label: "zapret Std",
                description: "zapret motoruyla sahte paket + bölme. Discord sesli sohbet (UDP) desteği içerir. DNS yönlendirmesi yoktur; gerekirse Adaptör DNS veya Şifreli DNS kullanın.",
            },
            ZapretText {
                name: "zapret — Standard (Experimental)",
                short_label: "zapret Std",
                description: "zapret engine with fake packets and splitting. Includes Discord voice chat (UDP) support. No DNS redirection; use Adapter DNS or Encrypted DNS if needed.",
            },
            zapret_v1(
                &["--dpi-desync=fake,multisplit", "--dpi-desync-split-pos=method+2", "--dpi-desync-fooling=md5sig"],
                &["--dpi-desync=fake,multidisorder", "--dpi-desync-split-pos=1,midsld", "--dpi-desync-fooling=badseq,md5sig"],
            ),
        ),
        zapret_profile(
            "zapret_split",
            EngineKind::Zapret,
            ZapretText {
                name: "zapret — Yalnızca Bölme (Deneysel)",
                short_label: "zapret Böl",
                description: "Sahte paket göndermeden yalnızca bölme yapar; en hafif zapret profili. Discord sesli sohbet (UDP) desteği içerir. DNS yönlendirmesi yoktur.",
            },
            ZapretText {
                name: "zapret — Split Only (Experimental)",
                short_label: "zapret Split",
                description: "Splits packets without sending fakes; the lightest zapret profile. Includes Discord voice chat (UDP) support. No DNS redirection.",
            },
            zapret_v1(
                &["--dpi-desync=multisplit", "--dpi-desync-split-pos=method+2"],
                &["--dpi-desync=multisplit", "--dpi-desync-split-pos=1,midsld"],
            ),
        ),
        zapret_profile(
            "zapret_autottl",
            EngineKind::Zapret,
            ZapretText {
                name: "zapret — Sahte Paket + Otomatik TTL (Deneysel)",
                short_label: "zapret TTL",
                description: "Sahte paketlerin yalnızca DPI cihazına ulaşması için TTL'yi otomatik ayarlar. Standart profil çalışmazsa deneyin. Discord sesli sohbet desteği içerir. DNS yönlendirmesi yoktur.",
            },
            ZapretText {
                name: "zapret — Fake + Auto TTL (Experimental)",
                short_label: "zapret TTL",
                description: "Sets the TTL automatically so fake packets only reach the DPI device. Try it if the standard profile does not work. Includes Discord voice chat support. No DNS redirection.",
            },
            zapret_v1(
                &["--dpi-desync=fake,multisplit", "--dpi-desync-split-pos=method+2", "--dpi-desync-autottl"],
                &["--dpi-desync=fake,multidisorder", "--dpi-desync-split-pos=1,midsld", "--dpi-desync-autottl"],
            ),
        ),
        zapret_profile(
            "zapret2_standard",
            EngineKind::Zapret2,
            ZapretText {
                name: "zapret2 — Standart (Deneysel)",
                short_label: "zapret2 Std",
                description: "zapret'in yeni sürümüyle sahte paket + bölme. Discord sesli sohbet (UDP) desteği içerir. DNS yönlendirmesi yoktur.",
            },
            ZapretText {
                name: "zapret2 — Standard (Experimental)",
                short_label: "zapret2 Std",
                description: "The newer zapret engine with fake packets and splitting. Includes Discord voice chat (UDP) support. No DNS redirection.",
            },
            zapret_v2(
                &["--lua-desync=fake:blob=fake_default_http:tcp_md5", "--lua-desync=multisplit:pos=method+2"],
                &["--lua-desync=fake:blob=fake_default_tls:tcp_md5:tcp_seq=-10000", "--lua-desync=multidisorder:pos=1,midsld"],
            ),
        ),
        zapret_profile(
            "zapret2_split",
            EngineKind::Zapret2,
            ZapretText {
                name: "zapret2 — Yalnızca Bölme (Deneysel)",
                short_label: "zapret2 Böl",
                description: "zapret'in yeni sürümüyle, sahte paket göndermeden yalnızca bölme. Discord sesli sohbet (UDP) desteği içerir. DNS yönlendirmesi yoktur.",
            },
            ZapretText {
                name: "zapret2 — Split Only (Experimental)",
                short_label: "zapret2 Split",
                description: "The newer zapret engine, splitting packets without fakes. Includes Discord voice chat (UDP) support. No DNS redirection.",
            },
            zapret_v2(
                &["--lua-desync=multisplit:pos=method+2"],
                &["--lua-desync=multisplit:pos=1,midsld"],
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
    fn zapret_profiles_are_well_formed() {
        let profiles = zapret_profiles();
        assert_eq!(profiles.len(), 5);
        let mut ids: Vec<&str> = profiles.iter().map(|p| p.id.as_str()).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), 5, "profile ids must be unique");
        for p in &profiles {
            assert_ne!(p.engine, EngineKind::Goodbyedpi);
            assert!(!p.uses_dns_redir);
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
    fn engine_kind_serializes_lowercase() {
        assert_eq!(serde_json::to_string(&EngineKind::Zapret2).unwrap(), "\"zapret2\"");
        let parsed: EngineKind = serde_json::from_str("\"goodbyedpi\"").unwrap();
        assert_eq!(parsed, EngineKind::Goodbyedpi);
    }
}

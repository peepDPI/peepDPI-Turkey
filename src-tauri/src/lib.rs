mod automation;
mod bug_report;
mod engine;
mod hotkey;
mod log_text;
mod models;
mod network_tools;
mod notifications;
mod process_guard;
mod profiles;
mod single_instance;
mod state;
mod system;
mod tray_icons;
mod ui_lang;
mod updater;

use chrono::Utc;
use models::{
    ActiveNetworkInfo, AppSettings, AppStatus, BrowserQuicStatus, BugReportBuildResult,
    BugReportSubmission, BugReportSuggestion, ConnectionProbeResult, CustomProfile,
    DefenderExclusionStatus, DiagnosticsReport, DiscordRepairReport, DiscordVoiceReport,
    DnsBenchmarkEntry, DnsPreset, DohStatus, EmergencyRecoveryReport, GithubRelease,
    IspDetectionResult, LogEntry, NetworkAdapterInfo, NetworkProfileRule, Profile,
    ProfileTestResult, RecoveryStepResult, RemoteBlacklistResult,
    SettingsBackupEnvelope, UpdateCheckResult, WindowBounds,
};
use profiles::{
    blacklist_file_path, default_profile_id, find_profile_in,
    get_all_profiles, get_builtin_profiles, get_dns_presets, sanitize_domain,
    save_settings, short_label_in, sync_blacklist_file, validate_custom_args,
};
use state::AppState;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicU8, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, RunEvent, State,
    WebviewWindow, WindowEvent,
};
use tokio::io::{AsyncBufReadExt, BufReader};
use tray_icons::TrayVisualState;

const TRAY_ID: &str = "peepdpi-tray";
/// Passed as the tray's active label while the Windows service runs; shown in the UI language.
const TRAY_SERVICE_LABEL: &str = "@service";
const MAX_WATCHDOG_RETRIES: u32 = 5;
static LAST_TRAY_VISUAL: AtomicU8 = AtomicU8::new(255);
static WINDOW_BOUNDS_SAVE_GEN: AtomicU64 = AtomicU64::new(0);
static LAST_NOTIFIED_UPDATE: std::sync::OnceLock<std::sync::Mutex<Option<String>>> =
    std::sync::OnceLock::new();

fn notify_if_allowed(state: &AppState, kind: &str, title: ui_lang::Text, body: ui_lang::Text) {
    let settings = state.settings.lock().unwrap().clone();
    if !settings.notifications_enabled {
        return;
    }
    let allowed = match kind {
        "watchdog" => settings.notify_on_watchdog,
        "disconnect" => settings.notify_on_disconnect,
        "update" => settings.notify_on_update,
        _ => true,
    };
    if allowed {
        let english = ui_lang::is_english(&settings.language);
        notifications::notify_async(title.pick(english), body.pick(english));
    }
}

fn apply_tray_visual_icon(app: &AppHandle, state: TrayVisualState, force: bool) {
    let code = match state {
        TrayVisualState::Inactive => 0,
        TrayVisualState::Active => 1,
        TrayVisualState::Testing => 2,
    };
    if !force && LAST_TRAY_VISUAL.load(Ordering::SeqCst) == code {
        return;
    }
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };
    if let Some(icon) = tray_icons::icon_for_state(state) {
        if tray.set_icon(Some(icon)).is_ok() {
            LAST_TRAY_VISUAL.store(code, Ordering::SeqCst);
        }
    }
}

fn rebuild_tray_menu(app: &AppHandle, is_active: bool, active_label: Option<&str>) {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };

    let is_testing = app
        .try_state::<AppState>()
        .map(|s| s.testing.load(Ordering::SeqCst))
        .unwrap_or(false);

    let visual = if is_testing {
        TrayVisualState::Testing
    } else if is_active {
        TrayVisualState::Active
    } else {
        TrayVisualState::Inactive
    };
    apply_tray_visual_icon(app, visual, false);

    let (settings, net_name, is_mini) = app
        .try_state::<AppState>()
        .map(|s| {
            let st_settings = s.settings.lock().unwrap().clone();
            let net = s.automation.lock().unwrap().current_network_name.clone();
            let mini = s.mini_mode.load(Ordering::SeqCst);
            (st_settings, net, mini)
        })
        .unwrap_or_else(|| (AppSettings::default(), None, false));

    let all_profiles = get_all_profiles(&settings.custom_profiles);
    let selected_profile = all_profiles
        .iter()
        .find(|p| p.id == settings.selected_profile_id);
    let en = ui_lang::is_english(&settings.language);
    let display_label = match active_label {
        Some(TRAY_SERVICE_LABEL) => if en { "Windows Service" } else { "Windows Servisi" },
        Some(label) => label,
        None => selected_profile.map(|p| short_label_in(p, en)).unwrap_or("peepDPI"),
    };
    let tr_en = |tr: &'static str, english: &'static str| if en { english } else { tr };
    let net_suffix = net_name
        .as_deref()
        .filter(|s| !s.is_empty())
        .map(|n| format!(" · {n}"))
        .unwrap_or_default();

    let tip = if is_testing {
        tr_en("peepDPI — Profiller test ediliyor...", "peepDPI — Testing profiles...").to_string()
    } else if is_active {
        format!("peepDPI — {} ({display_label}{net_suffix})", tr_en("Bağlı", "Connected"))
    } else {
        format!("peepDPI — {} ({display_label}{net_suffix})", tr_en("Bağlı Değil", "Disconnected"))
    };
    let _ = tray.set_tooltip(Some(&tip));

    let Ok(menu) = Menu::new(app) else {
        return;
    };

    let status_text = if is_active {
        format!("● {}: {display_label}{net_suffix}", tr_en("Bağlı", "Connected"))
    } else {
        format!("○ {} — {display_label}{net_suffix}", tr_en("Bağlı Değil", "Disconnected"))
    };

    if let Ok(status_item) = MenuItem::with_id(app, "status_lbl", status_text, false, None::<&str>)
    {
        let _ = menu.append(&status_item);
    }
    if let Ok(sep1) = PredefinedMenuItem::separator(app) {
        let _ = menu.append(&sep1);
    }
    if let Ok(show_item) =
        MenuItem::with_id(app, "show", tr_en("Pencereyi Göster / Gizle", "Show / Hide Window"), true, None::<&str>)
    {
        let _ = menu.append(&show_item);
    }
    let mini_label = if is_mini {
        tr_en("Tam Pencereye Dön", "Back to Full Window")
    } else {
        tr_en("Mini Pencereyi Aç", "Open Mini Window")
    };
    if let Ok(mini_item) = MenuItem::with_id(app, "mini_toggle", mini_label, true, None::<&str>) {
        let _ = menu.append(&mini_item);
    }
    let service_shown = active_label == Some(TRAY_SERVICE_LABEL);
    let toggle_label = match (is_active, service_shown, settings.run_mode == "service") {
        (true, true, _) => tr_en("Windows Servisini Durdur", "Stop Windows Service"),
        (true, false, _) => tr_en("Anlık Modu Durdur", "Stop Instant Mode"),
        (false, _, true) => tr_en("Windows Servisini Başlat", "Start Windows Service"),
        (false, _, false) => tr_en("Anlık Modu Başlat", "Start Instant Mode"),
    };
    if let Ok(toggle_item) = MenuItem::with_id(app, "toggle", toggle_label, true, None::<&str>) {
        let _ = menu.append(&toggle_item);
    }

    if let Ok(profile_submenu) = Submenu::new(app, tr_en("Profil Seç", "Select Profile"), true) {
        for p in &all_profiles {
            let prefix = if p.id == settings.selected_profile_id {
                "✓ "
            } else {
                "   "
            };
            if let Ok(item) = MenuItem::with_id(
                app,
                format!("profile::{}", p.id),
                format!("{prefix}{}", short_label_in(p, en)),
                true,
                None::<&str>,
            ) {
                let _ = profile_submenu.append(&item);
            }
        }
        let _ = menu.append(&profile_submenu);
    }

    if let Ok(probe_item) =
        MenuItem::with_id(app, "quick_probe", tr_en("Hızlı Bağlantı Testi", "Quick Connection Test"), true, None::<&str>)
    {
        let _ = menu.append(&probe_item);
    }

    if let Ok(sep2) = PredefinedMenuItem::separator(app) {
        let _ = menu.append(&sep2);
    }
    if let Ok(quit_item) = MenuItem::with_id(app, "quit", tr_en("Durdur ve Çık", "Stop & Exit"), true, None::<&str>) {
        let _ = menu.append(&quit_item);
    }

    let _ = tray.set_menu(Some(menu));
}

/// Rebuilds the tray from what is connected now, for changes that do not touch the connection
/// (settings, profiles, the mini window). The service part is its last known state.
async fn refresh_tray(app: &AppHandle, state: &AppState) {
    let active_profile = {
        let g = state.process.lock().await;
        g.child.as_ref().map(|_| g.active_profile_id.clone())
    };
    let Some(profile_id) = active_profile else {
        let service_running = state.service_running.load(Ordering::SeqCst);
        rebuild_tray_menu(app, service_running, service_running.then_some(TRAY_SERVICE_LABEL));
        return;
    };
    let (profile, english) = {
        let settings = state.settings.lock().unwrap();
        (
            profile_id.and_then(|id| find_profile_in(&id, &settings.custom_profiles)),
            ui_lang::is_english(&settings.language),
        )
    };
    rebuild_tray_menu(app, true, profile.as_ref().map(|p| short_label_in(p, english)));
}

async fn refresh_process_liveness(state: &AppState, app: &AppHandle) {
    let mut proc_guard = state.process.lock().await;
    if let Some(companion) = proc_guard.dns_companion.as_mut() {
        if let Ok(Some(_)) = companion.try_wait() {
            proc_guard.dns_companion = None;
            state.push_log(
                app,
                "warn",
                "DNS",
                "DNS yönlendirmesi (goodbyedpi.exe) beklenmedik şekilde kapandı. Siteler açılmazsa bağlantıyı yeniden başlatın.",
            );
        }
    }
    if let Some(ref mut child) = proc_guard.child {
        if let Ok(Some(exit_status)) = child.try_wait() {
            let code_str = exit_status
                .code()
                .map(|c| c.to_string())
                .unwrap_or_else(|| "bilinmiyor".into());
            let exe_name = proc_guard
                .active_command
                .as_deref()
                .and_then(|cmd| cmd.split(' ').next())
                .unwrap_or("goodbyedpi.exe")
                .to_string();
            proc_guard.child = None;
            proc_guard.dns_companion = None;
            proc_guard.pid = None;
            proc_guard.active_profile_id = None;
            proc_guard.active_command = None;
            proc_guard.started_at = None;
            drop(proc_guard);
            state.push_log(
                app,
                "warn",
                "Motor",
                format!("{exe_name} süreci sonlandı (çıkış kodu: {code_str})."),
            );
            let watchdog_on = state.settings.lock().unwrap().watchdog_enabled;
            if !watchdog_on {
                notify_if_allowed(
                    state,
                    "disconnect",
                    ui_lang::text("peepDPI Bağlantısı Kesildi", "peepDPI Disconnected"),
                    ui_lang::text(
                        format!("Bağlantı beklenmedik şekilde kapandı (çıkış kodu: {code_str}). Yeniden bağlanmak için peepDPI'ı açın."),
                        format!("The connection closed unexpectedly (exit code: {code_str}). Open peepDPI to reconnect."),
                    ),
                );
            }
            rebuild_tray_menu(app, false, None);
        }
    }
}

async fn build_status(app: &AppHandle, state: &AppState) -> AppStatus {
    refresh_process_liveness(state, app).await;
    let proc_guard = state.process.lock().await;
    let instant_running = proc_guard.child.is_some();
    let instant_pid = proc_guard.pid;
    let active_profile_id = proc_guard.active_profile_id.clone();
    let active_command = proc_guard.active_command.clone();
    let started_at = proc_guard.started_at;
    let watchdog_restarts = proc_guard.watchdog_restarts;
    let applied_key = proc_guard.applied_settings_key.clone();
    drop(proc_guard);

    let (mut service, autostart_enabled) = tokio::task::spawn_blocking(|| {
        (system::query_service_status(), system::is_autostart_enabled())
    })
    .await
    .unwrap_or_default();
    state.service_running.store(service.running, Ordering::SeqCst);
    if service.installed {
        let settings = state.settings.lock().unwrap();
        service.profile_id = settings
            .service_profile_id
            .clone()
            .filter(|id| find_profile_in(id, &settings.custom_profiles).is_some_and(|p| p.engine == service.engine));
    }
    let settings_pending = {
        let settings = state.settings.lock().unwrap();
        let running = if instant_running {
            active_profile_id.as_deref().zip(applied_key.as_deref())
        } else if service.running {
            service.profile_id.as_deref().zip(settings.service_settings_key.as_deref())
        } else {
            None
        };
        running.is_some_and(|(id, key)| {
            find_profile_in(id, &settings.custom_profiles)
                .is_some_and(|p| engine::settings_key(&p, &settings) != key)
        })
    };

    let bin_dir = system::resolve_binary_dir(app, state.arch);
    let binaries_ok = bin_dir.is_some();
    let testing = state.testing.load(Ordering::SeqCst);

    let visual = if testing {
        TrayVisualState::Testing
    } else if instant_running || service.running {
        TrayVisualState::Active
    } else {
        TrayVisualState::Inactive
    };
    apply_tray_visual_icon(app, visual, false);

    let hk = hotkey::current_status();
    let (current_network_name, paused_by_process, triggered_by_process) = {
        let auto = state.automation.lock().unwrap();
        (
            auto.current_network_name.clone(),
            auto.paused_by_process.clone(),
            auto.triggered_by_process.clone(),
        )
    };
    let mini_mode = state.mini_mode.load(Ordering::SeqCst);

    AppStatus {
        is_admin: state.is_admin,
        arch: state.arch.to_string(),
        instant_running,
        instant_pid,
        active_profile_id,
        active_command,
        started_at,
        service,
        binary_dir: bin_dir.map(|p| p.display().to_string()),
        binaries_ok,
        testing,
        autostart_enabled,
        watchdog_restarts,
        settings_pending,
        hotkey_registered: hk.registered,
        hotkey_shortcut: hk.shortcut,
        hotkey_error: hk.error,
        edition: if cfg!(feature = "global") {
            "global".into()
        } else {
            "turkey".into()
        },
        current_network_name,
        paused_by_process,
        triggered_by_process,
        mini_mode,
    }
}

async fn stop_instant_internal(
    app: &AppHandle,
    state: &AppState,
    clear_desired: bool,
) -> Result<bool, String> {
    let mut proc_guard = state.process.lock().await;
    if clear_desired {
        proc_guard.desired_running = false;
        proc_guard.desired_profile_id = None;
        proc_guard.watchdog_restarts = 0;
    }
    engine::stop_child(proc_guard.dns_companion.take()).await;
    if let Some(mut child) = proc_guard.child.take() {
        let _ = child.kill().await;
        let _ = child.wait().await;
        proc_guard.pid = None;
        proc_guard.active_profile_id = None;
        proc_guard.active_command = None;
        proc_guard.started_at = None;
        drop(proc_guard);
        state.push_log(app, "info", "Motor", "Bağlantı durduruldu.");
        rebuild_tray_menu(app, false, None);
        Ok(true)
    } else {
        drop(proc_guard);
        if clear_desired {
            rebuild_tray_menu(app, false, None);
        }
        Ok(false)
    }
}

/// What was connected before a test or repair took the connection over.
struct PreviousConnection {
    /// Profile that was running in Instant Mode.
    profile_id: Option<String>,
    service_running: bool,
    /// Engine processes the running service has (a zapret service runs two).
    service_processes: usize,
    service_engine: engine::EngineKind,
}

impl PreviousConnection {
    async fn capture(state: &AppState) -> Self {
        let profile_id = {
            let g = state.process.lock().await;
            g.child.as_ref().and(g.active_profile_id.clone())
        };
        let service = tokio::task::spawn_blocking(system::query_service_status)
            .await
            .unwrap_or_default();
        Self {
            profile_id,
            service_running: service.running,
            service_processes: if service.running { service.process_ids.len().max(1) } else { 0 },
            service_engine: service.engine,
        }
    }

    /// Brings the connection back to how it was, replacing whatever runs now.
    async fn restore(&self, app: &AppHandle, state: &AppState) -> Result<(), String> {
        if let Some(profile_id) = &self.profile_id {
            return start_instant_internal(app, state, profile_id, false).await.map(|_| ());
        }
        let _ = stop_instant_internal(app, state, true).await;
        let service_runs = || system::query_service_status().running;
        if !self.service_running
            || tokio::task::spawn_blocking(service_runs).await.unwrap_or(false)
        {
            return Ok(());
        }
        engine::prepare_driver(&state.last_engine, self.service_engine).await;
        tokio::task::spawn_blocking(|| {
            system::start_existing_service()?;
            system::wait_until_service_runs(Duration::from_secs(5))
                .then_some(())
                .ok_or_else(|| "Servis başlatılamadı: zamanında çalışmaya başlamadı.".to_string())
        })
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
        state.push_log(app, "success", "Servis", format!("{} servisi yeniden başlatıldı.", self.service_engine.label()));
        Ok(())
    }

    /// Like `restore`, but tells the user when the connection could not be brought back.
    async fn restore_or_warn(&self, app: &AppHandle, state: &AppState) {
        if let Err(e) = self.restore(app, state).await {
            state.push_log(app, "error", "Motor", format!("Önceki bağlantı yeniden açılamadı: {e}"));
            notify_if_allowed(
                state,
                "disconnect",
                ui_lang::text("peepDPI Bağlantısı Kapalı", "peepDPI Is Disconnected"),
                ui_lang::text(
                    "Önceki bağlantınız yeniden açılamadı. Yeniden bağlanmak için peepDPI'ı açın.",
                    "Your previous connection could not be restored. Open peepDPI to reconnect.",
                ),
            );
        }
    }
}

/// Label for the tray menu when only the Windows service is running.
fn service_tray_label(status: &AppStatus) -> Option<&'static str> {
    (status.service.running && !status.instant_running).then_some(TRAY_SERVICE_LABEL)
}

/// Ends engines an earlier session left running (see `engine::end_leftover_engines`) and logs it.
async fn end_leftover_engines_logged(app: &AppHandle, state: &AppState) {
    if engine::end_leftover_engines(app, state.arch).await > 0 {
        state.push_log(app, "warn", "Motor", "Önceki oturumdan kalan bağlantı motorları kapatıldı.");
    }
}

/// Starts the DNS companion of a zapret launch and logs the outcome. The engine keeps
/// running when the companion fails: DNS may still work through DoH.
async fn start_dns_companion_logged(
    app: &AppHandle,
    state: &AppState,
    launch: &engine::EngineLaunch,
) -> Option<tokio::process::Child> {
    match engine::start_dns_companion(launch).await {
        Ok(Some(child)) => {
            if let Some(c) = &launch.dns_companion {
                state.push_log(app, "info", "DNS", format!("DNS yönlendirmesi GoodbyeDPI ile etkin ({}).", c.target));
            }
            Some(child)
        }
        Ok(None) => None,
        Err(e) => {
            state.push_log(
                app,
                "warn",
                "DNS",
                format!("DNS yönlendirmesi başlatılamadı ({e}). Siteler açılmazsa Şifreli DNS (DoH) kullanın."),
            );
            None
        }
    }
}

async fn start_instant_internal(
    app: &AppHandle,
    state: &AppState,
    profile_id: &str,
    from_watchdog: bool,
) -> Result<AppStatus, String> {
    if !state.is_admin {
        let msg = "Anlık modu başlatmak için Yönetici yetkisi gereklidir.";
        state.push_log(app, "error", "Yetki", msg);
        return Err(msg.into());
    }

    let settings = state.settings.lock().unwrap().clone();
    let profile = find_profile_in(profile_id, &settings.custom_profiles)
        .ok_or_else(|| format!("Geçersiz profil ID: {profile_id}"))?;

    // Prepare everything that can fail before stopping what runs now, so that an unwritable
    // site list or a missing engine file does not cost the user a working connection.
    let bl_path = sync_blacklist_file(
        settings.blacklist_enabled,
        &settings.blacklist_domains,
        false,
    )?;
    let launch = engine::build_launch(
        app,
        state.arch,
        &profile,
        &settings.dns_preset_id,
        &settings.custom_dns,
        settings.force_dns_redir,
        bl_path.as_deref(),
    )
    .inspect_err(|msg| state.push_log(app, "error", "Motor", msg))?;

    // Avoid WinDivert conflict if Windows service is running
    let svc_status = tokio::task::spawn_blocking(system::query_service_status)
        .await
        .unwrap_or_default();
    if svc_status.running {
        state.push_log(
            app,
            "warn",
            "Servis",
            format!(
                "Çalışan {} Windows servisi tespit edildi; çakışmayı önlemek için geçici olarak durduruluyor...",
                svc_status.engine.label()
            ),
        );
        let _ = tokio::task::spawn_blocking(system::stop_existing_service).await;
        tokio::time::sleep(Duration::from_millis(350)).await;
    }

    // Stop any previous instant process
    let _ = stop_instant_internal(app, state, !from_watchdog).await;
    end_leftover_engines_logged(app, state).await;

    engine::prepare_driver(&state.last_engine, launch.kind).await;
    let exe_name = launch.kind.exe_name();
    let engine_label = launch.kind.label();
    let cmd_preview = launch.preview.clone();

    state.push_log(
        app,
        "info",
        if from_watchdog { "Watchdog" } else { "Motor" },
        format!("Başlatılıyor [{}]: {}", profile.short_label, cmd_preview),
    );

    let mut cmd = system::hidden_tokio_command(&launch.exe_path.to_string_lossy());
    cmd.current_dir(&launch.work_dir)
        .args(&launch.args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = process_guard::spawn_bound(&mut cmd)
        .map_err(|e| format!("{exe_name} başlatılamadı: {e}"))?;

    let pid = child.id();

    // Stream stdout
    if let Some(stdout) = child.stdout.take() {
        let app_clone = app.clone();
        tauri::async_runtime::spawn(async move {
            let mut lines = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let clean = line.trim();
                if !clean.is_empty() {
                    if let Some(st) = app_clone.try_state::<AppState>() {
                        st.push_log(&app_clone, "proc", engine_label, clean.to_string());
                    }
                }
            }
        });
    }

    // Stream stderr
    if let Some(stderr) = child.stderr.take() {
        let app_clone = app.clone();
        tauri::async_runtime::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let clean = line.trim();
                if !clean.is_empty() {
                    if let Some(st) = app_clone.try_state::<AppState>() {
                        st.push_log(&app_clone, "warn", engine_label, clean.to_string());
                    }
                }
            }
        });
    }

    // Wait briefly to catch immediate WinDivert startup failure
    tokio::time::sleep(Duration::from_millis(450)).await;
    if let Ok(Some(exit_status)) = child.try_wait() {
        let code = exit_status
            .code()
            .map(|c| c.to_string())
            .unwrap_or_else(|| "bilinmiyor".into());
        let msg = format!(
            "{exe_name} hemen kapandı (kod: {code}). WinDivert çakışması, geçersiz parametre veya antivirüs engeli olabilir."
        );
        state.push_log(app, "error", "Motor", &msg);
        return Err(msg);
    }

    let dns_companion = start_dns_companion_logged(app, state, &launch).await;

    {
        let mut proc_guard = state.process.lock().await;
        proc_guard.child = Some(child);
        proc_guard.dns_companion = dns_companion;
        proc_guard.pid = pid;
        proc_guard.active_profile_id = Some(profile.id.clone());
        proc_guard.active_command = Some(cmd_preview);
        proc_guard.applied_settings_key = Some(engine::settings_key(&profile, &settings));
        proc_guard.started_at = Some(Utc::now().timestamp_millis());
        proc_guard.desired_running = true;
        proc_guard.desired_profile_id = Some(profile.id.clone());
        if !from_watchdog {
            proc_guard.watchdog_restarts = 0;
        }
    }

    state.push_log(
        app,
        "success",
        if from_watchdog { "Watchdog" } else { "Motor" },
        format!(
            "Bağlantı aktif — {} (PID: {}){}",
            profile.name,
            pid.map(|p| p.to_string()).unwrap_or_else(|| "-".into()),
            if bl_path.is_some() {
                " [Domain Listesi Aktif]"
            } else {
                ""
            }
        ),
    );
    let label = short_label_in(&profile, ui_lang::is_english(&settings.language));
    rebuild_tray_menu(app, true, Some(label));

    let status = build_status(app, state).await;
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

#[tauri::command]
fn get_profiles(state: State<'_, AppState>) -> Vec<Profile> {
    let settings = state.settings.lock().unwrap();
    get_all_profiles(&settings.custom_profiles)
}

#[tauri::command]
fn get_dns_presets_cmd() -> Vec<DnsPreset> {
    get_dns_presets()
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> AppSettings {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
async fn update_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    mut settings: AppSettings,
) -> Result<AppSettings, String> {
    if settings.hotkey_enabled {
        let (_, _, canonical) = hotkey::parse_shortcut(&settings.hotkey_shortcut)?;
        settings.hotkey_shortcut = canonical;
    }

    // Normalize v1.0.8 automation fields
    let mut clean_triggers: Vec<String> = settings
        .trigger_processes
        .iter()
        .filter_map(|p| automation::sanitize_process_name(p))
        .collect();
    clean_triggers.sort();
    clean_triggers.dedup();
    settings.trigger_processes = clean_triggers;

    let mut clean_pauses: Vec<String> = settings
        .pause_processes
        .iter()
        .filter_map(|p| automation::sanitize_process_name(p))
        .collect();
    clean_pauses.sort();
    clean_pauses.dedup();
    settings.pause_processes = clean_pauses;

    if !matches!(settings.pause_action.as_str(), "stop" | "blacklist") {
        settings.pause_action = "stop".into();
    }
    settings.failover_interval_minutes = settings.failover_interval_minutes.clamp(1, 120);

    let mut clean_failover: Vec<String> = Vec::new();
    for pid in &settings.failover_profile_ids {
        if find_profile_in(pid, &settings.custom_profiles).is_some()
            && !clean_failover.contains(pid)
        {
            clean_failover.push(pid.clone());
        }
    }
    settings.failover_profile_ids = clean_failover;

    let mut clean_rules: Vec<NetworkProfileRule> = Vec::new();
    for (idx, mut rule) in settings.network_rules.into_iter().enumerate() {
        rule.network_name = rule.network_name.trim().to_string();
        if rule.network_name.is_empty() {
            continue;
        }
        if rule.id.trim().is_empty() {
            rule.id = format!("net_rule_{}", idx + 1);
        }
        if !matches!(rule.action.as_str(), "profile" | "stop") {
            rule.action = "profile".into();
        }
        if rule.action == "stop" {
            rule.profile_id = None;
        } else {
            let valid = rule
                .profile_id
                .as_deref()
                .and_then(|pid| find_profile_in(pid, &settings.custom_profiles))
                .is_some();
            if !valid {
                rule.profile_id = Some(default_profile_id().into());
            }
        }
        clean_rules.push(rule);
    }
    settings.network_rules = clean_rules;

    if !matches!(settings.close_behavior.as_str(), "tray" | "exit" | "ask") {
        settings.close_behavior = if settings.minimize_to_tray {
            "tray".into()
        } else {
            "exit".into()
        };
    }
    settings.minimize_to_tray = settings.close_behavior != "exit";
    if !matches!(settings.blacklist_auto_sync_hours, 0 | 24 | 168) {
        settings.blacklist_auto_sync_hours = if settings.blacklist_auto_sync_hours > 0 {
            24
        } else {
            0
        };
    }

    let prev = state.settings.lock().unwrap().clone();
    // The window's copy of the settings may predate the last service install.
    settings.service_profile_id = prev.service_profile_id.clone();
    settings.service_settings_key = prev.service_settings_key.clone();
    let hotkey_changed = prev.hotkey_enabled != settings.hotkey_enabled
        || prev.hotkey_shortcut != settings.hotkey_shortcut;
    let network_rules_changed = prev.network_rules_enabled != settings.network_rules_enabled
        || prev.network_rules != settings.network_rules;

    save_settings(&settings)?;
    *state.settings.lock().unwrap() = settings.clone();

    if network_rules_changed {
        state.automation.lock().unwrap().last_applied_network = None;
    }
    if !settings.process_watcher_enabled {
        let mut auto = state.automation.lock().unwrap();
        auto.paused_by_process = None;
        auto.pause_saved_profile = None;
        auto.pause_saved_blacklist = None;
        auto.triggered_by_process = None;
    }
    if prev.mini_mode_always_on_top != settings.mini_mode_always_on_top
        && state.mini_mode.load(Ordering::SeqCst)
    {
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.set_always_on_top(settings.mini_mode_always_on_top);
        }
    }

    if hotkey_changed {
        let hk_status =
            hotkey::update_hotkey(settings.hotkey_enabled, settings.hotkey_shortcut.clone());
        if let Some(err) = hk_status.error {
            state.push_log(&app, "warn", "Kısayol", err);
        } else if hk_status.registered {
            state.push_log(
                &app,
                "success",
                "Kısayol",
                format!("Global kısayol etkinleştirildi: {}", hk_status.shortcut),
            );
        } else {
            state.push_log(&app, "info", "Kısayol", "Global kısayol kapatıldı.");
        }
    }

    refresh_tray(&app, &state).await;
    let _ = app.emit("settings-changed", &settings);
    if hotkey_changed {
        let status = build_status(&app, &state).await;
        let _ = app.emit("status-changed", &status);
    }
    state.push_log(&app, "info", "Ayarlar", "Uygulama ayarları kaydedildi.");
    Ok(settings)
}

#[tauri::command]
async fn send_test_notification(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let english = ui_lang::is_english(&state.settings.lock().unwrap().language);
    tokio::task::spawn_blocking(move || {
        if english {
            notifications::send_windows_toast(
                "peepDPI Desktop Notification",
                "Notifications are on. Reconnect, disconnect and update alerts will appear here.",
            )
        } else {
            notifications::send_windows_toast(
                "peepDPI Masaüstü Bildirimi",
                "Bildirimler açık. Yeniden bağlanma, bağlantı kopması ve güncelleme uyarıları burada görünür.",
            )
        }
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(
        &app,
        "success",
        "Bildirim",
        "Test masaüstü bildirimi Windows bildirim merkezine gönderildi.",
    );
    Ok("Test bildirimi gönderildi.".into())
}

fn parse_and_sanitize_settings_backup(
    raw_json: &str,
    existing_bounds: Option<WindowBounds>,
) -> Result<AppSettings, String> {
    let trimmed = raw_json.trim().trim_start_matches('\u{feff}');
    if trimmed.is_empty() {
        return Err("Yedek dosyası boş.".into());
    }

    let mut imported = if let Ok(env) = serde_json::from_str::<SettingsBackupEnvelope>(trimmed) {
        env.settings
    } else if let Ok(direct) = serde_json::from_str::<AppSettings>(trimmed) {
        direct
    } else {
        return Err(
            "Geçersiz peepDPI yedek dosyası formatı. Lütfen geçerli bir JSON yedeği seçin.".into(),
        );
    };

    // Sanitize custom profiles (security validation)
    let mut clean_profiles: Vec<CustomProfile> = Vec::new();
    for mut cp in imported.custom_profiles {
        let name = cp.name.trim().to_string();
        if name.is_empty() {
            continue;
        }
        let validated = validate_custom_args(&cp.args)?;
        cp.name = name;
        cp.args = validated.join(" ");
        if cp.short_label.trim().is_empty() {
            cp.short_label = cp.name.chars().take(16).collect();
        } else {
            cp.short_label = cp.short_label.trim().to_string();
        }
        cp.description = cp.description.trim().to_string();
        if cp.id.trim().is_empty() {
            cp.id = format!("custom_{}", clean_profiles.len() + 1);
        }
        clean_profiles.push(cp);
    }
    imported.custom_profiles = clean_profiles;

    // Sanitize blacklist domains
    let mut clean_domains: Vec<String> = imported
        .blacklist_domains
        .iter()
        .filter_map(|d| sanitize_domain(d))
        .collect();
    clean_domains.sort();
    clean_domains.dedup();
    imported.blacklist_domains = clean_domains;

    // Validate selected profile exists in built-ins or imported custom profiles
    if find_profile_in(&imported.selected_profile_id, &imported.custom_profiles).is_none() {
        imported.selected_profile_id = default_profile_id().into();
    }

    // Validate theme, language & run mode
    if !matches!(imported.theme.as_str(), "dark" | "light" | "system") {
        imported.theme = "dark".into();
    }
    if !matches!(imported.language.as_str(), "system" | "tr" | "en") {
        imported.language = if cfg!(feature = "global") {
            "en".into()
        } else {
            "system".into()
        };
    }
    if !matches!(imported.run_mode.as_str(), "instant" | "service") {
        imported.run_mode = "instant".into();
    }

    // Validate global hotkey shortcut
    if let Ok((_, _, canonical)) = hotkey::parse_shortcut(&imported.hotkey_shortcut) {
        imported.hotkey_shortcut = canonical;
    } else {
        imported.hotkey_shortcut = "Ctrl+Alt+P".into();
    }

    // Sanitize v1.0.8 automation fields
    let mut clean_triggers: Vec<String> = imported
        .trigger_processes
        .iter()
        .filter_map(|p| automation::sanitize_process_name(p))
        .collect();
    clean_triggers.sort();
    clean_triggers.dedup();
    imported.trigger_processes = clean_triggers;

    let mut clean_pauses: Vec<String> = imported
        .pause_processes
        .iter()
        .filter_map(|p| automation::sanitize_process_name(p))
        .collect();
    clean_pauses.sort();
    clean_pauses.dedup();
    imported.pause_processes = clean_pauses;

    if !matches!(imported.pause_action.as_str(), "stop" | "blacklist") {
        imported.pause_action = "stop".into();
    }

    imported.failover_interval_minutes = if imported.failover_interval_minutes == 0 {
        5
    } else {
        imported.failover_interval_minutes.clamp(1, 120)
    };

    let mut clean_failover: Vec<String> = Vec::new();
    for pid in &imported.failover_profile_ids {
        if find_profile_in(pid, &imported.custom_profiles).is_some()
            && !clean_failover.contains(pid)
        {
            clean_failover.push(pid.clone());
        }
    }
    imported.failover_profile_ids = clean_failover;

    let mut clean_rules: Vec<NetworkProfileRule> = Vec::new();
    for (idx, mut rule) in imported.network_rules.into_iter().enumerate() {
        rule.network_name = rule.network_name.trim().to_string();
        if rule.network_name.is_empty() {
            continue;
        }
        if rule.id.trim().is_empty() {
            rule.id = format!("net_rule_{}", idx + 1);
        }
        if !matches!(rule.action.as_str(), "profile" | "stop") {
            rule.action = "profile".into();
        }
        if rule.action == "stop" {
            rule.profile_id = None;
        } else {
            let valid = rule
                .profile_id
                .as_deref()
                .and_then(|pid| find_profile_in(pid, &imported.custom_profiles))
                .is_some();
            if !valid {
                rule.profile_id = Some(default_profile_id().into());
            }
        }
        clean_rules.push(rule);
    }
    imported.network_rules = clean_rules;

    if !imported.blacklist_remote_url.trim().is_empty() {
        if let Ok(valid_url) =
            automation::validate_remote_blacklist_url(&imported.blacklist_remote_url)
        {
            imported.blacklist_remote_url = valid_url;
        } else {
            imported.blacklist_remote_url.clear();
        }
    }

    if !matches!(imported.close_behavior.as_str(), "tray" | "exit" | "ask") {
        imported.close_behavior = if imported.minimize_to_tray {
            "tray".into()
        } else {
            "exit".into()
        };
    }
    imported.minimize_to_tray = imported.close_behavior != "exit";
    if !matches!(imported.blacklist_auto_sync_hours, 0 | 24 | 168) {
        imported.blacklist_auto_sync_hours = 0;
    }

    imported.onboarding_completed = true;
    if imported.window_bounds.is_none() {
        imported.window_bounds = existing_bounds;
    }

    Ok(imported)
}

#[tauri::command]
fn export_settings_json(state: State<'_, AppState>) -> Result<String, String> {
    let settings = state.settings.lock().unwrap().clone();
    let envelope = SettingsBackupEnvelope {
        format: "peepdpi-backup-v1".into(),
        app_version: updater::CURRENT_VERSION.to_string(),
        exported_at: Utc::now().to_rfc3339(),
        settings,
    };
    serde_json::to_string_pretty(&envelope)
        .map_err(|e| format!("Yedek JSON oluşturulamadı: {e}"))
}

#[tauri::command]
async fn import_settings_json(
    app: AppHandle,
    state: State<'_, AppState>,
    json_text: String,
) -> Result<AppSettings, String> {
    let existing_bounds = state.settings.lock().unwrap().window_bounds.clone();
    let mut imported = parse_and_sanitize_settings_backup(&json_text, existing_bounds)?;
    // Describes this computer's service, not the one the backup came from.
    {
        let current = state.settings.lock().unwrap();
        imported.service_profile_id = current.service_profile_id.clone();
        imported.service_settings_key = current.service_settings_key.clone();
    }

    save_settings(&imported)?;
    *state.settings.lock().unwrap() = imported.clone();

    let _ = hotkey::update_hotkey(imported.hotkey_enabled, imported.hotkey_shortcut.clone());
    refresh_tray(&app, &state).await;

    let _ = app.emit("settings-changed", &imported);
    let status = build_status(&app, &state).await;
    let _ = app.emit("status-changed", &status);
    state.push_log(
        &app,
        "success",
        "Ayarlar",
        format!(
            "Ayarlar yedekten geri yüklendi ({} özel profil, {} Blacklist kaydı).",
            imported.custom_profiles.len(),
            imported.blacklist_domains.len()
        ),
    );
    Ok(imported)
}

#[tauri::command]
async fn reset_settings_to_default(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AppSettings, String> {
    let existing_bounds = state.settings.lock().unwrap().window_bounds.clone();
    let mut defaults = AppSettings::default();
    defaults.onboarding_completed = true;
    defaults.window_bounds = existing_bounds;
    {
        let current = state.settings.lock().unwrap();
        defaults.service_profile_id = current.service_profile_id.clone();
        defaults.service_settings_key = current.service_settings_key.clone();
    }

    save_settings(&defaults)?;
    *state.settings.lock().unwrap() = defaults.clone();

    let _ = hotkey::update_hotkey(defaults.hotkey_enabled, defaults.hotkey_shortcut.clone());
    refresh_tray(&app, &state).await;

    let _ = app.emit("settings-changed", &defaults);
    let status = build_status(&app, &state).await;
    let _ = app.emit("status-changed", &status);
    state.push_log(
        &app,
        "warn",
        "Ayarlar",
        "Tüm uygulama ayarları fabrika varsayılanlarına sıfırlandı.",
    );
    Ok(defaults)
}

#[tauri::command]
async fn save_custom_profile(
    app: AppHandle,
    state: State<'_, AppState>,
    mut profile: CustomProfile,
) -> Result<AppSettings, String> {
    let name = profile.name.trim().to_string();
    if name.is_empty() {
        return Err("Profil adı boş olamaz.".into());
    }
    let validated_args = validate_custom_args(&profile.args)?;
    profile.name = name;
    profile.args = validated_args.join(" ");
    if profile.short_label.trim().is_empty() {
        profile.short_label = profile.name.chars().take(16).collect();
    } else {
        profile.short_label = profile.short_label.trim().to_string();
    }
    profile.description = profile.description.trim().to_string();
    if profile.id.trim().is_empty() {
        profile.id = format!("custom_{}", Utc::now().timestamp_millis());
    }

    let updated = {
        let mut settings = state.settings.lock().unwrap();
        if let Some(existing) = settings
            .custom_profiles
            .iter_mut()
            .find(|p| p.id == profile.id)
        {
            *existing = profile.clone();
        } else {
            settings.custom_profiles.push(profile.clone());
        }
        settings.selected_profile_id = profile.id.clone();
        save_settings(&settings)?;
        settings.clone()
    };

    refresh_tray(&app, &state).await;
    let _ = app.emit("settings-changed", &updated);
    state.push_log(
        &app,
        "success",
        "Profil",
        format!("Özel profil kaydedildi: {}", profile.name),
    );
    Ok(updated)
}

#[tauri::command]
async fn delete_custom_profile(
    app: AppHandle,
    state: State<'_, AppState>,
    profile_id: String,
) -> Result<AppSettings, String> {
    let updated = {
        let mut settings = state.settings.lock().unwrap();
        let before = settings.custom_profiles.len();
        settings.custom_profiles.retain(|p| p.id != profile_id);
        if settings.custom_profiles.len() == before {
            return Err("Silinecek özel profil bulunamadı.".into());
        }
        if settings.selected_profile_id == profile_id {
            settings.selected_profile_id = default_profile_id().into();
        }
        save_settings(&settings)?;
        settings.clone()
    };

    refresh_tray(&app, &state).await;
    let _ = app.emit("settings-changed", &updated);
    state.push_log(&app, "info", "Profil", "Özel profil silindi.");
    Ok(updated)
}

#[tauri::command]
fn preview_command(state: State<'_, AppState>, profile_id: String) -> Result<String, String> {
    let settings = state.settings.lock().unwrap().clone();
    let profile = find_profile_in(&profile_id, &settings.custom_profiles)
        .ok_or("Profil bulunamadı.")?;
    let has_valid_domains = settings
        .blacklist_domains
        .iter()
        .any(|d| sanitize_domain(d).is_some());
    let bl_path = if settings.blacklist_enabled && has_valid_domains {
        Some(blacklist_file_path(settings.run_mode == "service"))
    } else {
        None
    };

    let args = engine::profile_args(
        &profile,
        &settings.dns_preset_id,
        &settings.custom_dns,
        settings.force_dns_redir,
        bl_path.as_deref(),
    );
    Ok(engine::command_preview(profile.engine, &args))
}

#[tauri::command]
async fn get_status(app: AppHandle, state: State<'_, AppState>) -> Result<AppStatus, String> {
    Ok(build_status(&app, &state).await)
}

#[tauri::command]
async fn start_instant(
    app: AppHandle,
    state: State<'_, AppState>,
    profile_id: Option<String>,
) -> Result<AppStatus, String> {
    let pid = profile_id
        .unwrap_or_else(|| state.settings.lock().unwrap().selected_profile_id.clone());
    start_instant_internal(&app, &state, &pid, false).await
}

#[tauri::command]
async fn stop_instant(app: AppHandle, state: State<'_, AppState>) -> Result<AppStatus, String> {
    let _ = stop_instant_internal(&app, &state, true).await?;
    let status = build_status(&app, &state).await;
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

#[tauri::command]
async fn install_service(
    app: AppHandle,
    state: State<'_, AppState>,
    profile_id: Option<String>,
) -> Result<AppStatus, String> {
    install_service_internal(&app, &state, profile_id).await
}

async fn install_service_internal(
    app: &AppHandle,
    state: &AppState,
    profile_id: Option<String>,
) -> Result<AppStatus, String> {
    if !state.is_admin {
        let msg = "Windows servisi kurmak için Yönetici yetkisi gereklidir.";
        state.push_log(app, "error", "Servis", msg);
        return Err(msg.into());
    }

    let settings = state.settings.lock().unwrap().clone();
    let pid = profile_id.unwrap_or_else(|| settings.selected_profile_id.clone());
    let profile = find_profile_in(&pid, &settings.custom_profiles)
        .ok_or("Seçilen profil bulunamadı.")?;
    let bl_path = sync_blacklist_file(
        settings.blacklist_enabled,
        &settings.blacklist_domains,
        true,
    )?;
    let launch = engine::build_launch(
        app,
        state.arch,
        &profile,
        &settings.dns_preset_id,
        &settings.custom_dns,
        settings.force_dns_redir,
        bl_path.as_deref(),
    )
    .inspect_err(|msg| state.push_log(app, "error", "Servis", msg))?;

    // Stop instant mode before installing Windows service
    let _ = stop_instant_internal(app, state, true).await;
    engine::prepare_driver(&state.last_engine, launch.kind).await;

    let arch = state.arch;
    let profile_name = profile.short_label.clone();
    let notes = tokio::task::spawn_blocking(move || {
        let _ = system::stop_existing_service();
        let plan = service_plan(launch, arch, profile_name)?;
        system::install_and_start_service(&plan)
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))?
    .inspect_err(|msg| state.push_log(app, "error", "Servis", msg))?;

    for note in notes {
        state.push_log(app, "success", "Servis", note);
    }
    remember_service(state, Some((profile.id.clone(), engine::settings_key(&profile, &settings))));

    let status = build_status(app, state).await;
    rebuild_tray_menu(app, status.service.running, Some(TRAY_SERVICE_LABEL));
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

/// Starting Instant Mode stops the service, so connecting at launch (the setting, or the
/// Windows startup entry's --autoconnect) leaves a running service, or a service-mode user, alone.
fn should_autoconnect_at_launch(wants: bool, service_running: bool, service_mode: bool) -> bool {
    wants && !service_running && !service_mode
}

/// Saves which profile the Windows service runs, and the key of the settings it was installed
/// with. A failed save only loses the label and the "settings changed" notice.
fn remember_service(state: &AppState, installed: Option<(String, String)>) {
    let (profile_id, settings_key) = installed.unzip();
    let mut settings = state.settings.lock().unwrap();
    if settings.service_profile_id != profile_id || settings.service_settings_key != settings_key {
        settings.service_profile_id = profile_id;
        settings.service_settings_key = settings_key;
        let _ = save_settings(&settings);
    }
}

/// Restarts the running connection, with the profile it already uses, so that changed DNS,
/// site list or custom profile settings take effect.
#[tauri::command]
async fn apply_settings_to_connection(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AppStatus, String> {
    if state.testing.load(Ordering::SeqCst) {
        return Err("Başka bir profil testi veya onarım işlemi şu an devam ediyor.".into());
    }
    let status = build_status(&app, &state).await;
    if status.instant_running {
        if let Some(id) = status.active_profile_id.as_deref() {
            return start_instant_internal(&app, &state, id, false).await;
        }
    } else if status.service.running && status.service.profile_id.is_some() {
        return install_service_internal(&app, &state, status.service.profile_id).await;
    }
    Ok(status)
}

/// Copies the engine of a launch to where the Windows service runs it from, and describes
/// the service. A zapret profile gets a second service for its DNS companion.
fn service_plan(
    launch: engine::EngineLaunch,
    arch: &str,
    profile_name: String,
) -> Result<system::ServicePlan, String> {
    let Some(folder) = launch.kind.resource_folder() else {
        let dir = system::stage_service_binaries(&launch.work_dir, arch);
        return Ok(system::ServicePlan {
            engine: launch.kind,
            exe_path: dir.join(launch.kind.exe_name()),
            args: launch.args,
            dns: None,
            profile_name,
        });
    };
    let dns_dir = launch.dns_companion.as_ref().map(|c| c.work_dir.as_path());
    let root = system::stage_zapret_service(&launch.work_dir, folder, dns_dir)?;
    let bin = root.join("x86_64");
    Ok(system::ServicePlan {
        engine: launch.kind,
        exe_path: bin.join(launch.kind.exe_name()),
        args: engine::absolute_file_args(&launch.args, &root),
        dns: launch
            .dns_companion
            .map(|c| (bin.join(engine::EngineKind::Goodbyedpi.exe_name()), c.args)),
        profile_name,
    })
}

#[tauri::command]
async fn start_service(app: AppHandle, state: State<'_, AppState>) -> Result<AppStatus, String> {
    start_service_internal(&app, &state).await
}

async fn start_service_internal(app: &AppHandle, state: &AppState) -> Result<AppStatus, String> {
    if !state.is_admin {
        return Err("Servisi başlatmak için Yönetici yetkisi gereklidir.".into());
    }
    let _ = stop_instant_internal(app, state, true).await;
    let service_engine = tokio::task::spawn_blocking(system::query_service_status)
        .await
        .unwrap_or_default()
        .engine;
    engine::prepare_driver(&state.last_engine, service_engine).await;
    let msg = tokio::task::spawn_blocking(system::start_existing_service)
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(app, "success", "Servis", msg);
    let status = build_status(app, state).await;
    refresh_tray(app, state).await;
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

#[tauri::command]
async fn stop_service(app: AppHandle, state: State<'_, AppState>) -> Result<AppStatus, String> {
    stop_service_internal(&app, &state).await
}

async fn stop_service_internal(app: &AppHandle, state: &AppState) -> Result<AppStatus, String> {
    if !state.is_admin {
        return Err("Servisi durdurmak için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(system::stop_existing_service)
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(app, "info", "Servis", msg);
    let status = build_status(app, state).await;
    refresh_tray(app, state).await;
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

/// What the tray menu's connect item and the global hotkey do: disconnect what is connected,
/// or else connect in the selected run mode.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ToggleAction {
    StopInstant,
    StopService,
    StartInstant,
    StartService,
    ServiceMissing,
}

fn toggle_action(
    instant_running: bool,
    service_running: bool,
    service_installed: bool,
    service_mode: bool,
) -> ToggleAction {
    if instant_running {
        ToggleAction::StopInstant
    } else if service_running {
        ToggleAction::StopService
    } else if !service_mode {
        ToggleAction::StartInstant
    } else if service_installed {
        ToggleAction::StartService
    } else {
        ToggleAction::ServiceMissing
    }
}

/// Connects or disconnects for the tray and the hotkey. Returns what it did, or tried to do.
async fn toggle_connection(app: &AppHandle, state: &AppState) -> (ToggleAction, Result<(), String>) {
    let (service_mode, profile_id) = {
        let s = state.settings.lock().unwrap();
        (s.run_mode == "service", s.selected_profile_id.clone())
    };
    let instant_running = state.process.lock().await.child.is_some();
    let service = tokio::task::spawn_blocking(system::query_service_status)
        .await
        .unwrap_or_default();
    let action = toggle_action(instant_running, service.running, service.installed, service_mode);
    let result = match action {
        ToggleAction::StopInstant => {
            let stopped = stop_instant_internal(app, state, true).await.map(|_| ());
            let status = build_status(app, state).await;
            refresh_tray(app, state).await;
            let _ = app.emit("status-changed", &status);
            stopped
        }
        ToggleAction::StopService => stop_service_internal(app, state).await.map(|_| ()),
        ToggleAction::StartInstant => start_instant_internal(app, state, &profile_id, false).await.map(|_| ()),
        ToggleAction::StartService => start_service_internal(app, state).await.map(|_| ()),
        ToggleAction::ServiceMissing => Err(SERVICE_MISSING_TEXT.into()),
    };
    if let Err(e) = &result {
        // Starting Instant Mode logs its own errors.
        if action != ToggleAction::StartInstant {
            state.push_log(app, "error", "Servis", e.clone());
        }
    }
    (action, result)
}

const SERVICE_MISSING_TEXT: &str =
    "Windows servisi kurulu değil. Kurmak için peepDPI'ı açıp Kontrol Paneli'ndeki düğmeyi kullanın.";

/// Tells the user that a tray or hotkey action failed; the window may be hidden.
fn notify_toggle_failure(state: &AppState, action: ToggleAction, error: String) {
    let (title, english) = match action {
        ToggleAction::StopInstant | ToggleAction::StopService => (
            ui_lang::text("peepDPI Durdurulamadı", "peepDPI Could Not Be Stopped"),
            "The connection could not be stopped. Open peepDPI and check Diagnostics → Live Logs.",
        ),
        ToggleAction::StartInstant => (
            ui_lang::text("peepDPI Bağlanamadı", "peepDPI Could Not Connect"),
            "The selected profile could not be started. Open peepDPI and check Diagnostics → Live Logs.",
        ),
        ToggleAction::StartService => (
            ui_lang::text("peepDPI Bağlanamadı", "peepDPI Could Not Connect"),
            "The Windows service could not be started. Open peepDPI and check Diagnostics → Live Logs.",
        ),
        ToggleAction::ServiceMissing => (
            ui_lang::text("peepDPI Bağlanamadı", "peepDPI Could Not Connect"),
            "The Windows service is not installed. Open peepDPI and install it from the Dashboard.",
        ),
    };
    notify_if_allowed(state, "disconnect", title, ui_lang::text(error, english));
}

#[tauri::command]
async fn remove_service(app: AppHandle, state: State<'_, AppState>) -> Result<AppStatus, String> {
    if !state.is_admin {
        return Err("Servisleri kaldırmak için Yönetici yetkisi gereklidir.".into());
    }
    let _ = stop_instant_internal(&app, &state, true).await;
    let notes = tokio::task::spawn_blocking(system::remove_all_services)
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    for note in notes {
        state.push_log(&app, "info", "Servis", note);
    }
    remember_service(&state, None);
    let status = build_status(&app, &state).await;
    rebuild_tray_menu(&app, false, None);
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

#[tauri::command]
async fn set_autostart_enabled(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<AppStatus, String> {
    if !state.is_admin {
        return Err("Başlangıç görevi ayarlamak için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(move || system::set_autostart_enabled(enabled))
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "success", "Başlangıç", msg);
    let status = build_status(&app, &state).await;
    let _ = app.emit("status-changed", &status);
    Ok(status)
}

#[tauri::command]
fn get_logs(state: State<'_, AppState>) -> Vec<LogEntry> {
    state.snapshot_logs()
}

#[tauri::command]
fn clear_logs(state: State<'_, AppState>) {
    state.clear_logs();
}

#[tauri::command]
fn relaunch_as_admin(app: AppHandle) -> Result<(), String> {
    single_instance::release();
    if let Err(e) = system::relaunch_as_admin() {
        if single_instance::acquire_or_notify_existing(false) {
            single_instance::start_wake_listener(app);
        }
        return Err(e);
    }
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_visible(false);
    }
    let _ = app.remove_tray_by_id(TRAY_ID);
    app.exit(0);
    Ok(())
}

#[tauri::command]
async fn quit_app(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let _ = stop_instant_internal(&app, &state, true).await;
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_visible(false);
    }
    let _ = app.remove_tray_by_id(TRAY_ID);
    app.exit(0);
    Ok(())
}

#[tauri::command]
async fn test_connection(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
) -> Result<ConnectionProbeResult, String> {
    state.push_log(
        &app,
        "info",
        "Bağlantı Testi",
        format!("Hedef test ediliyor: {url}"),
    );
    let res = system::probe_url(&url, 5500).await;
    state.push_log(
        &app,
        if res.ok { "success" } else { "warn" },
        "Bağlantı Testi",
        format!("{} -> {}", res.url, res.detail),
    );
    Ok(res)
}

#[tauri::command]
async fn probe_health_silent(url: String) -> Result<ConnectionProbeResult, String> {
    Ok(system::probe_url(&url, 4500).await)
}

#[tauri::command]
async fn run_auto_profile_test(
    app: AppHandle,
    state: State<'_, AppState>,
    target_urls: Vec<String>,
    include_custom_profiles: Option<bool>,
) -> Result<Vec<ProfileTestResult>, String> {
    if !state.is_admin {
        return Err("Otomatik profil testi için Yönetici yetkisi gereklidir.".into());
    }
    if state.testing.swap(true, Ordering::SeqCst) {
        return Err("Zaten devam eden bir profil testi var.".into());
    }
    state.cancel_test.store(false, Ordering::SeqCst);
    rebuild_tray_menu(&app, false, None);

    let mut clean_targets: Vec<String> = Vec::new();
    for raw in target_urls {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let normalized = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
            trimmed.to_string()
        } else {
            format!("https://{trimmed}")
        };
        if !clean_targets
            .iter()
            .any(|u| u.eq_ignore_ascii_case(&normalized))
        {
            clean_targets.push(normalized);
        }
        if clean_targets.len() >= 8 {
            break;
        }
    }
    if clean_targets.is_empty() {
        clean_targets.push("https://discord.com".into());
    }

    let settings = state.settings.lock().unwrap().clone();
    let use_custom = include_custom_profiles.unwrap_or(true);
    let all_profiles = if use_custom {
        get_all_profiles(&settings.custom_profiles)
    } else {
        get_builtin_profiles()
    };

    if system::resolve_binary_dir(&app, state.arch).is_none() {
        state.testing.store(false, Ordering::SeqCst);
        rebuild_tray_menu(&app, false, None);
        return Err("goodbyedpi.exe ve WinDivert dosyaları bulunamadı.".into());
    }

    let previous = PreviousConnection::capture(&state).await;
    let _ = stop_instant_internal(&app, &state, true).await;
    if previous.service_running {
        state.push_log(
            &app,
            "warn",
            "Otomatik Test",
            format!(
                "Test doğruluğu için aktif {} servisi geçici olarak durduruluyor...",
                previous.service_engine.label()
            ),
        );
        let _ = tokio::task::spawn_blocking(system::stop_existing_service).await;
        tokio::time::sleep(Duration::from_millis(450)).await;
    }

    let total_targets = clean_targets.len();
    state.push_log(
        &app,
        "info",
        "Otomatik Test",
        format!(
            "{} profil, {} hedef ({}) üzerinden test ediliyor...",
            all_profiles.len(),
            total_targets,
            clean_targets.join(", ")
        ),
    );

    let mut results: Vec<ProfileTestResult> = all_profiles
        .iter()
        .map(|p| ProfileTestResult {
            profile_id: p.id.clone(),
            profile_name: p.name.clone(),
            is_custom: p.is_custom,
            status: "pending".into(),
            latency_ms: None,
            http_status: None,
            passed_targets: 0,
            total_targets,
            target_results: Vec::new(),
            detail: "Sırada bekliyor".into(),
        })
        .collect();

    let _ = app.emit("auto-test-progress", &results);

    for (idx, profile) in all_profiles.iter().enumerate() {
        if state.cancel_test.load(Ordering::SeqCst) {
            for r in results.iter_mut().skip(idx) {
                r.status = "cancelled".into();
                r.detail = "Kullanıcı tarafından iptal edildi".into();
            }
            let _ = app.emit("auto-test-progress", &results);
            break;
        }

        results[idx].status = "testing".into();
        results[idx].detail = format!(
            "Profil başlatılıyor ve {} hedef paralel test ediliyor...",
            total_targets
        );
        let _ = app.emit("auto-test-progress", &results);

        let spawn_res = match engine::build_launch(
            &app,
            state.arch,
            profile,
            &settings.dns_preset_id,
            &settings.custom_dns,
            settings.force_dns_redir,
            None,
        ) {
            Ok(launch) => {
                engine::prepare_driver(&state.last_engine, launch.kind).await;
                let mut cmd = system::hidden_tokio_command(&launch.exe_path.to_string_lossy());
                cmd.current_dir(&launch.work_dir)
                    .args(&launch.args)
                    .stdout(Stdio::null())
                    .stderr(Stdio::null());
                match process_guard::spawn_bound(&mut cmd) {
                    Ok(child) => {
                        // Same order as Instant Mode: the engine loads its driver first.
                        let companion = if launch.dns_companion.is_some() {
                            tokio::time::sleep(Duration::from_millis(450)).await;
                            engine::start_dns_companion(&launch).await.ok().flatten()
                        } else {
                            None
                        };
                        Ok((child, companion))
                    }
                    Err(e) => Err(e.to_string()),
                }
            }
            Err(msg) => Err(msg),
        };

        match spawn_res {
            Ok((mut child, companion)) => {
                tokio::time::sleep(Duration::from_millis(1150)).await;

                if let Ok(Some(exited)) = child.try_wait() {
                    results[idx].status = "failed".into();
                    results[idx].detail = format!(
                        "Motor hemen kapandı (kod: {:?})",
                        exited.code().unwrap_or(-1)
                    );
                } else {
                    let mut join_set = tokio::task::JoinSet::new();
                    for (t_idx, url) in clean_targets.iter().cloned().enumerate() {
                        join_set.spawn(async move {
                            let probe = system::probe_url(&url, 5000).await;
                            (t_idx, probe)
                        });
                    }

                    let mut indexed: Vec<(usize, ConnectionProbeResult)> =
                        Vec::with_capacity(total_targets);
                    while let Some(res) = join_set.join_next().await {
                        if let Ok(pair) = res {
                            indexed.push(pair);
                        }
                    }
                    indexed.sort_by_key(|(i, _)| *i);
                    let target_results: Vec<ConnectionProbeResult> =
                        indexed.into_iter().map(|(_, p)| p).collect();

                    let passed_list: Vec<&ConnectionProbeResult> =
                        target_results.iter().filter(|p| p.ok).collect();
                    let passed_count = passed_list.len();

                    let avg_latency = if passed_count > 0 {
                        let sum: u64 = passed_list.iter().filter_map(|p| p.latency_ms).sum();
                        Some(sum / passed_count as u64)
                    } else {
                        None
                    };
                    let first_http = passed_list.iter().find_map(|p| p.http_status);

                    let detail = if total_targets == 1 {
                        target_results
                            .first()
                            .map(|p| p.detail.clone())
                            .unwrap_or_else(|| "Sonuç alınamadı".into())
                    } else if passed_count == total_targets {
                        format!(
                            "{passed_count}/{total_targets} hedefe erişildi · ort. {} ms",
                            avg_latency.unwrap_or(0)
                        )
                    } else if passed_count > 0 {
                        format!(
                            "{passed_count}/{total_targets} hedefe erişildi (kısmi) · ort. {} ms",
                            avg_latency.unwrap_or(0)
                        )
                    } else {
                        format!("0/{total_targets} hedefe ulaşılamadı (DPI engeli veya zaman aşımı)")
                    };

                    results[idx].status = if passed_count > 0 { "success" } else { "failed" }.into();
                    results[idx].latency_ms = avg_latency;
                    results[idx].http_status = first_http;
                    results[idx].passed_targets = passed_count;
                    results[idx].total_targets = total_targets;
                    results[idx].target_results = target_results;
                    results[idx].detail = detail.clone();

                    state.push_log(
                        &app,
                        if passed_count > 0 { "success" } else { "warn" },
                        "Otomatik Test",
                        format!("[{}] {}", profile.short_label, detail),
                    );
                }

                engine::stop_child(companion).await;
                let _ = child.kill().await;
                let _ = child.wait().await;
                tokio::time::sleep(Duration::from_millis(400)).await;
            }
            Err(e) => {
                results[idx].status = "failed".into();
                results[idx].detail = format!("Başlatılamadı: {e}");
            }
        }

        let _ = app.emit("auto-test-progress", &results);
    }

    // Restore while `testing` is still set, so background checks do not step in halfway.
    previous.restore_or_warn(&app, &state).await;
    state.testing.store(false, Ordering::SeqCst);
    let status = build_status(&app, &state).await;
    rebuild_tray_menu(
        &app,
        status.instant_running || status.service.running,
        service_tray_label(&status),
    );
    let _ = app.emit("status-changed", &status);
    state.push_log(
        &app,
        "info",
        "Otomatik Test",
        "Otomatik profil testi tamamlandı.",
    );
    Ok(results)
}

#[tauri::command]
fn cancel_auto_profile_test(app: AppHandle, state: State<'_, AppState>) {
    state.cancel_test.store(true, Ordering::SeqCst);
    state.push_log(
        &app,
        "warn",
        "Otomatik Test",
        "Test iptal ediliyor, mevcut adımın bitmesi bekleniyor...",
    );
}

#[tauri::command]
async fn get_network_adapters() -> Result<Vec<NetworkAdapterInfo>, String> {
    tokio::task::spawn_blocking(system::list_network_adapters)
        .await
        .map_err(|e| format!("Görev hatası: {e}"))?
}

#[tauri::command]
async fn apply_adapter_dns(
    app: AppHandle,
    state: State<'_, AppState>,
    adapter_name: String,
    primary: String,
    secondary: Option<String>,
) -> Result<String, String> {
    if !state.is_admin {
        return Err("Adaptör DNS ayarı değiştirmek için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(move || {
        system::set_adapter_dns(&adapter_name, &primary, secondary.as_deref())
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "success", "Adaptör DNS", &msg);
    Ok(msg)
}

#[tauri::command]
async fn reset_adapter_dns(
    app: AppHandle,
    state: State<'_, AppState>,
    adapter_name: String,
) -> Result<String, String> {
    if !state.is_admin {
        return Err("Adaptör DNS ayarı sıfırlamak için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(move || system::reset_adapter_dns_dhcp(&adapter_name))
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "info", "Adaptör DNS", &msg);
    Ok(msg)
}

#[tauri::command]
async fn flush_dns(app: AppHandle, state: State<'_, AppState>) -> Result<String, String> {
    let msg = tokio::task::spawn_blocking(system::flush_dns_cache)
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "info", "DNS", &msg);
    Ok(msg)
}

#[tauri::command]
async fn get_doh_status() -> Result<DohStatus, String> {
    tokio::task::spawn_blocking(system::get_doh_status)
        .await
        .map_err(|e| format!("DoH durumu okunamadı: {e}"))
}

#[tauri::command]
async fn apply_adapter_dns_doh(
    app: AppHandle,
    state: State<'_, AppState>,
    adapter_name: String,
    provider_id: String,
    allow_fallback: Option<bool>,
) -> Result<String, String> {
    if !state.is_admin {
        return Err("Şifreli DNS (DoH) etkinleştirmek için Yönetici yetkisi gereklidir.".into());
    }
    let fb = allow_fallback.unwrap_or(true);
    let msg = tokio::task::spawn_blocking(move || {
        system::apply_adapter_dns_doh(&adapter_name, &provider_id, fb)
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "success", "Şifreli DNS (DoH)", &msg);
    Ok(msg)
}

#[tauri::command]
async fn disable_adapter_doh(
    app: AppHandle,
    state: State<'_, AppState>,
    provider_id: Option<String>,
) -> Result<String, String> {
    if !state.is_admin {
        return Err("Şifreli DNS (DoH) kapatmak için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(move || {
        system::disable_doh_servers(provider_id.as_deref())
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "info", "Şifreli DNS (DoH)", &msg);
    Ok(msg)
}

#[tauri::command]
async fn get_defender_exclusion_status(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<DefenderExclusionStatus, String> {
    let bin_dir = system::resolve_binary_dir(&app, state.arch);
    let is_admin = state.is_admin;
    tokio::task::spawn_blocking(move || {
        system::get_defender_exclusion_status(bin_dir.as_deref(), is_admin)
    })
    .await
    .map_err(|e| format!("Defender durumu okunamadı: {e}"))
}

#[tauri::command]
async fn set_defender_exclusion(
    app: AppHandle,
    state: State<'_, AppState>,
    add: bool,
) -> Result<DefenderExclusionStatus, String> {
    if !state.is_admin {
        return Err("Windows Defender dışlama ayarı için Yönetici yetkisi gereklidir.".into());
    }
    let bin_dir = system::resolve_binary_dir(&app, state.arch)
        .ok_or_else(|| "peepDPI çekirdek klasörü (goodbyedpi.exe) bulunamadı.".to_string())?;
    let bin_clone = bin_dir.clone();
    let msg = tokio::task::spawn_blocking(move || system::set_defender_exclusion(&bin_clone, add))
        .await
        .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "success", "Defender", &msg);

    let bin_check = bin_dir;
    let is_admin = state.is_admin;
    tokio::task::spawn_blocking(move || {
        system::get_defender_exclusion_status(Some(&bin_check), is_admin)
    })
    .await
    .map_err(|e| format!("Defender durumu yeniden okunamadı: {e}"))
}

#[tauri::command]
async fn emergency_network_recovery(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<EmergencyRecoveryReport, String> {
    if !state.is_admin {
        return Err("Acil Ağ Kurtarma için Yönetici yetkisi gereklidir.".into());
    }

    state.push_log(
        &app,
        "warn",
        "Acil Kurtarma",
        "Tek tıkla Acil Ağ Kurtarma başlatıldı...",
    );
    let mut steps: Vec<RecoveryStepResult> = Vec::new();

    // 1. Stop Instant Mode
    match stop_instant_internal(&app, &state, true).await {
        Ok(was_running) => steps.push(RecoveryStepResult {
            id: "instant".into(),
            title: "Anlık DPI Süreci".into(),
            ok: true,
            detail: if was_running {
                "Çalışan DPI motoru süreci durduruldu.".into()
            } else {
                "Çalışan anlık süreç yoktu.".into()
            },
        }),
        Err(e) => steps.push(RecoveryStepResult {
            id: "instant".into(),
            title: "Anlık DPI Süreci".into(),
            ok: false,
            detail: e,
        }),
    }

    // 2. Remove Services & WinDivert drivers
    match tokio::task::spawn_blocking(system::remove_all_services).await {
        Ok(Ok(notes)) => {
            remember_service(&state, None);
            steps.push(RecoveryStepResult {
                id: "services".into(),
                title: "Servis & WinDivert Sürücüleri".into(),
                ok: true,
                detail: if notes.is_empty() {
                    "Servis ve WinDivert kayıtları temiz.".into()
                } else {
                    notes.join(" ")
                },
            })
        }
        Ok(Err(e)) => steps.push(RecoveryStepResult {
            id: "services".into(),
            title: "Servis & WinDivert Sürücüleri".into(),
            ok: false,
            detail: e,
        }),
        Err(e) => steps.push(RecoveryStepResult {
            id: "services".into(),
            title: "Servis & WinDivert Sürücüleri".into(),
            ok: false,
            detail: format!("Görev hatası: {e}"),
        }),
    }

    // 3. Disable DoH auto-upgrade (Windows 11)
    match tokio::task::spawn_blocking(|| system::disable_doh_servers(None)).await {
        Ok(Ok(msg)) => steps.push(RecoveryStepResult {
            id: "doh".into(),
            title: "Şifreli DNS (DoH) Kayıtları".into(),
            ok: true,
            detail: msg,
        }),
        Ok(Err(e)) => steps.push(RecoveryStepResult {
            id: "doh".into(),
            title: "Şifreli DNS (DoH) Kayıtları".into(),
            ok: false,
            detail: e,
        }),
        Err(e) => steps.push(RecoveryStepResult {
            id: "doh".into(),
            title: "Şifreli DNS (DoH) Kayıtları".into(),
            ok: false,
            detail: format!("Görev hatası: {e}"),
        }),
    }

    // 4. Reset all active network adapters to DHCP DNS
    match tokio::task::spawn_blocking(system::reset_all_active_adapters_dhcp).await {
        Ok(Ok(notes)) => steps.push(RecoveryStepResult {
            id: "adapters".into(),
            title: "Adaptör DNS Ayarları (DHCP)".into(),
            ok: true,
            detail: notes.join(" "),
        }),
        Ok(Err(e)) => steps.push(RecoveryStepResult {
            id: "adapters".into(),
            title: "Adaptör DNS Ayarları (DHCP)".into(),
            ok: false,
            detail: e,
        }),
        Err(e) => steps.push(RecoveryStepResult {
            id: "adapters".into(),
            title: "Adaptör DNS Ayarları (DHCP)".into(),
            ok: false,
            detail: format!("Görev hatası: {e}"),
        }),
    }

    // 5. Flush Windows DNS Cache
    match tokio::task::spawn_blocking(system::flush_dns_cache).await {
        Ok(Ok(msg)) => steps.push(RecoveryStepResult {
            id: "flush".into(),
            title: "Windows DNS Önbelleği".into(),
            ok: true,
            detail: msg,
        }),
        Ok(Err(e)) => steps.push(RecoveryStepResult {
            id: "flush".into(),
            title: "Windows DNS Önbelleği".into(),
            ok: false,
            detail: e,
        }),
        Err(e) => steps.push(RecoveryStepResult {
            id: "flush".into(),
            title: "Windows DNS Önbelleği".into(),
            ok: false,
            detail: format!("Görev hatası: {e}"),
        }),
    }

    let all_ok = steps.iter().all(|s| s.ok);
    let status = build_status(&app, &state).await;
    rebuild_tray_menu(&app, false, None);
    let _ = app.emit("status-changed", &status);

    state.push_log(
        &app,
        if all_ok { "success" } else { "warn" },
        "Acil Kurtarma",
        if all_ok {
            "Acil Ağ Kurtarma tamamlandı: tüm servisler, WinDivert, adaptör DNS ve önbellek sıfırlandı."
        } else {
            "Acil Ağ Kurtarma kısmen tamamlandı; ayrıntılar için kurtarma adımlarını inceleyin."
        },
    );

    Ok(EmergencyRecoveryReport { all_ok, steps })
}

#[tauri::command]
async fn get_diagnostics(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<DiagnosticsReport, String> {
    let app_clone = app.clone();
    let admin = state.is_admin;
    let arch = state.arch;
    tokio::task::spawn_blocking(move || system::run_diagnostics(&app_clone, admin, arch))
        .await
        .map_err(|e| format!("Tanı çalıştırılamadı: {e}"))
}

#[tauri::command]
async fn run_dns_benchmark(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Vec<DnsBenchmarkEntry>, String> {
    state.push_log(
        &app,
        "info",
        "DNS Testi",
        "DNS sunucu gecikme kıyaslaması başlatıldı (Cloudflare, Yandex, Google, AdGuard, Quad9)...",
    );
    let results = system::run_dns_benchmark().await;
    if let Some(best) = results.iter().find(|r| r.reachable) {
        state.push_log(
            &app,
            "success",
            "DNS Testi",
            format!(
                "En hızlı DNS: {} ({}:{}) — {} ms.",
                best.name,
                best.ip,
                best.port,
                best.latency_ms.unwrap_or(0)
            ),
        );
    } else {
        state.push_log(
            &app,
            "warn",
            "DNS Testi",
            "Hiçbir DNS sunucusu UDP üzerinden yanıt vermedi.",
        );
    }
    Ok(results)
}

#[tauri::command]
async fn detect_isp(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<IspDetectionResult, String> {
    state.push_log(
        &app,
        "info",
        "İSS Algılama",
        "Kullanıcı isteğiyle İSS ve profil önerisi sorgulanıyor...",
    );
    let res = system::detect_isp_and_recommend().await?;
    state.push_log(
        &app,
        "success",
        "İSS Algılama",
        format!(
            "Algılanan İSS: {} ({}) → Önerilen profil: {}",
            res.isp, res.asn, res.recommended_profile_name
        ),
    );
    Ok(res)
}

#[tauri::command]
async fn fetch_github_releases() -> Result<Vec<GithubRelease>, String> {
    updater::fetch_releases().await
}

#[tauri::command]
async fn check_for_updates(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<UpdateCheckResult, String> {
    let result = updater::check_for_updates().await?;
    if result.update_available {
        state.push_log(
            &app,
            "success",
            "Güncelleme",
            format!(
                "Yeni sürüm bulundu: {} (mevcut: {})",
                result.latest_version, result.current_version
            ),
        );
        let lock = LAST_NOTIFIED_UPDATE.get_or_init(|| std::sync::Mutex::new(None));
        let mut last = lock.lock().unwrap();
        if last.as_deref() != Some(result.latest_version.as_str()) {
            *last = Some(result.latest_version.clone());
            drop(last);
            notify_if_allowed(
                &state,
                "update",
                ui_lang::text(
                    format!("peepDPI {} Yayınlandı", result.latest_version),
                    format!("peepDPI {} Is Available", result.latest_version),
                ),
                ui_lang::text(
                    "Güncellemek için peepDPI'ı açın ve Güncelleme Notları ekranında \"Güncelle ve Yeniden Başlat\" düğmesine tıklayın.",
                    "To update, open peepDPI and click \"Update & Restart\" on the Release Notes screen.",
                ),
            );
        }
    } else {
        state.push_log(
            &app,
            "info",
            "Güncelleme",
            format!("peepDPI güncel ({}).", result.current_version),
        );
    }
    Ok(result)
}

#[tauri::command]
async fn download_and_install_update(
    app: AppHandle,
    state: State<'_, AppState>,
    download_url: String,
    asset_name: String,
    checksum_url: Option<String>,
) -> Result<(), String> {
    state.push_log(
        &app,
        "info",
        "Güncelleme",
        format!("Güncelleme indiriliyor: {asset_name}"),
    );

    let (installer_path, verified_hash) = match updater::download_installer(
        &app,
        &download_url,
        &asset_name,
        checksum_url.as_deref(),
    )
    .await
    {
        Ok(result) => result,
        Err(e) => {
            state.push_log(&app, "error", "Güncelleme", e.clone());
            return Err(e);
        }
    };

    state.push_log(
        &app,
        "success",
        "Güncelleme",
        format!(
            "SHA-256 doğrulaması başarılı ({}...). Otomatik güncelleme başlatılıyor ve uygulama yeniden başlatılacak.",
            &verified_hash[..12]
        ),
    );

    let was_instant_running = {
        let guard = state.process.lock().await;
        guard.child.is_some() || guard.desired_running
    };
    let _ = stop_instant_internal(&app, &state, true).await;

    updater::launch_inplace_update(&installer_path, was_instant_running, state.is_admin)?;

    tokio::time::sleep(Duration::from_millis(180)).await;
    app.exit(0);
    Ok(())
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    updater::open_repo_url(&url)
}

#[tauri::command]
async fn get_bug_report_suggestion(
    app: AppHandle,
    state: State<'_, AppState>,
    category: Option<String>,
    language: Option<String>,
) -> Result<BugReportSuggestion, String> {
    let status = build_status(&app, &state).await;
    let settings = state.settings.lock().unwrap().clone();
    let logs = state.snapshot_logs();
    let all_profiles = get_all_profiles(&settings.custom_profiles);

    let app_clone = app.clone();
    let admin = state.is_admin;
    let arch = state.arch;
    let diagnostics =
        tokio::task::spawn_blocking(move || system::run_diagnostics(&app_clone, admin, arch))
            .await
            .map_err(|e| format!("Sistem tanısı okunamadı: {e}"))?;

    Ok(bug_report::generate_suggestion(
        &status,
        &settings,
        &diagnostics,
        &logs,
        &all_profiles,
        category.as_deref(),
        language.as_deref(),
    ))
}

#[tauri::command]
async fn prepare_bug_report(
    app: AppHandle,
    state: State<'_, AppState>,
    submission: BugReportSubmission,
) -> Result<BugReportBuildResult, String> {
    let status = build_status(&app, &state).await;
    let settings = state.settings.lock().unwrap().clone();
    let logs = state.snapshot_logs();
    let all_profiles = get_all_profiles(&settings.custom_profiles);

    let app_clone = app.clone();
    let admin = state.is_admin;
    let arch = state.arch;
    let diagnostics =
        tokio::task::spawn_blocking(move || system::run_diagnostics(&app_clone, admin, arch))
            .await
            .map_err(|e| format!("Sistem tanısı okunamadı: {e}"))?;

    bug_report::build_bug_report(
        &submission,
        &status,
        &settings,
        &diagnostics,
        &logs,
        &all_profiles,
    )
}

#[tauri::command]
async fn open_bug_report_issue(
    app: AppHandle,
    state: State<'_, AppState>,
    submission: BugReportSubmission,
) -> Result<BugReportBuildResult, String> {
    let built = prepare_bug_report(app.clone(), state.clone(), submission).await?;
    updater::open_repo_url(&built.issue_url)?;
    state.push_log(
        &app,
        "info",
        "Hata Bildir",
        "Hata raporu ön izleme için GitHub üzerinde açıldı (arka planda telemetri gönderilmedi).",
    );
    Ok(built)
}

struct TestingGuard(Arc<AtomicBool>);

impl Drop for TestingGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
async fn get_active_network(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ActiveNetworkInfo, String> {
    let info = tokio::task::spawn_blocking(automation::detect_active_network)
        .await
        .map_err(|e| format!("Ağ bilgisi okunamadı: {e}"))?;
    let changed = {
        let mut auto = state.automation.lock().unwrap();
        let prev = auto.current_network_name.clone();
        auto.current_network_name = info.network_name.clone();
        prev != info.network_name
    };
    if changed {
        let status = build_status(&app, &state).await;
        let _ = app.emit("status-changed", &status);
    }
    Ok(info)
}

#[tauri::command]
async fn fetch_remote_blacklist(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
) -> Result<RemoteBlacklistResult, String> {
    state.push_log(
        &app,
        "info",
        "Domain Listesi",
        format!("Uzak domain listesi indiriliyor: {}", url.trim()),
    );
    let result = automation::fetch_remote_blacklist(&url).await?;
    state.push_log(
        &app,
        "success",
        "Domain Listesi",
        format!(
            "Uzak listeden {} geçerli alan adı alındı.",
            result.fetched_count
        ),
    );
    Ok(result)
}

async fn apply_network_rule_for_name(
    app: &AppHandle,
    st: &AppState,
    net_name: &str,
) -> bool {
    if !st.is_admin || st.testing.load(Ordering::SeqCst) {
        return false;
    }
    let settings = st.settings.lock().unwrap().clone();
    if !settings.network_rules_enabled
        || settings.run_mode == "service"
        || settings.network_rules.is_empty()
    {
        return false;
    }

    {
        let auto = st.automation.lock().unwrap();
        if auto.last_applied_network.as_deref() == Some(net_name) {
            return false;
        }
    }

    let Some(rule) = automation::match_network_rule(net_name, &settings.network_rules).cloned()
    else {
        return false;
    };

    st.automation.lock().unwrap().last_applied_network = Some(net_name.to_string());

    // Starting Instant Mode would stop a running service. The rule counts as applied, so it
    // does not connect by itself later, when the user stops the service.
    if rule.action != "stop"
        && tokio::task::spawn_blocking(|| system::query_service_status().running)
            .await
            .unwrap_or(false)
    {
        st.push_log(
            app,
            "info",
            "Ağ Kuralı",
            format!(
                "'{net_name}' ağı algılandı ('{}' kuralı) — Windows servisi çalıştığı için profil değiştirilmedi.",
                rule.network_name
            ),
        );
        return false;
    }

    if rule.action == "stop" {
        let is_running = st.process.lock().await.child.is_some();
        if is_running {
            let _ = stop_instant_internal(app, st, true).await;
            let status = build_status(app, st).await;
            let _ = app.emit("status-changed", &status);
            st.push_log(
                app,
                "info",
                "Ağ Kuralı",
                format!(
                    "'{net_name}' ağı algılandı ('{}' kuralı) — peepDPI otomatik durduruldu.",
                    rule.network_name
                ),
            );
            notify_if_allowed(
                st,
                "disconnect",
                ui_lang::text("peepDPI — Ağ Kuralı Uygulandı", "peepDPI — Network Rule Applied"),
                ui_lang::text(
                    format!("'{net_name}' ağına bağlandınız; kuralınıza göre koruma durduruldu."),
                    format!("You joined '{net_name}'; protection was stopped as your rule says."),
                ),
            );
        }
        return true;
    }

    let target_pid = rule
        .profile_id
        .clone()
        .unwrap_or_else(|| default_profile_id().into());
    let Some(profile) = find_profile_in(&target_pid, &settings.custom_profiles) else {
        return false;
    };

    let (is_running, cur_pid) = {
        let g = st.process.lock().await;
        (g.child.is_some(), g.active_profile_id.clone())
    };

    let updated_settings = {
        let mut s = st.settings.lock().unwrap();
        s.selected_profile_id = target_pid.clone();
        let _ = save_settings(&s);
        s.clone()
    };
    let _ = app.emit("settings-changed", &updated_settings);

    if is_running && cur_pid.as_deref() == Some(target_pid.as_str()) {
        return true;
    }

    st.push_log(
        app,
        "info",
        "Ağ Kuralı",
        format!(
            "'{net_name}' ağı algılandı ('{}' kuralı) — '{}' profiline geçiliyor...",
            rule.network_name, profile.short_label
        ),
    );
    if start_instant_internal(app, st, &target_pid, false)
        .await
        .is_ok()
    {
        notify_if_allowed(
            st,
            "watchdog",
            ui_lang::text("peepDPI — Ağ Kuralı Uygulandı", "peepDPI — Network Rule Applied"),
            ui_lang::text(
                format!("'{net_name}' ağı için '{}' profili başlatıldı.", short_label_in(&profile, false)),
                format!("Started the '{}' profile for '{net_name}'.", short_label_in(&profile, true)),
            ),
        );
    }
    true
}

async fn execute_failover_internal(
    app: &AppHandle,
    st: &AppState,
    reason: &str,
) -> Result<String, String> {
    if !st.is_admin {
        return Err("Akıllı yedek profil (Failover) için Yönetici yetkisi gereklidir.".into());
    }
    if st
        .testing
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Başka bir profil testi veya onarım işlemi şu an devam ediyor.".into());
    }
    let _guard = TestingGuard(st.testing.clone());

    if system::resolve_binary_dir(app, st.arch).is_none() {
        return Err("goodbyedpi.exe veya WinDivert dosyaları bulunamadı.".into());
    }

    let settings = st.settings.lock().unwrap().clone();
    let all_profiles = get_all_profiles(&settings.custom_profiles);
    let previous = PreviousConnection::capture(st).await;
    let current_pid = previous.profile_id.as_deref();

    let mut candidates: Vec<Profile> = settings
        .failover_profile_ids
        .iter()
        .filter(|pid| current_pid != Some(pid.as_str()))
        .filter_map(|pid| all_profiles.iter().find(|p| &p.id == pid).cloned())
        .collect();

    if candidates.is_empty() {
        candidates = all_profiles
            .iter()
            .filter(|p| current_pid != Some(p.id.as_str()))
            .cloned()
            .collect();
    }

    if candidates.is_empty() {
        return Err("Denenebilecek alternatif yedek profil bulunamadı.".into());
    }

    // May fail, so it runs while the current connection is still up.
    let bl_path = sync_blacklist_file(
        settings.blacklist_enabled,
        &settings.blacklist_domains,
        false,
    )
    .inspect_err(|e| st.push_log(app, "error", "Failover", e))?;

    apply_tray_visual_icon(app, TrayVisualState::Testing, false);

    let test_url = if settings.test_url.trim().is_empty() {
        "https://discord.com".to_string()
    } else {
        settings.test_url.trim().to_string()
    };

    st.push_log(
        app,
        "warn",
        "Failover",
        format!(
            "Akıllı yedek profil geçişi başladı ({reason}) — {} aday profil test edilecek ({test_url}).",
            candidates.len()
        ),
    );

    let _ = stop_instant_internal(app, st, false).await;
    tokio::time::sleep(Duration::from_millis(350)).await;

    let mut winner: Option<(Profile, Option<u64>)> = None;

    for candidate in &candidates {
        let launch = match engine::build_launch(
            app,
            st.arch,
            candidate,
            &settings.dns_preset_id,
            &settings.custom_dns,
            settings.force_dns_redir,
            bl_path.as_deref(),
        ) {
            Ok(launch) => launch,
            Err(msg) => {
                st.push_log(app, "warn", "Failover", format!("[{}] {msg}", candidate.short_label));
                continue;
            }
        };
        engine::prepare_driver(&st.last_engine, launch.kind).await;

        let mut cmd = system::hidden_tokio_command(&launch.exe_path.to_string_lossy());
        cmd.current_dir(&launch.work_dir)
            .args(&launch.args)
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        if let Ok(mut child) = process_guard::spawn_bound(&mut cmd) {
            let companion = if launch.dns_companion.is_some() {
                tokio::time::sleep(Duration::from_millis(450)).await;
                engine::start_dns_companion(&launch).await.ok().flatten()
            } else {
                None
            };
            tokio::time::sleep(Duration::from_millis(1100)).await;
            let alive = !matches!(child.try_wait(), Ok(Some(_)));
            let probe = if alive {
                Some(system::probe_url(&test_url, 4800).await)
            } else {
                None
            };
            engine::stop_child(companion).await;
            let _ = child.kill().await;
            let _ = child.wait().await;
            tokio::time::sleep(Duration::from_millis(350)).await;

            if let Some(p) = probe {
                if p.ok {
                    winner = Some((candidate.clone(), p.latency_ms));
                    break;
                } else {
                    st.push_log(
                        app,
                        "warn",
                        "Failover",
                        format!("[{}] test başarısız: {}", candidate.short_label, p.detail),
                    );
                }
            }
        }
    }

    // `testing` stays set until the connection is back: the watchdog would otherwise see a
    // stopped engine in between and start the old profile a second time.
    let started = match &winner {
        Some((profile, _)) => start_instant_internal(app, st, &profile.id, false).await.map(|_| ()),
        None => Ok(()),
    };
    if winner.is_none() || started.is_err() {
        previous.restore_or_warn(app, st).await;
    }
    drop(_guard);
    let status = build_status(app, st).await;
    rebuild_tray_menu(
        app,
        status.instant_running || status.service.running,
        service_tray_label(&status),
    );
    let _ = app.emit("status-changed", &status);
    started?;

    if let Some((profile, latency)) = winner {
        let updated = {
            let mut s = st.settings.lock().unwrap();
            s.selected_profile_id = profile.id.clone();
            let _ = save_settings(&s);
            s.clone()
        };
        let _ = app.emit("settings-changed", &updated);
        rebuild_tray_menu(app, true, None);

        let lat_txt = latency
            .map(|ms| format!(" ({ms} ms)"))
            .unwrap_or_default();
        let msg = format!(
            "Yedek profile geçildi: {}{lat_txt}",
            profile.name
        );
        st.push_log(app, "success", "Failover", &msg);
        notify_if_allowed(
            st,
            "watchdog",
            ui_lang::text("peepDPI — Yedek Profile Geçildi", "peepDPI — Switched to a Backup Profile"),
            ui_lang::text(
                format!("Bağlantı çalışmadığı için '{}' profiline otomatik geçildi{lat_txt}.", short_label_in(&profile, false)),
                format!("The connection stopped working, so peepDPI switched to '{}'{lat_txt}.", short_label_in(&profile, true)),
            ),
        );
        Ok(msg)
    } else {
        let err = "Hiçbir yedek profil test adresine erişemedi; önceki durum korundu.".to_string();
        st.push_log(app, "error", "Failover", &err);
        Err(err)
    }
}

#[tauri::command]
async fn run_manual_failover(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<String, String> {
    execute_failover_internal(&app, &state, "Manuel tetikleme").await
}

/// Built-in profiles the Discord repair tries, in order. The zapret ones come last:
/// they are experimental, but get past blocks that GoodbyeDPI cannot.
fn discord_repair_order() -> &'static [&'static str] {
    if cfg!(feature = "global") {
        &[
            "global_default",
            "global_sni_frag",
            "global_wrong_checksum",
            "global_balanced",
            "global_ttl5",
            "zapret_autottl",
            "zapret_ttl5",
        ]
    } else {
        &[
            "superonline_alt4",
            "turkey_default",
            "superonline_alt5",
            "superonline_alt3",
            "superonline_alt2",
            "superonline_alt6",
            "zapret_autottl",
            "zapret_ttl5",
        ]
    }
}

#[tauri::command]
async fn run_discord_repair(
    app: AppHandle,
    state: State<'_, AppState>,
    auto_fix: bool,
) -> Result<DiscordRepairReport, String> {
    state.push_log(
        &app,
        "info",
        "Discord Onarım",
        if auto_fix {
            "Discord Update Failed tek tık teşhis ve onarım başlatıldı..."
        } else {
            "4 kritik Discord uç noktası test ediliyor..."
        },
    );

    let initial_endpoints = automation::probe_discord_endpoints().await;
    let initial_updater_ok = initial_endpoints
        .iter()
        .find(|e| e.url.contains("updates.discord.com"))
        .map(|e| e.ok)
        .unwrap_or(false);
    let initial_web_ok = initial_endpoints
        .iter()
        .find(|e| e.url == "https://discord.com")
        .map(|e| e.ok)
        .unwrap_or(false);
    let initial_all_ok = initial_endpoints.iter().all(|e| e.ok);

    if !auto_fix {
        let (issue, rec_tr, rec_en) = if initial_all_ok {
            (
                "healthy".to_string(),
                "Discord'un bütün adresleri açılıyor. Discord hâlâ \"Update failed - retrying\" döngüsündeyse sistem tepsisindeki simgesi dahil tamamen kapatıp yeniden açın.".to_string(),
                "All Discord addresses open. If Discord still shows \"Update failed - retrying\", quit it completely (including its system tray icon) and open it again.".to_string(),
            )
        } else if !initial_updater_ok && initial_web_ok {
            (
                "updater_blocked".to_string(),
                "discord.com açılıyor ama Discord'un güncelleme sunucusu (updates.discord.com) engelleniyor; \"Update failed - retrying\" döngüsünün nedeni budur. \"Tek Tıkla Teşhis & Onar\" düğmesine tıklayın, peepDPI çalışan bir profili kendisi bulsun.".to_string(),
                "discord.com opens but Discord's update server (updates.discord.com) is blocked; this causes the \"Update failed - retrying\" loop. Click \"1-Click Diagnose & Repair\" and peepDPI will find a working profile for you.".to_string(),
            )
        } else if !initial_web_ok && !initial_updater_ok {
            (
                "full_block".to_string(),
                "Discord'un ana adresleri açılmıyor. \"Tek Tıkla Teşhis & Onar\" düğmesine tıklayın, peepDPI çalışan bir profili bulup başlatsın.".to_string(),
                "Discord's main addresses do not open. Click \"1-Click Diagnose & Repair\" and peepDPI will find and start a working profile.".to_string(),
            )
        } else {
            (
                "partial_block".to_string(),
                "Discord'un bazı adresleri açılmıyor. \"Tek Tıkla Teşhis & Onar\" düğmesiyle başka bir profil deneyebilirsiniz.".to_string(),
                "Some Discord addresses do not open. Click \"1-Click Diagnose & Repair\" to try another profile.".to_string(),
            )
        };

        return Ok(DiscordRepairReport {
            diagnosed_issue: issue,
            repaired: initial_all_ok,
            applied_profile_id: None,
            applied_profile_name: None,
            offer_service_update: false,
            actions_taken: Vec::new(),
            endpoints: initial_endpoints,
            recommendation_tr: rec_tr,
            recommendation_en: rec_en,
        });
    }

    if !state.is_admin {
        return Err("Tek tık Discord onarımı için Yönetici yetkisi gereklidir.".into());
    }
    if state
        .testing
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Başka bir profil testi veya onarım işlemi şu an devam ediyor.".into());
    }
    let _guard = TestingGuard(state.testing.clone());
    apply_tray_visual_icon(&app, TrayVisualState::Testing, false);

    let mut actions_taken: Vec<String> = Vec::new();
    let previous = PreviousConnection::capture(&state).await;

    // 1. Flush Windows DNS cache
    if let Ok(Ok(_)) = tokio::task::spawn_blocking(system::flush_dns_cache).await {
        actions_taken.push("Windows DNS önbelleği temizlendi (ipconfig /flushdns).".into());
    }

    // 2. Clean duplicate WinDivert / GoodbyeDPI instances or conflicting service
    let app_clone = app.clone();
    let admin = state.is_admin;
    let arch = state.arch;
    let diag = tokio::task::spawn_blocking(move || system::run_diagnostics(&app_clone, admin, arch))
        .await
        .ok();

    // The service only conflicts when Instant Mode runs next to it.
    if previous.service_running && previous.profile_id.is_some() {
        let _ = tokio::task::spawn_blocking(system::stop_existing_service).await;
        actions_taken.push("Çakışan arka plan Windows servisi durduruldu.".into());
    }
    let mut cleaned_duplicates = false;
    // A zapret profile legitimately runs two processes: the engine and its DNS companion.
    let expected_processes = {
        let g = state.process.lock().await;
        let own = usize::from(g.child.is_some()) + usize::from(g.dns_companion.is_some());
        (own + previous.service_processes).max(1)
    };
    if diag
        .as_ref()
        .map(|d| d.windivert_processes.len() > expected_processes)
        .unwrap_or(false)
    {
        let _ = stop_instant_internal(&app, &state, false).await;
        let _ = tokio::task::spawn_blocking(|| {
            let mut kill = system::hidden_command("taskkill.exe");
            kill.arg("/F");
            for exe in engine::all_exe_names() {
                kill.args(["/IM", exe]);
            }
            let _ = kill.output();
        })
        .await;
        tokio::time::sleep(Duration::from_millis(450)).await;
        actions_taken.push("Birden fazla çalışan/takılı kalmış DPI motoru süreçleri temizlendi.".into());
        cleaned_duplicates = true;
        previous.restore_or_warn(&app, &state).await;
        tokio::time::sleep(Duration::from_millis(800)).await;
    }

    // 3. Re-check after DNS flush & cleanup
    let mut current_endpoints = if initial_all_ok && !cleaned_duplicates {
        initial_endpoints
    } else {
        automation::probe_discord_endpoints().await
    };

    let mut updater_ok = current_endpoints
        .iter()
        .find(|e| e.url.contains("updates.discord.com"))
        .map(|e| e.ok)
        .unwrap_or(false);
    let mut web_ok = current_endpoints
        .iter()
        .find(|e| e.url == "https://discord.com")
        .map(|e| e.ok)
        .unwrap_or(false);

    let mut applied_profile_id: Option<String> = None;
    let mut applied_profile_name: Option<String> = None;
    let mut repaired = updater_ok && web_ok;

    // 4. If updater or main Discord still fails, test curated fast repair profiles
    if !repaired {
        let settings = state.settings.lock().unwrap().clone();
        let mut tried_names: Vec<String> = Vec::new();
        for pid in discord_repair_order() {
            let Some(profile) = find_profile_in(pid, &settings.custom_profiles) else {
                continue;
            };
            tried_names.push(profile.short_label.clone());
            state.push_log(
                &app,
                "info",
                "Discord Onarım",
                format!("Discord updater için profil deneniyor: {}...", profile.short_label),
            );

            if start_instant_internal(&app, &state, &profile.id, false)
                .await
                .is_err()
            {
                continue;
            }
            tokio::time::sleep(Duration::from_millis(1100)).await;

            let (p_upd, p_web) = tokio::join!(
                system::probe_url("https://updates.discord.com", 4500),
                system::probe_url("https://discord.com", 4500),
            );

            if p_upd.ok && p_web.ok {
                let updated = {
                    let mut s = state.settings.lock().unwrap();
                    s.selected_profile_id = profile.id.clone();
                    let _ = save_settings(&s);
                    s.clone()
                };
                let _ = app.emit("settings-changed", &updated);
                current_endpoints = automation::probe_discord_endpoints().await;
                updater_ok = current_endpoints
                    .iter()
                    .find(|e| e.url.contains("updates.discord.com"))
                    .map(|e| e.ok)
                    .unwrap_or(false);
                web_ok = current_endpoints
                    .iter()
                    .find(|e| e.url == "https://discord.com")
                    .map(|e| e.ok)
                    .unwrap_or(false);
                repaired = updater_ok && web_ok;
                applied_profile_id = Some(profile.id.clone());
                applied_profile_name = Some(profile.name.clone());
                actions_taken.push(format!(
                    "'{}' profili doğrulandı ve kalıcı olarak aktif edildi.",
                    profile.name
                ));
                if previous.service_running && previous.profile_id.is_none() {
                    actions_taken.push(
                        "Windows servisi durduruldu; peepDPI şimdi bu profille Anlık Mod'da çalışıyor.".into(),
                    );
                }
                break;
            }
        }

        if !repaired {
            if !tried_names.is_empty() {
                actions_taken.push(format!(
                    "Denenen profiller yanıt vermedi: {}",
                    tried_names.join(", ")
                ));
            }
            previous.restore_or_warn(&app, &state).await;
            current_endpoints = automation::probe_discord_endpoints().await;
        }
    }

    drop(_guard);
    let status = build_status(&app, &state).await;
    rebuild_tray_menu(
        &app,
        status.instant_running || status.service.running,
        service_tray_label(&status),
    );
    let _ = app.emit("status-changed", &status);

    let (diagnosed_issue, recommendation_tr, recommendation_en) = if repaired {
        (
            if applied_profile_id.is_some() {
                "repaired_profile".into()
            } else {
                "healthy".into()
            },
            if let Some(ref pname) = applied_profile_name {
                format!(
                    "Discord '{pname}' profiliyle açılıyor. Şimdi Discord'u sistem tepsisindeki simgesi dahil tamamen kapatıp yeniden açın."
                )
            } else {
                "Temizlikten sonra Discord'un adresleri açılıyor. Discord'u kapatıp yeniden açabilirsiniz.".into()
            },
            if let Some(ref pname) = applied_profile_name {
                format!(
                    "Discord opens with the '{pname}' profile. Now quit Discord completely (including its system tray icon) and open it again."
                )
            } else {
                "Discord's addresses open after the cleanup. You can close and reopen Discord now.".into()
            },
        )
    } else {
        (
            "unresolved".into(),
            "Denenen profiller, zapret dahil, Discord'un güncelleme engelini aşamadı. Adaptör DNS ekranından Şifreli DNS (DoH) açıp yeniden deneyin. Kaspersky gibi bir antivirüs kullanıyorsanız onu da kontrol edin.".into(),
            "The profiles tried, including zapret, could not get past the block on Discord's update server. Turn on Encrypted DNS (DoH) on the Adapter DNS screen and try again. If you use an antivirus such as Kaspersky, check it too.".into(),
        )
    };

    state.push_log(
        &app,
        if repaired { "success" } else { "warn" },
        "Discord Onarım",
        &recommendation_tr,
    );

    let offer_service_update = repaired && applied_profile_id.is_some() && status.service.installed;

    Ok(DiscordRepairReport {
        diagnosed_issue,
        repaired,
        applied_profile_id,
        applied_profile_name,
        offer_service_update,
        actions_taken,
        endpoints: current_endpoints,
        recommendation_tr,
        recommendation_en,
    })
}

async fn apply_mini_mode_internal(
    app: &AppHandle,
    state: &AppState,
    enabled: bool,
    always_on_top: Option<bool>,
) -> Result<bool, String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Ana pencere bulunamadı.".to_string())?;

    if enabled {
        if !state.mini_mode.load(Ordering::SeqCst) {
            if let Some(bounds) = capture_window_bounds(&win) {
                state.automation.lock().unwrap().saved_normal_bounds = Some(bounds.clone());
                persist_window_bounds_now(app, bounds);
            }
        }
        state.mini_mode.store(true, Ordering::SeqCst);
        let pin = always_on_top
            .unwrap_or_else(|| state.settings.lock().unwrap().mini_mode_always_on_top);
        if win.is_maximized().unwrap_or(false) {
            let _ = win.unmaximize();
        }
        let _ = win.set_min_size(Some(LogicalSize::new(320.0_f64, 172.0_f64)));
        let _ = win.set_size(LogicalSize::new(360.0_f64, 192.0_f64));
        let _ = win.set_always_on_top(pin);
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        state.push_log(app, "info", "Pencere", "Mini-Widget modu açıldı.");
    } else {
        state.mini_mode.store(false, Ordering::SeqCst);
        let _ = win.set_always_on_top(false);
        let _ = win.set_min_size(Some(LogicalSize::new(900.0_f64, 620.0_f64)));
        let saved = state
            .automation
            .lock()
            .unwrap()
            .saved_normal_bounds
            .clone()
            .or_else(|| state.settings.lock().unwrap().window_bounds.clone());
        if let Some(ref b) = saved {
            restore_window_bounds(&win, b);
        } else {
            let _ = win.set_size(LogicalSize::new(1080.0_f64, 720.0_f64));
            let _ = win.center();
        }
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        state.push_log(app, "info", "Pencere", "Normal pencere moduna dönüldü.");
    }

    let status = build_status(app, state).await;
    refresh_tray(app, state).await;
    let _ = app.emit("status-changed", &status);
    Ok(enabled)
}

#[tauri::command]
async fn set_mini_mode(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
    always_on_top: Option<bool>,
) -> Result<bool, String> {
    apply_mini_mode_internal(&app, &state, enabled, always_on_top).await
}

#[tauri::command]
fn set_always_on_top(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<bool, String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Ana pencere bulunamadı.".to_string())?;
    win.set_always_on_top(enabled)
        .map_err(|e| format!("Üstte tutma ayarı değiştirilemedi: {e}"))?;
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.mini_mode_always_on_top = enabled;
        let _ = save_settings(&s);
        s.clone()
    };
    let _ = app.emit("settings-changed", &updated);
    Ok(enabled)
}

#[tauri::command]
async fn get_browser_quic_status() -> Result<BrowserQuicStatus, String> {
    tokio::task::spawn_blocking(network_tools::get_browser_quic_status)
        .await
        .map_err(|e| format!("Tarayıcı QUIC durumu okunamadı: {e}"))
}

#[tauri::command]
async fn set_browser_quic_policy(
    app: AppHandle,
    state: State<'_, AppState>,
    browser_id: String,
    disable_quic: bool,
) -> Result<BrowserQuicStatus, String> {
    if !state.is_admin {
        return Err("Tarayıcı QUIC politikasını değiştirmek için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(move || {
        network_tools::set_browser_quic_policy(&browser_id, disable_quic)
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "success", "Tarayıcı QUIC", msg);
    tokio::task::spawn_blocking(network_tools::get_browser_quic_status)
        .await
        .map_err(|e| format!("Tarayıcı QUIC durumu okunamadı: {e}"))
}

#[tauri::command]
async fn set_all_browsers_quic_policy(
    app: AppHandle,
    state: State<'_, AppState>,
    disable_quic: bool,
) -> Result<BrowserQuicStatus, String> {
    if !state.is_admin {
        return Err("Tarayıcı QUIC politikasını değiştirmek için Yönetici yetkisi gereklidir.".into());
    }
    let msg = tokio::task::spawn_blocking(move || {
        network_tools::set_all_browsers_quic_policy(disable_quic)
    })
    .await
    .map_err(|e| format!("Görev hatası: {e}"))??;
    state.push_log(&app, "success", "Tarayıcı QUIC", msg);
    tokio::task::spawn_blocking(network_tools::get_browser_quic_status)
        .await
        .map_err(|e| format!("Tarayıcı QUIC durumu okunamadı: {e}"))
}

#[tauri::command]
async fn run_discord_voice_check(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<DiscordVoiceReport, String> {
    state.push_log(
        &app,
        "info",
        "Discord Ses (RTC)",
        "Discord Voice Gateway, Media, Ses DNS ve UDP STUN kontrolleri başlatıldı...",
    );
    let report = network_tools::run_discord_voice_check().await;
    state.push_log(
        &app,
        if report.overall_ok { "success" } else { "warn" },
        "Discord Ses (RTC)",
        &report.recommendation_tr,
    );
    Ok(report)
}

fn spawn_blacklist_auto_sync(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(15)).await;
        loop {
            let Some(st) = app.try_state::<AppState>() else {
                break;
            };
            let settings = st.settings.lock().unwrap().clone();
            if settings.blacklist_auto_sync_hours > 0
                && !settings.blacklist_remote_url.trim().is_empty()
            {
                let interval_ms = (settings.blacklist_auto_sync_hours as i64) * 3_600_000;
                let now_ms = Utc::now().timestamp_millis();
                let due = settings
                    .blacklist_last_synced_at
                    .map(|last| now_ms.saturating_sub(last) >= interval_ms)
                    .unwrap_or(true);
                if due {
                    if let Ok(res) =
                        automation::fetch_remote_blacklist(&settings.blacklist_remote_url).await
                    {
                        let updated = {
                            let mut s = st.settings.lock().unwrap();
                            let mut merged = s.blacklist_domains.clone();
                            merged.extend(res.domains);
                            merged.sort();
                            merged.dedup();
                            s.blacklist_domains = merged;
                            s.blacklist_last_synced_at = Some(now_ms);
                            let _ = save_settings(&s);
                            s.clone()
                        };
                        let _ = app.emit("settings-changed", &updated);
                        st.push_log(
                            &app,
                            "success",
                            "Domain Listesi",
                            format!(
                                "Uzak domain listesi otomatik yenilendi ({} alan adı eklendi/doğrulandı, toplam: {}).",
                                res.fetched_count,
                                updated.blacklist_domains.len()
                            ),
                        );
                    }
                }
            }
            tokio::time::sleep(Duration::from_secs(1800)).await;
        }
    });
}

fn spawn_watchdog(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(3)).await;
            let Some(st) = app.try_state::<AppState>() else {
                break;
            };
            if st.testing.load(Ordering::SeqCst) {
                continue;
            }
            let watchdog_on = st.settings.lock().unwrap().watchdog_enabled;
            if !watchdog_on {
                continue;
            }

            let maybe_restart = {
                let mut guard = st.process.lock().await;
                if !guard.desired_running {
                    None
                } else {
                    let exited = match guard.child.as_mut() {
                        Some(child) => matches!(child.try_wait(), Ok(Some(_))),
                        None => true,
                    };
                    if exited {
                        guard.child = None;
                        guard.dns_companion = None;
                        guard.pid = None;
                        guard.active_profile_id = None;
                        guard.active_command = None;
                        guard.started_at = None;
                        if guard.watchdog_restarts < MAX_WATCHDOG_RETRIES {
                            guard.watchdog_restarts += 1;
                            Some((
                                guard.desired_profile_id.clone(),
                                guard.watchdog_restarts,
                                false,
                            ))
                        } else {
                            guard.desired_running = false;
                            Some((None, guard.watchdog_restarts, true))
                        }
                    } else {
                        None
                    }
                }
            };

            if let Some((profile_opt, attempt, exhausted)) = maybe_restart {
                if exhausted {
                    st.push_log(
                        &app,
                        "error",
                        "Watchdog",
                        format!(
                            "Motor {MAX_WATCHDOG_RETRIES} deneme sonunda kararlı kalamadı; otomatik yeniden başlatma durduruldu."
                        ),
                    );
                    notify_if_allowed(
                        &st,
                        "watchdog",
                        ui_lang::text("peepDPI Yeniden Bağlanamadı", "peepDPI Could Not Reconnect"),
                        ui_lang::text(
                            format!("Bağlantı {MAX_WATCHDOG_RETRIES} denemede yeniden kurulamadı. Ayrıntılar için Tanı & Loglar ekranına bakın."),
                            format!("The connection could not be restored after {MAX_WATCHDOG_RETRIES} attempts. See the Diagnostics screen for details."),
                        ),
                    );
                    rebuild_tray_menu(&app, false, None);
                    let status = build_status(&app, &st).await;
                    let _ = app.emit("status-changed", &status);
                } else if let Some(pid) = profile_opt {
                    st.push_log(
                        &app,
                        "warn",
                        "Watchdog",
                        format!(
                            "Motor beklenmedik şekilde kapandı — yeniden başlatılıyor ({attempt}/{MAX_WATCHDOG_RETRIES})..."
                        ),
                    );
                    tokio::time::sleep(Duration::from_millis(1200)).await;
                    if start_instant_internal(&app, &st, &pid, true).await.is_ok() {
                        notify_if_allowed(
                            &st,
                            "watchdog",
                            ui_lang::text("peepDPI Yeniden Bağlandı", "peepDPI Reconnected"),
                            ui_lang::text(
                                format!("Bağlantı beklenmedik şekilde kapandı ve otomatik olarak yeniden kuruldu (deneme {attempt}/{MAX_WATCHDOG_RETRIES})."),
                                format!("The connection closed unexpectedly and was restored automatically (attempt {attempt}/{MAX_WATCHDOG_RETRIES})."),
                            ),
                        );
                    }
                }
            }
        }
    });
}

fn capture_window_bounds(win: &WebviewWindow) -> Option<WindowBounds> {
    if win.is_minimized().unwrap_or(false) {
        return None;
    }
    let pos = win.outer_position().ok()?;
    let size = win.inner_size().ok()?;
    if pos.x <= -10000 || pos.y <= -10000 || size.width < 500 || size.height < 400 {
        return None;
    }
    Some(WindowBounds {
        x: pos.x,
        y: pos.y,
        width: size.width,
        height: size.height,
        maximized: win.is_maximized().unwrap_or(false),
    })
}

fn persist_window_bounds_now(app: &AppHandle, bounds: WindowBounds) {
    if let Some(st) = app.try_state::<AppState>() {
        let mut s = st.settings.lock().unwrap();
        if s.window_bounds.as_ref() != Some(&bounds) {
            s.window_bounds = Some(bounds);
            let _ = save_settings(&s);
        }
    }
}

fn schedule_window_bounds_save(app: AppHandle) {
    if let Some(st) = app.try_state::<AppState>() {
        if st.mini_mode.load(Ordering::SeqCst) {
            return;
        }
    }
    let gen = WINDOW_BOUNDS_SAVE_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(650)).await;
        if WINDOW_BOUNDS_SAVE_GEN.load(Ordering::SeqCst) != gen {
            return;
        }
        if let Some(st) = app.try_state::<AppState>() {
            if st.mini_mode.load(Ordering::SeqCst) {
                return;
            }
        }
        if let Some(win) = app.get_webview_window("main") {
            if let Some(bounds) = capture_window_bounds(&win) {
                persist_window_bounds_now(&app, bounds);
            }
        }
    });
}

fn restore_window_bounds(win: &WebviewWindow, bounds: &WindowBounds) {
    if bounds.width < 900 || bounds.height < 620 || bounds.width > 4096 || bounds.height > 2560 {
        return;
    }

    let mut visible_on_any_monitor = false;
    if let Ok(monitors) = win.available_monitors() {
        for m in monitors {
            let mpos = m.position();
            let msize = m.size();
            let right = mpos.x + msize.width as i32;
            let bottom = mpos.y + msize.height as i32;
            let cx = bounds.x + (bounds.width as i32 / 2);
            let cy = bounds.y + 40;
            if cx >= mpos.x && cx <= right && cy >= mpos.y && cy <= bottom {
                visible_on_any_monitor = true;
                break;
            }
        }
    }

    let _ = win.set_size(PhysicalSize::new(bounds.width, bounds.height));
    if visible_on_any_monitor {
        let _ = win.set_position(PhysicalPosition::new(bounds.x, bounds.y));
    } else {
        let _ = win.center();
    }
    if bounds.maximized {
        let _ = win.maximize();
    }
}

fn spawn_network_sleep_monitor(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut prev_wall = Utc::now();
        let mut prev_ip = system::detect_primary_route_ipv4();
        let mut was_offline_while_running = false;
        let mut tick_count: u64 = 0;

        // Initial network name detection shortly after launch
        tokio::time::sleep(Duration::from_secs(2)).await;
        if let Some(st) = app.try_state::<AppState>() {
            if let Ok(info) = tokio::task::spawn_blocking(automation::detect_active_network).await {
                st.automation.lock().unwrap().current_network_name = info.network_name.clone();
                if let Some(ref name) = info.network_name {
                    let _ = apply_network_rule_for_name(&app, &st, name).await;
                }
                let status = build_status(&app, &st).await;
                let _ = app.emit("status-changed", &status);
            }
        }

        loop {
            tokio::time::sleep(Duration::from_secs(5)).await;
            tick_count = tick_count.wrapping_add(1);
            let now = Utc::now();
            let wall_delta = (now - prev_wall).num_seconds();
            prev_wall = now;

            let Some(st) = app.try_state::<AppState>() else {
                break;
            };
            if st.testing.load(Ordering::SeqCst) || !st.is_admin {
                prev_ip = system::detect_primary_route_ipv4();
                continue;
            }

            let (auto_recover, rules_enabled) = {
                let s = st.settings.lock().unwrap();
                (s.auto_recover_network, s.network_rules_enabled)
            };

            let curr_ip = system::detect_primary_route_ipv4();
            let ip_changed = prev_ip.is_some() && curr_ip.is_some() && prev_ip != curr_ip;
            let woke_from_sleep = wall_delta >= 25;

            // Check per-network SSID / Ethernet rules on IP change, wake, or periodically
            let should_poll_network_name = woke_from_sleep
                || ip_changed
                || (was_offline_while_running && curr_ip.is_some())
                || (rules_enabled && tick_count % 6 == 0)
                || (!rules_enabled && tick_count % 12 == 0);

            let mut rule_handled_switch = false;
            if should_poll_network_name {
                if let Ok(info) =
                    tokio::task::spawn_blocking(automation::detect_active_network).await
                {
                    let name_changed = {
                        let mut auto = st.automation.lock().unwrap();
                        let changed = auto.current_network_name != info.network_name;
                        auto.current_network_name = info.network_name.clone();
                        if changed {
                            auto.last_applied_network = None;
                        }
                        changed
                    };
                    if let Some(ref name) = info.network_name {
                        if apply_network_rule_for_name(&app, &st, name).await {
                            rule_handled_switch = true;
                        }
                    }
                    if name_changed && !rule_handled_switch {
                        let status = build_status(&app, &st).await;
                        let _ = app.emit("status-changed", &status);
                    }
                }
            }

            if !auto_recover {
                prev_ip = curr_ip;
                was_offline_while_running = false;
                continue;
            }

            let (desired_running, desired_profile) = {
                let guard = st.process.lock().await;
                (guard.desired_running, guard.desired_profile_id.clone())
            };

            if !desired_running {
                prev_ip = curr_ip;
                was_offline_while_running = false;
                continue;
            }

            let Some(pid) = desired_profile else {
                prev_ip = curr_ip;
                continue;
            };

            if rule_handled_switch {
                prev_ip = curr_ip;
                was_offline_while_running = false;
                continue;
            }

            // 1. Sleep / Hibernate wake detection (wall clock jumped >= 25s across a 5s sleep)
            if woke_from_sleep {
                st.push_log(
                    &app,
                    "warn",
                    "Ağ İzleyici",
                    format!(
                        "Sistem uykudan uyandı ({wall_delta}s) — WinDivert ve DPI motoru otomatik tazeleniyor..."
                    ),
                );
                tokio::time::sleep(Duration::from_millis(2500)).await;
                prev_ip = system::detect_primary_route_ipv4();
                was_offline_while_running = prev_ip.is_none();
                if start_instant_internal(&app, &st, &pid, true).await.is_ok() {
                    notify_if_allowed(
                        &st,
                        "watchdog",
                        ui_lang::text("peepDPI — Uyku Sonrası Yenilendi", "peepDPI — Refreshed After Sleep"),
                        ui_lang::text(
                            "Bilgisayarınız uykudan uyandı; bağlantı otomatik olarak yenilendi.",
                            "Your PC woke from sleep; the connection was refreshed automatically.",
                        ),
                    );
                }
                continue;
            }

            // 2. Network interface / route IP switch or reconnect detection
            if curr_ip.is_none() {
                was_offline_while_running = true;
                continue;
            }

            if ip_changed || was_offline_while_running {
                let old_label = prev_ip.clone().unwrap_or_else(|| "çevrimdışı".into());
                let new_label = curr_ip.clone().unwrap_or_default();
                prev_ip = curr_ip;
                was_offline_while_running = false;

                st.push_log(
                    &app,
                    "warn",
                    "Ağ İzleyici",
                    format!(
                        "Ağ değişikliği algılandı ({old_label} → {new_label}) — DPI motoru otomatik yenileniyor..."
                    ),
                );
                tokio::time::sleep(Duration::from_millis(1500)).await;
                if start_instant_internal(&app, &st, &pid, true).await.is_ok() {
                    notify_if_allowed(
                        &st,
                        "watchdog",
                        ui_lang::text("peepDPI — Ağ Değişti", "peepDPI — Network Changed"),
                        ui_lang::text(
                            "Yeni bir ağa geçtiniz; bağlantı otomatik olarak yenilendi.",
                            "You switched to a new network; the connection was refreshed automatically.",
                        ),
                    );
                }
            } else {
                prev_ip = curr_ip;
            }
        }
    });
}

fn spawn_process_watcher(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(4)).await;
            let Some(st) = app.try_state::<AppState>() else {
                break;
            };
            if st.testing.load(Ordering::SeqCst) || !st.is_admin {
                continue;
            }

            let settings = st.settings.lock().unwrap().clone();
            if !settings.process_watcher_enabled || settings.run_mode == "service" {
                continue;
            }
            if settings.trigger_processes.is_empty() && settings.pause_processes.is_empty() {
                continue;
            }

            let running_procs =
                tokio::task::spawn_blocking(automation::list_running_process_names)
                    .await
                    .unwrap_or_default();

            // Priority 1: Game / Anti-Cheat pause processes
            let matched_pause = settings
                .pause_processes
                .iter()
                .find(|p| running_procs.contains(p.as_str()))
                .cloned();

            if let Some(pause_proc) = matched_pause {
                let already_paused = st.automation.lock().unwrap().paused_by_process.is_some();
                if !already_paused {
                    let (is_running, cur_profile) = {
                        let g = st.process.lock().await;
                        (g.child.is_some(), g.active_profile_id.clone())
                    };
                    if is_running {
                        let use_blacklist_pause = settings.pause_action == "blacklist"
                            && !settings.blacklist_enabled
                            && !settings.blacklist_domains.is_empty();

                        if use_blacklist_pause {
                            {
                                let mut auto = st.automation.lock().unwrap();
                                auto.paused_by_process = Some(pause_proc.clone());
                                auto.pause_saved_profile = cur_profile.clone();
                                auto.pause_saved_blacklist = Some(false);
                            }
                            let updated = {
                                let mut s = st.settings.lock().unwrap();
                                s.blacklist_enabled = true;
                                s.clone()
                            };
                            let _ = app.emit("settings-changed", &updated);
                            let pid = cur_profile.unwrap_or(settings.selected_profile_id.clone());
                            st.push_log(
                                &app,
                                "warn",
                                "Uygulama İzleyici",
                                format!(
                                    "'{pause_proc}' algılandı — geçici olarak Yalnızca Domain Listesi (Blacklist) moduna geçiliyor..."
                                ),
                            );
                            let _ = start_instant_internal(&app, &st, &pid, false).await;
                            notify_if_allowed(
                                &st,
                                "watchdog",
                                ui_lang::text("peepDPI — Oyun Koruması", "peepDPI — Game Protection"),
                                ui_lang::text(
                                    format!("{pause_proc} açık; peepDPI oyun kapanana kadar yalnızca Site Listesi'ndeki sitelerde çalışıyor."),
                                    format!("{pause_proc} is running; until it closes, peepDPI works only on the sites in your Blacklist."),
                                ),
                            );
                        } else {
                            {
                                let mut auto = st.automation.lock().unwrap();
                                auto.paused_by_process = Some(pause_proc.clone());
                                auto.pause_saved_profile =
                                    cur_profile.or(Some(settings.selected_profile_id.clone()));
                                auto.pause_saved_blacklist = None;
                            }
                            let _ = stop_instant_internal(&app, &st, true).await;
                            st.push_log(
                                &app,
                                "warn",
                                "Uygulama İzleyici",
                                format!(
                                    "'{pause_proc}' algılandı — Anti-Cheat uyumluluğu için peepDPI geçici olarak duraklatıldı."
                                ),
                            );
                            let status = build_status(&app, &st).await;
                            let _ = app.emit("status-changed", &status);
                            notify_if_allowed(
                                &st,
                                "disconnect",
                                ui_lang::text("peepDPI — Oyun Koruması", "peepDPI — Game Protection"),
                                ui_lang::text(
                                    format!("{pause_proc} açık; peepDPI oyun kapanana kadar duraklatıldı."),
                                    format!("{pause_proc} is running; peepDPI is paused until it closes."),
                                ),
                            );
                        }
                    }
                }
                continue;
            } else {
                let (was_paused, saved_prof, saved_bl) = {
                    let mut auto = st.automation.lock().unwrap();
                    (
                        auto.paused_by_process.take(),
                        auto.pause_saved_profile.take(),
                        auto.pause_saved_blacklist.take(),
                    )
                };
                if let Some(ended_proc) = was_paused {
                    if let Some(orig_bl) = saved_bl {
                        let updated = {
                            let mut s = st.settings.lock().unwrap();
                            s.blacklist_enabled = orig_bl;
                            let _ = save_settings(&s);
                            s.clone()
                        };
                        let _ = app.emit("settings-changed", &updated);
                        let pid = saved_prof.unwrap_or(updated.selected_profile_id.clone());
                        st.push_log(
                            &app,
                            "success",
                            "Uygulama İzleyici",
                            format!("'{ended_proc}' kapandı — tam trafik moduna geri dönülüyor..."),
                        );
                        let _ = start_instant_internal(&app, &st, &pid, false).await;
                        notify_if_allowed(
                            &st,
                            "watchdog",
                            ui_lang::text("peepDPI — Koruma Devam Ediyor", "peepDPI — Protection Resumed"),
                            ui_lang::text(
                                format!("{ended_proc} kapandı; peepDPI yeniden bütün sitelerde çalışıyor."),
                                format!("{ended_proc} closed; peepDPI works on all sites again."),
                            ),
                        );
                    } else if let Some(pid) = saved_prof {
                        st.push_log(
                            &app,
                            "success",
                            "Uygulama İzleyici",
                            format!("'{ended_proc}' kapandı — peepDPI otomatik devam ettiriliyor..."),
                        );
                        if start_instant_internal(&app, &st, &pid, false).await.is_ok() {
                            notify_if_allowed(
                                &st,
                                "watchdog",
                                ui_lang::text("peepDPI — Koruma Devam Ediyor", "peepDPI — Protection Resumed"),
                                ui_lang::text(
                                    format!("{ended_proc} kapandı; bağlantı yeniden kuruldu."),
                                    format!("{ended_proc} closed; the connection is back on."),
                                ),
                            );
                        }
                    }
                    continue;
                }
            }

            // Priority 2: Auto-trigger processes
            let matched_trigger = settings
                .trigger_processes
                .iter()
                .find(|p| running_procs.contains(p.as_str()))
                .cloned();

            if let Some(trig_proc) = matched_trigger {
                // A running service already protects the app; Instant Mode would stop it.
                let is_running = st.process.lock().await.child.is_some()
                    || st.service_running.load(Ordering::SeqCst);
                let already_triggered = st.automation.lock().unwrap().triggered_by_process.is_some();
                if !is_running && !already_triggered {
                    st.automation.lock().unwrap().triggered_by_process = Some(trig_proc.clone());
                    let pid = settings.selected_profile_id.clone();
                    st.push_log(
                        &app,
                        "info",
                        "Uygulama İzleyici",
                        format!("'{trig_proc}' algılandı — peepDPI otomatik başlatılıyor..."),
                    );
                    if start_instant_internal(&app, &st, &pid, false).await.is_ok() {
                        notify_if_allowed(
                            &st,
                            "watchdog",
                            ui_lang::text("peepDPI — Otomatik Başlatıldı", "peepDPI — Started Automatically"),
                            ui_lang::text(
                                format!("{trig_proc} açıldığı için peepDPI otomatik olarak bağlandı."),
                                format!("{trig_proc} opened, so peepDPI connected automatically."),
                            ),
                        );
                    }
                }
            } else {
                let prev_trigger = st.automation.lock().unwrap().triggered_by_process.take();
                if let Some(ended_proc) = prev_trigger {
                    if settings.trigger_auto_stop {
                        let is_running = st.process.lock().await.child.is_some();
                        if is_running {
                            let _ = stop_instant_internal(&app, &st, true).await;
                            st.push_log(
                                &app,
                                "info",
                                "Uygulama İzleyici",
                                format!(
                                    "'{ended_proc}' kapandı — otomatik durdurma etkin olduğu için bağlantı kesildi."
                                ),
                            );
                        }
                    }
                    let status = build_status(&app, &st).await;
                    let _ = app.emit("status-changed", &status);
                }
            }
        }
    });
}

fn spawn_smart_failover(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut last_check = std::time::Instant::now();
        loop {
            tokio::time::sleep(Duration::from_secs(15)).await;
            let Some(st) = app.try_state::<AppState>() else {
                break;
            };
            if !st.is_admin || st.testing.load(Ordering::SeqCst) {
                continue;
            }
            let settings = st.settings.lock().unwrap().clone();
            if !settings.failover_enabled
                || settings.failover_profile_ids.is_empty()
                || settings.run_mode == "service"
            {
                last_check = std::time::Instant::now();
                continue;
            }

            let is_paused = st.automation.lock().unwrap().paused_by_process.is_some();
            let is_running = st.process.lock().await.child.is_some();
            if !is_running || is_paused {
                last_check = std::time::Instant::now();
                continue;
            }

            let interval_secs = (settings.failover_interval_minutes.clamp(1, 120) as u64) * 60;
            if last_check.elapsed() < Duration::from_secs(interval_secs) {
                continue;
            }
            last_check = std::time::Instant::now();

            let test_url = if settings.test_url.trim().is_empty() {
                "https://discord.com".to_string()
            } else {
                settings.test_url.trim().to_string()
            };

            let probe1 = system::probe_url(&test_url, 5000).await;
            if probe1.ok {
                continue;
            }

            st.push_log(
                &app,
                "warn",
                "Failover",
                format!(
                    "Sağlık kontrolü başarısız ({test_url}: {}) — 10 sn sonra tekrar doğrulanıyor...",
                    probe1.detail
                ),
            );
            tokio::time::sleep(Duration::from_secs(10)).await;

            // Re-verify still connected and not testing/paused
            let still_running = st.process.lock().await.child.is_some();
            let still_paused = st.automation.lock().unwrap().paused_by_process.is_some();
            if !still_running || still_paused || st.testing.load(Ordering::SeqCst) {
                continue;
            }

            let probe2 = system::probe_url(&test_url, 5000).await;
            if !probe2.ok {
                let _ = execute_failover_internal(
                    &app,
                    &st,
                    "2 ardışık sağlık kontrolü başarısız oldu",
                )
                .await;
                last_check = std::time::Instant::now();
            }
        }
    });
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("peepDPI — Durduruldu")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let id = event.id.as_ref();
            if let Some(profile_id) = id.strip_prefix("profile::") {
                let target_id = profile_id.to_string();
                let app_handle = app.clone();
                tauri::async_runtime::spawn(async move {
                    if let Some(st) = app_handle.try_state::<AppState>() {
                        let updated_settings = {
                            let mut s = st.settings.lock().unwrap();
                            s.selected_profile_id = target_id.clone();
                            let _ = save_settings(&s);
                            s.clone()
                        };
                        let _ = app_handle.emit("settings-changed", &updated_settings);

                        let running = st.process.lock().await.child.is_some();
                        let service_running = !running
                            && tokio::task::spawn_blocking(|| system::query_service_status().running)
                                .await
                                .unwrap_or(false);
                        if running {
                            let _ = start_instant_internal(&app_handle, &st, &target_id, false).await;
                        } else if service_running {
                            // Like the mini window: a connected service switches to the profile.
                            if let Err(e) = install_service_internal(&app_handle, &st, Some(target_id)).await {
                                notify_toggle_failure(&st, ToggleAction::StartService, e);
                                let status = build_status(&app_handle, &st).await;
                                refresh_tray(&app_handle, &st).await;
                                let _ = app_handle.emit("status-changed", &status);
                            }
                        } else {
                            st.push_log(
                                &app_handle,
                                "info",
                                "Tepsi",
                                format!("Aktif profil değiştirildi: {target_id}"),
                            );
                            refresh_tray(&app_handle, &st).await;
                        }
                    }
                });
                return;
            }

            match id {
                "show" => {
                    if let Some(win) = app.get_webview_window("main") {
                        let visible = win.is_visible().unwrap_or(false);
                        let minimized = win.is_minimized().unwrap_or(false);
                        if visible && !minimized {
                            let _ = win.hide();
                        } else {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                }
                "mini_toggle" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(st) = app_handle.try_state::<AppState>() {
                            let next_mini = !st.mini_mode.load(Ordering::SeqCst);
                            let _ = apply_mini_mode_internal(&app_handle, &st, next_mini, None).await;
                        }
                    });
                }
                "quick_probe" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(st) = app_handle.try_state::<AppState>() {
                            let url = {
                                let raw = st.settings.lock().unwrap().test_url.clone();
                                if raw.trim().is_empty() {
                                    "https://discord.com".to_string()
                                } else {
                                    raw.trim().to_string()
                                }
                            };
                            let res = system::probe_url(&url, 5000).await;
                            st.push_log(
                                &app_handle,
                                if res.ok { "success" } else { "warn" },
                                "Tepsi Testi",
                                format!("{} -> {}", res.url, res.detail),
                            );
                            let english = ui_lang::is_english(&st.settings.lock().unwrap().language);
                            let ms = res.latency_ms.unwrap_or(0);
                            let (title, body) = if english {
                                let body = if res.ok {
                                    format!("{} opens ({ms} ms).", res.url)
                                } else {
                                    format!("{} does not open.", res.url)
                                };
                                ("peepDPI — Quick Connection Test", body)
                            } else {
                                let body = if res.ok {
                                    format!("{} açılıyor ({ms} ms).", res.url)
                                } else {
                                    format!("{} açılmıyor: {}", res.url, res.detail)
                                };
                                ("peepDPI — Hızlı Bağlantı Testi", body)
                            };
                            notifications::notify_async(title, body);
                        }
                    });
                }
                "toggle" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(st) = app_handle.try_state::<AppState>() {
                            if st.testing.load(Ordering::SeqCst) {
                                return;
                            }
                            if let (action, Err(e)) = toggle_connection(&app_handle, &st).await {
                                notify_toggle_failure(&st, action, e);
                            }
                        }
                    });
                }
                "quit" => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(st) = app_handle.try_state::<AppState>() {
                            let _ = stop_instant_internal(&app_handle, &st, true).await;
                        }
                        if let Some(tray) = app_handle.tray_by_id(TRAY_ID) {
                            let _ = tray.set_visible(false);
                        }
                        let _ = app_handle.remove_tray_by_id(TRAY_ID);
                        app_handle.exit(0);
                    });
                }
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(win) = app.get_webview_window("main") {
                    let visible = win.is_visible().unwrap_or(false);
                    let minimized = win.is_minimized().unwrap_or(false);
                    if visible && !minimized {
                        let _ = win.hide();
                    } else {
                        let _ = win.show();
                        let _ = win.unminimize();
                        let _ = win.set_focus();
                    }
                }
            }
        });

    if let Some(icon) = tray_icons::icon_for_state(TrayVisualState::Inactive) {
        builder = builder.icon(icon);
    } else if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    LAST_TRAY_VISUAL.store(0, Ordering::SeqCst);
    rebuild_tray_menu(app, false, None);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let early_args: Vec<String> = std::env::args().collect();
    let wait_for_handoff = early_args
        .iter()
        .any(|a| a == "--relaunch" || a == "--updated");
    if !single_instance::acquire_or_notify_existing(wait_for_handoff) {
        return;
    }

    let admin = system::is_admin();
    let arch = system::detect_arch();
    let app_state = AppState::new(admin, arch);

    let app = tauri::Builder::default()
        .manage(app_state)
        .setup(move |app| {
            setup_tray(app.handle())?;
            single_instance::start_wake_listener(app.handle().clone());
            spawn_watchdog(app.handle().clone());
            spawn_network_sleep_monitor(app.handle().clone());
            spawn_process_watcher(app.handle().clone());
            spawn_smart_failover(app.handle().clone());
            spawn_blacklist_auto_sync(app.handle().clone());

            let cli_args: Vec<String> = std::env::args().collect();
            let cli_minimized = cli_args.iter().any(|a| a == "--minimized");
            let cli_autoconnect = cli_args.iter().any(|a| a == "--autoconnect");
            let cli_updated = cli_args.iter().any(|a| a == "--updated");

            let saved = app
                .try_state::<AppState>()
                .map(|st| {
                    st.push_log(
                        app.handle(),
                        if cli_updated { "success" } else { "info" },
                        if cli_updated { "Güncelleme" } else { "Sistem" },
                        if cli_updated {
                            format!(
                                "peepDPI v{} güncellemesi tamamlandı ve uygulama otomatik olarak yeniden başlatıldı.",
                                updater::CURRENT_VERSION
                            )
                        } else {
                            format!(
                                "peepDPI v{} başlatıldı (Mimari: {}, Yetki: {}).",
                                updater::CURRENT_VERSION,
                                st.arch,
                                if st.is_admin {
                                    "Yönetici"
                                } else {
                                    "Standart Kullanıcı"
                                }
                            )
                        },
                    );
                    st.settings.lock().unwrap().clone()
                })
                .unwrap_or_default();

            let hk_app = app.handle().clone();
            let hk_status = hotkey::init_hotkey_listener(
                saved.hotkey_enabled,
                saved.hotkey_shortcut.clone(),
                move || {
                    let app_handle = hk_app.clone();
                    tauri::async_runtime::spawn(async move {
                        let Some(st) = app_handle.try_state::<AppState>() else {
                            return;
                        };
                        if st.testing.load(Ordering::SeqCst) {
                            return;
                        }
                        let (action, result) = toggle_connection(&app_handle, &st).await;
                        if let Err(e) = result {
                            notify_toggle_failure(&st, action, e);
                            return;
                        }
                        let settings = st.settings.lock().unwrap().clone();
                        let label = find_profile_in(&settings.selected_profile_id, &settings.custom_profiles)
                            .map(|p| short_label_in(&p, ui_lang::is_english(&settings.language)).to_string())
                            .unwrap_or_else(|| "peepDPI".into());
                        let stopped = ui_lang::text("peepDPI Durduruldu", "peepDPI Stopped");
                        let connected = ui_lang::text("peepDPI Bağlandı", "peepDPI Connected");
                        let (log, title, body) = match action {
                            ToggleAction::StopInstant => (
                                Some(("info", "Global kısayol ile Anlık Mod durduruldu.")),
                                stopped,
                                ui_lang::text(
                                    "Kısayol tuşuyla bağlantı kesildi.".to_string(),
                                    "Disconnected with your hotkey.",
                                ),
                            ),
                            ToggleAction::StopService => (
                                Some(("info", "Global kısayol ile Windows servisi durduruldu.")),
                                stopped,
                                ui_lang::text(
                                    "Kısayol tuşuyla Windows servisi durduruldu.".to_string(),
                                    "The Windows service was stopped with your hotkey.",
                                ),
                            ),
                            ToggleAction::StartService => (
                                Some(("success", "Global kısayol ile Windows servisi başlatıldı.")),
                                connected,
                                ui_lang::text(
                                    "Kısayol tuşuyla Windows servisi başlatıldı.".to_string(),
                                    "The Windows service was started with your hotkey.",
                                ),
                            ),
                            ToggleAction::StartInstant => (
                                None,
                                connected,
                                ui_lang::text(
                                    format!("Kısayol tuşuyla bağlanıldı ({label})."),
                                    format!("Connected with your hotkey ({label})."),
                                ),
                            ),
                            ToggleAction::ServiceMissing => return,
                        };
                        if let Some((level, message)) = log {
                            st.push_log(&app_handle, level, "Kısayol", message);
                        }
                        notify_if_allowed(&st, "disconnect", title, body);
                    });
                },
            );
            if let Some(st) = app.try_state::<AppState>() {
                if let Some(err) = hk_status.error {
                    st.push_log(app.handle(), "warn", "Kısayol", err);
                } else if hk_status.registered {
                    st.push_log(
                        app.handle(),
                        "info",
                        "Kısayol",
                        format!("Global kısayol aktif: {}", hk_status.shortcut),
                    );
                }
            }

            if let Some(ref bounds) = saved.window_bounds {
                if let Some(win) = app.get_webview_window("main") {
                    restore_window_bounds(&win, bounds);
                }
            }

            if cli_updated {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.unminimize();
                    let _ = win.set_focus();
                }
            } else if cli_minimized || saved.start_minimized_to_tray {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.hide();
                }
            }

            let wants_autoconnect = (cli_autoconnect || saved.auto_connect_on_launch) && admin;
            let service_mode = saved.run_mode == "service";
            let app_handle = app.handle().clone();
            let profile_id = saved.selected_profile_id.clone();
            tauri::async_runtime::spawn(async move {
                let svc = tokio::task::spawn_blocking(system::query_service_status)
                    .await
                    .unwrap_or_default();
                let Some(st) = app_handle.try_state::<AppState>() else {
                    return;
                };
                st.service_running.store(svc.running, Ordering::SeqCst);
                if should_autoconnect_at_launch(wants_autoconnect, svc.running, service_mode) {
                    tokio::time::sleep(Duration::from_millis(700)).await;
                    let _ = start_instant_internal(&app_handle, &st, &profile_id, false).await;
                    return;
                }
                if wants_autoconnect {
                    st.push_log(
                        &app_handle,
                        "info",
                        "Motor",
                        if svc.running {
                            format!(
                                "{} Windows servisi çalışıyor; açılışta otomatik bağlanma atlandı.",
                                svc.engine.label()
                            )
                        } else {
                            "Servis modu seçili; açılışta otomatik bağlanma atlandı.".to_string()
                        },
                    );
                }
                if svc.running {
                    rebuild_tray_menu(&app_handle, true, Some(TRAY_SERVICE_LABEL));
                } else if admin {
                    end_leftover_engines_logged(&app_handle, &st).await;
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::Resized(_) | WindowEvent::Moved(_) => {
                schedule_window_bounds_save(window.app_handle().clone());
            }
            WindowEvent::CloseRequested { api, .. } => {
                let is_mini = window
                    .app_handle()
                    .try_state::<AppState>()
                    .map(|s| s.mini_mode.load(Ordering::SeqCst))
                    .unwrap_or(false);
                if !is_mini {
                    if let Some(win) = window.app_handle().get_webview_window("main") {
                        if let Some(bounds) = capture_window_bounds(&win) {
                            persist_window_bounds_now(window.app_handle(), bounds);
                        }
                    }
                }
                let close_behavior = window
                    .app_handle()
                    .try_state::<AppState>()
                    .map(|s| {
                        let guard = s.settings.lock().unwrap();
                        if matches!(guard.close_behavior.as_str(), "tray" | "exit" | "ask") {
                            guard.close_behavior.clone()
                        } else if guard.minimize_to_tray {
                            "tray".into()
                        } else {
                            "exit".into()
                        }
                    })
                    .unwrap_or_else(|| "tray".into());

                if close_behavior == "tray" {
                    api.prevent_close();
                    let _ = window.hide();
                    if let Some(st) = window.app_handle().try_state::<AppState>() {
                        st.push_log(
                            window.app_handle(),
                            "info",
                            "Tepsi",
                            "Uygulama sistem tepsisine küçültüldü. Tamamen kapatmak için sağ tık > Durdur ve Çıkış.",
                        );
                    }
                } else if close_behavior == "ask" {
                    api.prevent_close();
                    let _ = window.show();
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                    let _ = window.app_handle().emit("close-requested", ());
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            get_profiles,
            get_dns_presets_cmd,
            get_settings,
            update_settings,
            export_settings_json,
            import_settings_json,
            reset_settings_to_default,
            send_test_notification,
            save_custom_profile,
            delete_custom_profile,
            preview_command,
            get_status,
            start_instant,
            stop_instant,
            install_service,
            start_service,
            stop_service,
            remove_service,
            apply_settings_to_connection,
            set_autostart_enabled,
            get_logs,
            clear_logs,
            relaunch_as_admin,
            quit_app,
            test_connection,
            probe_health_silent,
            run_auto_profile_test,
            cancel_auto_profile_test,
            get_network_adapters,
            apply_adapter_dns,
            reset_adapter_dns,
            flush_dns,
            get_doh_status,
            apply_adapter_dns_doh,
            disable_adapter_doh,
            run_dns_benchmark,
            detect_isp,
            get_diagnostics,
            get_defender_exclusion_status,
            set_defender_exclusion,
            emergency_network_recovery,
            fetch_github_releases,
            check_for_updates,
            download_and_install_update,
            open_external_url,
            get_bug_report_suggestion,
            prepare_bug_report,
            open_bug_report_issue,
            get_active_network,
            fetch_remote_blacklist,
            run_manual_failover,
            run_discord_repair,
            set_mini_mode,
            set_always_on_top,
            get_browser_quic_status,
            set_browser_quic_policy,
            set_all_browsers_quic_policy,
            run_discord_voice_check,
        ])
        .build(tauri::generate_context!())
        .expect("Tauri uygulaması başlatılamadı");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            hotkey::shutdown_hotkey_listener();
            if let Some(tray) = app_handle.tray_by_id(TRAY_ID) {
                let _ = tray.set_visible(false);
            }
            let _ = app_handle.remove_tray_by_id(TRAY_ID);
            if let Some(st) = app_handle.try_state::<AppState>() {
                tauri::async_runtime::block_on(async {
                    let _ = stop_instant_internal(app_handle, &st, true).await;
                });
            }
            single_instance::release();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn toggle_disconnects_what_runs_and_connects_in_the_selected_mode() {
        use ToggleAction::*;
        // (instant running, service running, service installed, service mode)
        assert_eq!(toggle_action(true, false, false, false), StopInstant);
        assert_eq!(toggle_action(true, false, true, true), StopInstant);
        assert_eq!(toggle_action(false, true, true, true), StopService);
        assert_eq!(toggle_action(false, true, true, false), StopService, "never swaps in Instant Mode");
        assert_eq!(toggle_action(false, false, true, true), StartService);
        assert_eq!(toggle_action(false, false, false, true), ServiceMissing);
        assert_eq!(toggle_action(false, false, true, false), StartInstant);
        assert_eq!(toggle_action(false, false, false, false), StartInstant);
    }

    #[test]
    fn launch_autoconnect_leaves_the_service_alone() {
        assert!(should_autoconnect_at_launch(true, false, false));
        assert!(!should_autoconnect_at_launch(true, true, false), "running service");
        assert!(!should_autoconnect_at_launch(true, false, true), "service mode, service stopped");
        assert!(!should_autoconnect_at_launch(false, false, false));
    }

    #[test]
    fn discord_repair_tries_existing_profiles_and_ends_with_zapret() {
        let builtin = get_builtin_profiles();
        let engines: Vec<engine::EngineKind> = discord_repair_order()
            .iter()
            .map(|id| {
                builtin
                    .iter()
                    .find(|p| p.id == *id)
                    .unwrap_or_else(|| panic!("unknown profile {id}"))
                    .engine
            })
            .collect();
        let first_zapret = engines
            .iter()
            .position(|e| *e != engine::EngineKind::Goodbyedpi)
            .expect("no zapret profile in the repair order");
        assert!(first_zapret > 0);
        assert!(engines[first_zapret..].iter().all(|e| *e == engine::EngineKind::Zapret));
    }

    #[test]
    fn test_backup_import_sanitizes_and_validates() {
        let mut s = AppSettings::default();
        s.theme = "light".into();
        s.blacklist_domains = vec![
            "https://Discord.com/channels".into(),
            "discord.com".into(),
            "not a valid domain!!".into(),
        ];
        s.hotkey_shortcut = "invalid".into();
        s.trigger_processes = vec!["Discord".into(), "bad;cmd.exe".into()];
        s.pause_action = "invalid_action".into();
        s.failover_interval_minutes = 0;
        s.blacklist_remote_url = "http://localhost/list.txt".into();
        let envelope = SettingsBackupEnvelope {
            format: "peepdpi-backup-v1".into(),
            app_version: "1.0.8".into(),
            exported_at: "2026-12-06T19:00:00Z".into(),
            settings: s,
        };
        let raw = serde_json::to_string(&envelope).unwrap();
        let parsed = parse_and_sanitize_settings_backup(&raw, None).unwrap();
        assert_eq!(parsed.theme, "light");
        assert_eq!(parsed.blacklist_domains, vec!["discord.com".to_string()]);
        assert_eq!(parsed.hotkey_shortcut, "Ctrl+Alt+P");
        assert_eq!(parsed.trigger_processes, vec!["discord.exe".to_string()]);
        assert_eq!(parsed.pause_action, "stop");
        assert_eq!(parsed.failover_interval_minutes, 5);
        assert!(parsed.blacklist_remote_url.is_empty());
        assert!(parsed.onboarding_completed);
    }

    #[test]
    fn test_backup_import_rejects_shell_injection_in_custom_profile() {
        let mut s = AppSettings::default();
        s.custom_profiles.push(CustomProfile {
            id: "bad".into(),
            name: "Bad".into(),
            short_label: "Bad".into(),
            description: "".into(),
            args: "-5 && calc.exe".into(),
            uses_dns_redir: true,
        });
        let raw = serde_json::to_string(&s).unwrap();
        assert!(parse_and_sanitize_settings_backup(&raw, None).is_err());
    }
}

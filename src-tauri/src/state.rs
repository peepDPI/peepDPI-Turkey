use crate::models::{AppSettings, LogEntry, WindowBounds};
use crate::profiles::load_settings;
use chrono::Local;
use std::collections::VecDeque;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};
use tokio::process::Child;

const MAX_LOGS: usize = 500;

#[derive(Default)]
pub struct AutomationRuntime {
    pub current_network_name: Option<String>,
    pub last_applied_network: Option<String>,
    pub paused_by_process: Option<String>,
    pub pause_saved_profile: Option<String>,
    pub pause_saved_blacklist: Option<bool>,
    pub triggered_by_process: Option<String>,
    pub saved_normal_bounds: Option<WindowBounds>,
}

pub struct InstantProcessState {
    pub child: Option<Child>,
    /// GoodbyeDPI redirecting DNS next to a zapret engine; killed when dropped.
    pub dns_companion: Option<Child>,
    pub pid: Option<u32>,
    pub active_profile_id: Option<String>,
    pub active_command: Option<String>,
    /// `engine::settings_key` of the running connection.
    pub applied_settings_key: Option<String>,
    pub started_at: Option<i64>,
    pub desired_running: bool,
    pub desired_profile_id: Option<String>,
    pub watchdog_restarts: u32,
}

impl Default for InstantProcessState {
    fn default() -> Self {
        Self {
            child: None,
            dns_companion: None,
            pid: None,
            active_profile_id: None,
            active_command: None,
            applied_settings_key: None,
            started_at: None,
            desired_running: false,
            desired_profile_id: None,
            watchdog_restarts: 0,
        }
    }
}

pub struct AppState {
    pub process: tokio::sync::Mutex<InstantProcessState>,
    pub settings: Mutex<AppSettings>,
    pub automation: Mutex<AutomationRuntime>,
    pub mini_mode: AtomicBool,
    pub logs: Mutex<VecDeque<LogEntry>>,
    pub next_log_id: Mutex<u64>,
    pub testing: Arc<AtomicBool>,
    pub cancel_test: Arc<AtomicBool>,
    /// Whether the Windows service ran when it was last queried (see `build_status`).
    pub service_running: AtomicBool,
    pub is_admin: bool,
    pub arch: &'static str,
    /// Engine whose WinDivert driver build was loaded last (see engine::prepare_driver).
    pub last_engine: Mutex<Option<crate::engine::EngineKind>>,
}

impl AppState {
    pub fn new(is_admin: bool, arch: &'static str) -> Self {
        Self {
            process: tokio::sync::Mutex::new(InstantProcessState::default()),
            settings: Mutex::new(load_settings()),
            automation: Mutex::new(AutomationRuntime::default()),
            mini_mode: AtomicBool::new(false),
            logs: Mutex::new(VecDeque::with_capacity(MAX_LOGS)),
            next_log_id: Mutex::new(1),
            testing: Arc::new(AtomicBool::new(false)),
            cancel_test: Arc::new(AtomicBool::new(false)),
            service_running: AtomicBool::new(false),
            is_admin,
            arch,
            last_engine: Mutex::new(None),
        }
    }

    pub fn push_log(&self, app: &AppHandle, level: &str, source: &str, message: impl Into<String>) {
        let id = {
            let mut guard = self.next_log_id.lock().unwrap();
            let current = *guard;
            *guard += 1;
            current
        };

        let entry = LogEntry {
            id,
            timestamp: Local::now().format("%H:%M:%S").to_string(),
            level: level.to_string(),
            source: source.to_string(),
            message: message.into(),
        };

        {
            let mut logs = self.logs.lock().unwrap();
            if logs.len() >= MAX_LOGS {
                logs.pop_front();
            }
            logs.push_back(entry.clone());
        }

        let _ = app.emit("log-entry", &entry);
    }

    pub fn snapshot_logs(&self) -> Vec<LogEntry> {
        self.logs.lock().unwrap().iter().cloned().collect()
    }

    pub fn clear_logs(&self) {
        self.logs.lock().unwrap().clear();
    }
}

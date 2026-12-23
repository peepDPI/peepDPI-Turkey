use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub short_label: String,
    pub description: String,
    pub base_args: Vec<String>,
    pub uses_dns_redir: bool,
    pub has_ttl: bool,
    pub is_aggressive: bool,
    pub recommended: bool,
    #[serde(default)]
    pub is_custom: bool,
    pub tags: Vec<String>,
    pub note: String,
    #[serde(default)]
    pub engine: crate::engine::EngineKind,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomProfile {
    pub id: String,
    pub name: String,
    pub short_label: String,
    pub description: String,
    pub args: String,
    pub uses_dns_redir: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DnsPreset {
    pub id: String,
    pub name: String,
    pub ipv4: String,
    pub ipv4_port: u16,
    pub ipv6: String,
    pub ipv6_port: u16,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomDnsConfig {
    pub ipv4: String,
    pub ipv4_port: u16,
    pub ipv6: String,
    pub ipv6_port: u16,
}

impl Default for CustomDnsConfig {
    fn default() -> Self {
        Self {
            ipv4: "77.88.8.8".to_string(),
            ipv4_port: 1253,
            ipv6: "2a02:6b8::feed:0ff".to_string(),
            ipv6_port: 1253,
        }
    }
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_language() -> String {
    if cfg!(feature = "global") {
        "en".to_string()
    } else {
        "system".to_string()
    }
}

fn default_true() -> bool {
    true
}

fn default_hotkey_shortcut() -> String {
    "Ctrl+Alt+P".to_string()
}

fn default_pause_action() -> String {
    "stop".to_string()
}

fn default_failover_interval() -> u32 {
    5
}

fn default_close_behavior() -> String {
    "tray".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct NetworkProfileRule {
    pub id: String,
    pub network_name: String,
    pub action: String, // "profile" | "stop"
    pub profile_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WindowBounds {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    #[serde(default)]
    pub maximized: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsBackupEnvelope {
    pub format: String,
    pub app_version: String,
    pub exported_at: String,
    pub settings: AppSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub selected_profile_id: String,
    pub dns_preset_id: String,
    pub custom_dns: CustomDnsConfig,
    pub force_dns_redir: Option<bool>,
    pub run_mode: String, // "instant" | "service"
    pub minimize_to_tray: bool,
    pub test_url: String,
    #[serde(default = "default_theme")]
    pub theme: String, // "dark" | "light" | "system"
    #[serde(default = "default_language")]
    pub language: String, // "system" | "tr" | "en"
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default)]
    pub blacklist_enabled: bool,
    #[serde(default)]
    pub blacklist_domains: Vec<String>,
    #[serde(default)]
    pub custom_profiles: Vec<CustomProfile>,
    #[serde(default)]
    pub auto_connect_on_launch: bool,
    #[serde(default)]
    pub start_minimized_to_tray: bool,
    #[serde(default = "default_true")]
    pub watchdog_enabled: bool,
    #[serde(default = "default_true")]
    pub auto_recover_network: bool,
    #[serde(default)]
    pub onboarding_completed: bool,
    #[serde(default = "default_true")]
    pub hotkey_enabled: bool,
    #[serde(default = "default_hotkey_shortcut")]
    pub hotkey_shortcut: String,
    #[serde(default = "default_true")]
    pub notifications_enabled: bool,
    #[serde(default = "default_true")]
    pub notify_on_watchdog: bool,
    #[serde(default = "default_true")]
    pub notify_on_disconnect: bool,
    #[serde(default = "default_true")]
    pub notify_on_update: bool,
    #[serde(default)]
    pub window_bounds: Option<WindowBounds>,
    #[serde(default)]
    pub network_rules_enabled: bool,
    #[serde(default)]
    pub network_rules: Vec<NetworkProfileRule>,
    #[serde(default)]
    pub process_watcher_enabled: bool,
    #[serde(default)]
    pub trigger_processes: Vec<String>,
    #[serde(default)]
    pub trigger_auto_stop: bool,
    #[serde(default)]
    pub pause_processes: Vec<String>,
    #[serde(default = "default_pause_action")]
    pub pause_action: String, // "stop" | "blacklist"
    #[serde(default)]
    pub failover_enabled: bool,
    #[serde(default)]
    pub failover_profile_ids: Vec<String>,
    #[serde(default = "default_failover_interval")]
    pub failover_interval_minutes: u32,
    #[serde(default)]
    pub blacklist_remote_url: String,
    #[serde(default = "default_true")]
    pub mini_mode_always_on_top: bool,
    #[serde(default = "default_close_behavior")]
    pub close_behavior: String, // "tray" | "exit" | "ask"
    #[serde(default)]
    pub blacklist_auto_sync_hours: u32, // 0 = off, 24 = daily, 168 = weekly
    #[serde(default)]
    pub blacklist_last_synced_at: Option<i64>,
    #[serde(default = "default_true")]
    pub health_monitor_enabled: bool,
    /// Profile peepDPI last installed as the Windows service. Only the backend sets it.
    #[serde(default)]
    pub service_profile_id: Option<String>,
    /// `engine::settings_key` the Windows service was installed with. Kept by the backend.
    #[serde(default)]
    pub service_settings_key: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        let is_global = cfg!(feature = "global");
        Self {
            selected_profile_id: if is_global {
                "global_default".to_string()
            } else {
                "turkey_default".to_string()
            },
            dns_preset_id: if is_global {
                "cloudflare".to_string()
            } else {
                "yandex".to_string()
            },
            custom_dns: CustomDnsConfig::default(),
            force_dns_redir: None,
            run_mode: "instant".to_string(),
            minimize_to_tray: true,
            test_url: "https://discord.com".to_string(),
            theme: "dark".to_string(),
            language: default_language(),
            auto_check_updates: true,
            blacklist_enabled: false,
            blacklist_domains: Vec::new(),
            custom_profiles: Vec::new(),
            auto_connect_on_launch: false,
            start_minimized_to_tray: false,
            watchdog_enabled: true,
            auto_recover_network: true,
            onboarding_completed: false,
            hotkey_enabled: true,
            hotkey_shortcut: default_hotkey_shortcut(),
            notifications_enabled: true,
            notify_on_watchdog: true,
            notify_on_disconnect: true,
            notify_on_update: true,
            window_bounds: None,
            network_rules_enabled: false,
            network_rules: Vec::new(),
            process_watcher_enabled: false,
            trigger_processes: Vec::new(),
            trigger_auto_stop: false,
            pause_processes: Vec::new(),
            pause_action: default_pause_action(),
            failover_enabled: false,
            failover_profile_ids: Vec::new(),
            failover_interval_minutes: default_failover_interval(),
            blacklist_remote_url: String::new(),
            mini_mode_always_on_top: true,
            close_behavior: default_close_behavior(),
            blacklist_auto_sync_hours: 0,
            blacklist_last_synced_at: None,
            health_monitor_enabled: true,
            service_profile_id: None,
            service_settings_key: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    pub id: u64,
    pub timestamp: String,
    pub level: String, // "info" | "success" | "warn" | "error" | "proc"
    pub source: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ServiceStatus {
    pub installed: bool,
    pub running: bool,
    pub state_text: String,
    /// The engine the installed service runs.
    pub engine: crate::engine::EngineKind,
    pub binary_path: Option<String>,
    pub windivert_running: bool,
    pub windivert14_running: bool,
    /// Processes of the running services (a zapret service also runs a DNS service).
    #[serde(skip)]
    pub process_ids: Vec<u32>,
    /// Profile peepDPI last put into the installed service, when it still matches it.
    pub profile_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    pub is_admin: bool,
    pub arch: String,
    pub instant_running: bool,
    pub instant_pid: Option<u32>,
    pub active_profile_id: Option<String>,
    pub active_command: Option<String>,
    pub started_at: Option<i64>,
    pub service: ServiceStatus,
    pub binary_dir: Option<String>,
    pub binaries_ok: bool,
    pub testing: bool,
    pub autostart_enabled: bool,
    pub watchdog_restarts: u32,
    /// The connection still runs with older settings (DNS, site list or profile arguments).
    #[serde(default)]
    pub settings_pending: bool,
    pub hotkey_registered: bool,
    pub hotkey_shortcut: String,
    pub hotkey_error: Option<String>,
    #[serde(default)]
    pub edition: String, // "turkey" | "global"
    #[serde(default)]
    pub current_network_name: Option<String>,
    #[serde(default)]
    pub paused_by_process: Option<String>,
    #[serde(default)]
    pub triggered_by_process: Option<String>,
    #[serde(default)]
    pub mini_mode: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileTestResult {
    pub profile_id: String,
    pub profile_name: String,
    #[serde(default)]
    pub is_custom: bool,
    pub status: String, // "pending" | "testing" | "success" | "failed" | "cancelled"
    pub latency_ms: Option<u64>,
    pub http_status: Option<u16>,
    #[serde(default)]
    pub passed_targets: usize,
    #[serde(default)]
    pub total_targets: usize,
    #[serde(default)]
    pub target_results: Vec<ConnectionProbeResult>,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionProbeResult {
    pub url: String,
    pub ok: bool,
    pub latency_ms: Option<u64>,
    pub http_status: Option<u16>,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkAdapterInfo {
    pub name: String,
    pub interface_description: String,
    pub status: String,
    pub dns_servers: Vec<String>,
    pub is_dhcp_dns: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticCheck {
    pub id: String,
    pub title: String,
    pub status: String, // "ok" | "warn" | "error"
    pub summary: String,
    pub detail: String,
    pub action_hint: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsReport {
    pub checked_at: String,
    pub checks: Vec<DiagnosticCheck>,
    pub detected_antivirus: Vec<String>,
    pub kaspersky_detected: bool,
    pub windivert_processes: Vec<String>,
    pub binary_dir: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseAsset {
    pub name: String,
    pub download_url: String,
    pub size: u64,
    pub download_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubRelease {
    pub tag_name: String,
    pub name: String,
    pub body: String,
    pub published_at: String,
    pub html_url: String,
    pub prerelease: bool,
    pub assets: Vec<ReleaseAsset>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_name: String,
    pub release_notes: String,
    pub published_at: String,
    pub download_url: Option<String>,
    pub asset_name: Option<String>,
    pub asset_size: Option<u64>,
    pub checksum_url: Option<String>,
    pub html_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadProgress {
    pub downloaded: u64,
    pub total: Option<u64>,
    pub percent: f64,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BugReportSuggestion {
    pub category: String,
    pub auto_detected: bool,
    pub detected_issue_summary: String,
    pub suggested_title: String,
    pub suggested_description: String,
    pub error_log_count: usize,
    pub total_log_count: usize,
    pub diagnostics_summary_lines: Vec<String>,
    pub error_log_preview: Vec<String>,
    pub recent_log_preview: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BugReportSubmission {
    pub category: String,
    pub title: String,
    pub description: String,
    pub include_diagnostics: bool,
    pub include_logs: bool,
    pub logs_scope: String, // "errors" | "all"
    #[serde(default)]
    pub language: Option<String>, // "tr" | "en"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BugReportBuildResult {
    pub issue_url: String,
    pub markdown_body: String,
    pub truncated_for_url: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DohProviderInfo {
    pub id: String,
    pub name: String,
    pub primary: String,
    pub secondary: String,
    pub doh_template: String,
    pub tag: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DohServerEntry {
    pub server_address: String,
    pub doh_template: String,
    pub auto_upgrade: bool,
    pub allow_fallback_to_udp: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DohStatus {
    pub supported: bool,
    pub os_build: u32,
    pub configured_servers: Vec<DohServerEntry>,
    pub providers: Vec<DohProviderInfo>,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DefenderExclusionStatus {
    pub available: bool,
    pub binary_dir: Option<String>,
    pub is_excluded: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryStepResult {
    pub id: String,
    pub title: String,
    pub ok: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmergencyRecoveryReport {
    pub all_ok: bool,
    pub steps: Vec<RecoveryStepResult>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DnsBenchmarkEntry {
    pub id: String,
    pub name: String,
    pub ip: String,
    pub port: u16,
    pub secondary_ip: String,
    pub latency_ms: Option<u64>,
    pub reachable: bool,
    pub builtin_preset_id: Option<String>,
    pub doh_provider_id: Option<String>,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IspDetectionResult {
    pub isp: String,
    pub org: String,
    pub asn: String,
    pub country_code: String,
    pub country: String,
    pub matched_key: String,
    pub recommended_profile_id: String,
    pub recommended_profile_name: String,
    pub backup_profile_id: Option<String>,
    /// zapret profile to try when no GoodbyeDPI profile works on this ISP.
    pub zapret_profile_id: Option<String>,
    /// Whether that zapret profile was confirmed on this ISP.
    pub zapret_tested: bool,
    pub reason_tr: String,
    pub reason_en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveNetworkInfo {
    pub network_name: Option<String>,
    pub connection_type: String, // "wifi" | "ethernet" | "unknown"
    pub interface_name: Option<String>,
    pub local_ipv4: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteBlacklistResult {
    pub url: String,
    pub fetched_count: usize,
    pub domains: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordEndpointCheck {
    pub label: String,
    pub url: String,
    pub ok: bool,
    pub latency_ms: Option<u64>,
    pub http_status: Option<u16>,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordRepairReport {
    pub diagnosed_issue: String,
    pub repaired: bool,
    pub applied_profile_id: Option<String>,
    pub applied_profile_name: Option<String>,
    /// Set when the repair found a profile but the installed Windows service still has its old one.
    pub offer_service_update: bool,
    pub actions_taken: Vec<String>,
    pub endpoints: Vec<DiscordEndpointCheck>,
    pub recommendation_tr: String,
    pub recommendation_en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserQuicEntry {
    pub id: String,
    pub name: String,
    pub installed: bool,
    pub quic_disabled: bool,
    pub registry_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserQuicStatus {
    pub browsers: Vec<BrowserQuicEntry>,
    pub any_disabled: bool,
    pub all_installed_disabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceCheckItem {
    pub id: String,
    pub label: String,
    pub ok: bool,
    pub latency_ms: Option<u64>,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordVoiceReport {
    pub checked_at: String,
    pub overall_ok: bool,
    pub checks: Vec<VoiceCheckItem>,
    pub recommendation_tr: String,
    pub recommendation_en: String,
}


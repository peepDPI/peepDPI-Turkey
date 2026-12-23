import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  ActiveNetworkInfo,
  AppSettings,
  AppStatus,
  BrowserQuicStatus,
  BugReportBuildResult,
  BugReportCategory,
  BugReportSubmission,
  BugReportSuggestion,
  ConnectionProbeResult,
  CustomProfile,
  DefenderExclusionStatus,
  DiagnosticsReport,
  DiscordRepairReport,
  DiscordVoiceReport,
  DnsBenchmarkEntry,
  DnsPreset,
  DohStatus,
  EmergencyRecoveryReport,
  GithubRelease,
  IspDetectionResult,
  LogEntry,
  NetworkAdapterInfo,
  Profile,
  ProfileTestResult,
  RemoteBlacklistResult,
  UpdateCheckResult,
  UpdateDownloadProgress,
} from "./types";

export const api = {
  getProfiles: () => invoke<Profile[]>("get_profiles"),
  getDnsPresets: () => invoke<DnsPreset[]>("get_dns_presets_cmd"),
  getSettings: () => invoke<AppSettings>("get_settings"),
  updateSettings: (settings: AppSettings) =>
    invoke<AppSettings>("update_settings", { settings }),
  exportSettingsJson: () => invoke<string>("export_settings_json"),
  importSettingsJson: (jsonText: string) =>
    invoke<AppSettings>("import_settings_json", { jsonText }),
  resetSettingsToDefault: () =>
    invoke<AppSettings>("reset_settings_to_default"),
  sendTestNotification: () => invoke<string>("send_test_notification"),
  saveCustomProfile: (profile: CustomProfile) =>
    invoke<AppSettings>("save_custom_profile", { profile }),
  deleteCustomProfile: (profileId: string) =>
    invoke<AppSettings>("delete_custom_profile", { profileId }),
  previewCommand: (profileId: string) =>
    invoke<string>("preview_command", { profileId }),
  getStatus: () => invoke<AppStatus>("get_status"),

  startInstant: (profileId?: string) =>
    invoke<AppStatus>("start_instant", { profileId: profileId ?? null }),
  stopInstant: () => invoke<AppStatus>("stop_instant"),

  installService: (profileId?: string) =>
    invoke<AppStatus>("install_service", { profileId: profileId ?? null }),
  startService: () => invoke<AppStatus>("start_service"),
  stopService: () => invoke<AppStatus>("stop_service"),
  removeService: () => invoke<AppStatus>("remove_service"),
  applySettingsToConnection: () =>
    invoke<AppStatus>("apply_settings_to_connection"),
  setAutostartEnabled: (enabled: boolean) =>
    invoke<AppStatus>("set_autostart_enabled", { enabled }),

  getLogs: () => invoke<LogEntry[]>("get_logs"),
  clearLogs: () => invoke<void>("clear_logs"),
  relaunchAsAdmin: () => invoke<void>("relaunch_as_admin"),
  quitApp: () => invoke<void>("quit_app"),

  testConnection: (url: string) =>
    invoke<ConnectionProbeResult>("test_connection", { url }),
  probeHealthSilent: (url: string) =>
    invoke<ConnectionProbeResult>("probe_health_silent", { url }),
  runAutoProfileTest: (
    targetUrls: string[],
    includeCustomProfiles = true
  ) =>
    invoke<ProfileTestResult[]>("run_auto_profile_test", {
      targetUrls,
      includeCustomProfiles,
    }),
  cancelAutoProfileTest: () => invoke<void>("cancel_auto_profile_test"),

  getNetworkAdapters: () =>
    invoke<NetworkAdapterInfo[]>("get_network_adapters"),
  applyAdapterDns: (adapterName: string, primary: string, secondary?: string) =>
    invoke<string>("apply_adapter_dns", {
      adapterName,
      primary,
      secondary: secondary || null,
    }),
  resetAdapterDns: (adapterName: string) =>
    invoke<string>("reset_adapter_dns", { adapterName }),
  flushDns: () => invoke<string>("flush_dns"),

  getDohStatus: () => invoke<DohStatus>("get_doh_status"),
  applyAdapterDnsDoh: (
    adapterName: string,
    providerId: string,
    allowFallback = true
  ) =>
    invoke<string>("apply_adapter_dns_doh", {
      adapterName,
      providerId,
      allowFallback,
    }),
  disableAdapterDoh: (providerId?: string | null) =>
    invoke<string>("disable_adapter_doh", { providerId: providerId ?? null }),
  runDnsBenchmark: () => invoke<DnsBenchmarkEntry[]>("run_dns_benchmark"),
  detectIsp: () => invoke<IspDetectionResult>("detect_isp"),

  getDiagnostics: () => invoke<DiagnosticsReport>("get_diagnostics"),
  getDefenderExclusionStatus: () =>
    invoke<DefenderExclusionStatus>("get_defender_exclusion_status"),
  setDefenderExclusion: (add: boolean) =>
    invoke<DefenderExclusionStatus>("set_defender_exclusion", { add }),
  emergencyNetworkRecovery: () =>
    invoke<EmergencyRecoveryReport>("emergency_network_recovery"),

  fetchGithubReleases: () => invoke<GithubRelease[]>("fetch_github_releases"),
  checkForUpdates: () => invoke<UpdateCheckResult>("check_for_updates"),
  downloadAndInstallUpdate: (
    downloadUrl: string,
    assetName: string,
    checksumUrl?: string | null
  ) =>
    invoke<void>("download_and_install_update", {
      downloadUrl,
      assetName,
      checksumUrl: checksumUrl ?? null,
    }),
  openExternalUrl: (url: string) => invoke<void>("open_external_url", { url }),

  getBugReportSuggestion: (
    category?: BugReportCategory,
    language?: "tr" | "en"
  ) =>
    invoke<BugReportSuggestion>("get_bug_report_suggestion", {
      category: category ?? null,
      language: language ?? null,
    }),
  prepareBugReport: (submission: BugReportSubmission) =>
    invoke<BugReportBuildResult>("prepare_bug_report", { submission }),
  openBugReportIssue: (submission: BugReportSubmission) =>
    invoke<BugReportBuildResult>("open_bug_report_issue", { submission }),

  getActiveNetwork: () => invoke<ActiveNetworkInfo>("get_active_network"),
  fetchRemoteBlacklist: (url: string) =>
    invoke<RemoteBlacklistResult>("fetch_remote_blacklist", { url }),
  runManualFailover: () => invoke<string>("run_manual_failover"),
  runDiscordRepair: (autoFix: boolean) =>
    invoke<DiscordRepairReport>("run_discord_repair", { autoFix }),
  setMiniMode: (enabled: boolean, alwaysOnTop?: boolean) =>
    invoke<boolean>("set_mini_mode", {
      enabled,
      alwaysOnTop: alwaysOnTop ?? null,
    }),
  setAlwaysOnTop: (enabled: boolean) =>
    invoke<boolean>("set_always_on_top", { enabled }),
  getBrowserQuicStatus: () =>
    invoke<BrowserQuicStatus>("get_browser_quic_status"),
  setBrowserQuicPolicy: (browserId: string, disableQuic: boolean) =>
    invoke<BrowserQuicStatus>("set_browser_quic_policy", {
      browserId,
      disableQuic,
    }),
  setAllBrowsersQuicPolicy: (disableQuic: boolean) =>
    invoke<BrowserQuicStatus>("set_all_browsers_quic_policy", { disableQuic }),
  runDiscordVoiceCheck: () =>
    invoke<DiscordVoiceReport>("run_discord_voice_check"),

  onLogEntry: (cb: (entry: LogEntry) => void): Promise<UnlistenFn> =>
    listen<LogEntry>("log-entry", (e) => cb(e.payload)),
  onStatusChanged: (cb: (status: AppStatus) => void): Promise<UnlistenFn> =>
    listen<AppStatus>("status-changed", (e) => cb(e.payload)),
  onSettingsChanged: (
    cb: (settings: AppSettings) => void
  ): Promise<UnlistenFn> =>
    listen<AppSettings>("settings-changed", (e) => cb(e.payload)),
  onAutoTestProgress: (
    cb: (results: ProfileTestResult[]) => void
  ): Promise<UnlistenFn> =>
    listen<ProfileTestResult[]>("auto-test-progress", (e) => cb(e.payload)),
  onUpdateDownloadProgress: (
    cb: (progress: UpdateDownloadProgress) => void
  ): Promise<UnlistenFn> =>
    listen<UpdateDownloadProgress>("update-download-progress", (e) =>
      cb(e.payload)
    ),
  onCloseRequested: (cb: () => void): Promise<UnlistenFn> =>
    listen("close-requested", () => cb()),
};

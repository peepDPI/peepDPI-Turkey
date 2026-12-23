export type TabId =
  | "dashboard"
  | "profiles"
  | "autotest"
  | "adapter-dns"
  | "diagnostics"
  | "changelog"
  | "bug-report"
  | "settings";

export type ThemeMode = "dark" | "light" | "system";
export type LanguageMode = "system" | "tr" | "en";
export type CloseBehavior = "tray" | "exit" | "ask";

export interface Profile {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  baseArgs: string[];
  usesDnsRedir: boolean;
  hasTtl: boolean;
  isAggressive: boolean;
  recommended: boolean;
  isCustom: boolean;
  tags: string[];
  note: string;
  engine: "goodbyedpi" | "zapret" | "zapret2";
}

export interface CustomProfile {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  args: string;
  usesDnsRedir: boolean;
}

export interface DnsPreset {
  id: string;
  name: string;
  ipv4: string;
  ipv4Port: number;
  ipv6: string;
  ipv6Port: number;
  note: string;
}

export interface CustomDnsConfig {
  ipv4: string;
  ipv4Port: number;
  ipv6: string;
  ipv6Port: number;
}

export interface NetworkProfileRule {
  id: string;
  networkName: string;
  action: "profile" | "stop";
  profileId: string | null;
}

export interface AppSettings {
  selectedProfileId: string;
  dnsPresetId: string;
  customDns: CustomDnsConfig;
  forceDnsRedir: boolean | null;
  runMode: "instant" | "service";
  minimizeToTray: boolean;
  testUrl: string;
  theme: ThemeMode;
  language?: LanguageMode;
  autoCheckUpdates: boolean;
  blacklistEnabled: boolean;
  blacklistDomains: string[];
  customProfiles: CustomProfile[];
  autoConnectOnLaunch: boolean;
  startMinimizedToTray: boolean;
  watchdogEnabled: boolean;
  autoRecoverNetwork: boolean;
  onboardingCompleted: boolean;
  hotkeyEnabled: boolean;
  hotkeyShortcut: string;
  notificationsEnabled: boolean;
  notifyOnWatchdog: boolean;
  notifyOnDisconnect: boolean;
  notifyOnUpdate: boolean;
  networkRulesEnabled: boolean;
  networkRules: NetworkProfileRule[];
  processWatcherEnabled: boolean;
  triggerProcesses: string[];
  triggerAutoStop: boolean;
  pauseProcesses: string[];
  pauseAction: "stop" | "blacklist";
  failoverEnabled: boolean;
  failoverProfileIds: string[];
  failoverIntervalMinutes: number;
  blacklistRemoteUrl: string;
  miniModeAlwaysOnTop: boolean;
  closeBehavior: CloseBehavior;
  blacklistAutoSyncHours: number;
  blacklistLastSyncedAt: number | null;
  healthMonitorEnabled: boolean;
  /** Set by the backend when it installs the Windows service. */
  serviceProfileId?: string | null;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  level: "info" | "success" | "warn" | "error" | "proc";
  source: string;
  message: string;
}

export interface ServiceStatus {
  installed: boolean;
  running: boolean;
  stateText: string;
  engine: "goodbyedpi" | "zapret" | "zapret2";
  binaryPath: string | null;
  windivertRunning: boolean;
  windivert14Running: boolean;
  profileId: string | null;
}

export interface AppStatus {
  isAdmin: boolean;
  arch: string;
  instantRunning: boolean;
  instantPid: number | null;
  activeProfileId: string | null;
  activeCommand: string | null;
  startedAt: number | null;
  service: ServiceStatus;
  binaryDir: string | null;
  binariesOk: boolean;
  testing: boolean;
  autostartEnabled: boolean;
  watchdogRestarts: number;
  /** The connection still runs with older DNS, site list or profile settings. */
  settingsPending: boolean;
  hotkeyRegistered: boolean;
  hotkeyShortcut: string;
  hotkeyError: string | null;
  edition?: "turkey" | "global";
  currentNetworkName?: string | null;
  pausedByProcess?: string | null;
  triggeredByProcess?: string | null;
  miniMode?: boolean;
}

export interface ProfileTestResult {
  profileId: string;
  profileName: string;
  isCustom: boolean;
  status: "pending" | "testing" | "success" | "failed" | "cancelled";
  latencyMs: number | null;
  httpStatus: number | null;
  passedTargets: number;
  totalTargets: number;
  targetResults: ConnectionProbeResult[];
  detail: string;
}

/** True when a profile opened some, but not all, of the tested sites. */
export function isPartialResult(r: ProfileTestResult): boolean {
  return r.status === "success" && r.passedTargets < r.totalTargets;
}

export interface ConnectionProbeResult {
  url: string;
  ok: boolean;
  latencyMs: number | null;
  httpStatus: number | null;
  detail: string;
}

export interface NetworkAdapterInfo {
  name: string;
  interfaceDescription: string;
  status: string;
  dnsServers: string[];
  isDhcpDns: boolean;
}

export interface DiagnosticCheck {
  id: string;
  title: string;
  status: "ok" | "warn" | "error";
  summary: string;
  detail: string;
  actionHint: string | null;
}

export interface DiagnosticsReport {
  checkedAt: string;
  checks: DiagnosticCheck[];
  detectedAntivirus: string[];
  kasperskyDetected: boolean;
  windivertProcesses: string[];
  binaryDir: string | null;
}

export interface ReleaseAsset {
  name: string;
  downloadUrl: string;
  size: number;
  downloadCount: number;
}

export interface GithubRelease {
  tagName: string;
  name: string;
  body: string;
  publishedAt: string;
  htmlUrl: string;
  prerelease: boolean;
  assets: ReleaseAsset[];
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseName: string;
  releaseNotes: string;
  publishedAt: string;
  downloadUrl: string | null;
  assetName: string | null;
  assetSize: number | null;
  checksumUrl: string | null;
  htmlUrl: string;
}

export interface UpdateDownloadProgress {
  downloaded: number;
  total: number | null;
  percent: number;
  status: string;
}

export type BugReportCategory =
  | "connection"
  | "service"
  | "dns"
  | "driver"
  | "updater"
  | "permission"
  | "ui"
  | "other";

export interface BugReportSuggestion {
  category: BugReportCategory;
  autoDetected: boolean;
  detectedIssueSummary: string;
  suggestedTitle: string;
  suggestedDescription: string;
  errorLogCount: number;
  totalLogCount: number;
  diagnosticsSummaryLines: string[];
  errorLogPreview: string[];
  recentLogPreview: string[];
}

export interface BugReportSubmission {
  category: BugReportCategory;
  title: string;
  description: string;
  includeDiagnostics: boolean;
  includeLogs: boolean;
  logsScope: "errors" | "all";
  language?: "tr" | "en";
}

export interface BugReportBuildResult {
  issueUrl: string;
  markdownBody: string;
  truncatedForUrl: boolean;
}

export interface DohProviderInfo {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  dohTemplate: string;
  tag: string;
}

export interface DohServerEntry {
  serverAddress: string;
  dohTemplate: string;
  autoUpgrade: boolean;
  allowFallbackToUdp: boolean;
}

export interface DohStatus {
  supported: boolean;
  osBuild: number;
  configuredServers: DohServerEntry[];
  providers: DohProviderInfo[];
  note: string;
}

export interface DefenderExclusionStatus {
  available: boolean;
  binaryDir: string | null;
  isExcluded: boolean;
  detail: string;
}

export interface RecoveryStepResult {
  id: string;
  title: string;
  ok: boolean;
  detail: string;
}

export interface EmergencyRecoveryReport {
  allOk: boolean;
  steps: RecoveryStepResult[];
}

export interface DnsBenchmarkEntry {
  id: string;
  name: string;
  ip: string;
  port: number;
  secondaryIp: string;
  latencyMs: number | null;
  reachable: boolean;
  builtinPresetId: string | null;
  dohProviderId: string | null;
  note: string;
}

export interface IspDetectionResult {
  isp: string;
  org: string;
  asn: string;
  countryCode: string;
  country: string;
  matchedKey: string;
  recommendedProfileId: string;
  recommendedProfileName: string;
  backupProfileId: string | null;
  zapretProfileId: string | null;
  zapretTested: boolean;
  reasonTr: string;
  reasonEn: string;
}

export interface ActiveNetworkInfo {
  networkName: string | null;
  connectionType: "wifi" | "ethernet" | "unknown";
  interfaceName: string | null;
  localIpv4: string | null;
}

export interface RemoteBlacklistResult {
  url: string;
  fetchedCount: number;
  domains: string[];
}

export interface DiscordEndpointCheck {
  label: string;
  url: string;
  ok: boolean;
  latencyMs: number | null;
  httpStatus: number | null;
  detail: string;
}

export interface DiscordRepairReport {
  diagnosedIssue: string;
  repaired: boolean;
  appliedProfileId: string | null;
  appliedProfileName: string | null;
  /** Set when the installed Windows service still has its old profile. */
  offerServiceUpdate: boolean;
  actionsTaken: string[];
  endpoints: DiscordEndpointCheck[];
  recommendationTr: string;
  recommendationEn: string;
}

export interface BrowserQuicEntry {
  id: string;
  name: string;
  installed: boolean;
  quicDisabled: boolean;
  registryPath: string;
}

export interface BrowserQuicStatus {
  browsers: BrowserQuicEntry[];
  anyDisabled: boolean;
  allInstalledDisabled: boolean;
}

export interface VoiceCheckItem {
  id: string;
  label: string;
  ok: boolean;
  latencyMs: number | null;
  detail: string;
}

export interface DiscordVoiceReport {
  checkedAt: string;
  overallOk: boolean;
  checks: VoiceCheckItem[];
  recommendationTr: string;
  recommendationEn: string;
}

export interface HealthSample {
  timestamp: number;
  ok: boolean;
  latencyMs: number | null;
}

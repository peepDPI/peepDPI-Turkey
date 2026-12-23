import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { CheckCircle2, Download, Sparkles, X, XCircle } from "lucide-react";
import { api } from "./api";
import { AdapterDnsView } from "./components/AdapterDnsView";
import { AutoTestView } from "./components/AutoTestView";
import { BugReportView } from "./components/BugReportView";
import { ChangelogView } from "./components/ChangelogView";
import { DashboardView } from "./components/DashboardView";
import { DiagnosticsLogsView } from "./components/DiagnosticsLogsView";
import { MiniWidgetView } from "./components/MiniWidgetView";
import { OnboardingModal } from "./components/OnboardingModal";
import { ProfilesView } from "./components/ProfilesView";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { Titlebar } from "./components/Titlebar";
import { IS_GLOBAL_EDITION } from "./changelog";
import {
  LanguageProvider,
  localizeBackendError,
  localizeBackendMessage,
  localizeDohStatus,
  localizeProfile,
  resolveLanguage,
} from "./i18n";
import type {
  ActiveNetworkInfo,
  AppSettings,
  AppStatus,
  BrowserQuicStatus,
  CloseBehavior,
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
  HealthSample,
  IspDetectionResult,
  LanguageMode,
  LogEntry,
  NetworkAdapterInfo,
  Profile,
  ProfileTestResult,
  TabId,
  ThemeMode,
  UpdateCheckResult,
  UpdateDownloadProgress,
} from "./types";
import { isPartialResult } from "./types";

const DEFAULT_SETTINGS: AppSettings = {
  selectedProfileId: IS_GLOBAL_EDITION ? "global_default" : "turkey_default",
  dnsPresetId: IS_GLOBAL_EDITION ? "cloudflare" : "yandex",
  customDns: {
    ipv4: "77.88.8.8",
    ipv4Port: 1253,
    ipv6: "2a02:6b8::feed:0ff",
    ipv6Port: 1253,
  },
  forceDnsRedir: null,
  runMode: "instant",
  minimizeToTray: true,
  testUrl: "https://discord.com",
  theme: "dark",
  language: IS_GLOBAL_EDITION ? "en" : "system",
  autoCheckUpdates: true,
  blacklistEnabled: false,
  blacklistDomains: [],
  customProfiles: [],
  autoConnectOnLaunch: false,
  startMinimizedToTray: false,
  watchdogEnabled: true,
  autoRecoverNetwork: true,
  onboardingCompleted: true,
  hotkeyEnabled: true,
  hotkeyShortcut: "Ctrl+Alt+P",
  notificationsEnabled: true,
  notifyOnWatchdog: true,
  notifyOnDisconnect: true,
  notifyOnUpdate: true,
  networkRulesEnabled: false,
  networkRules: [],
  processWatcherEnabled: false,
  triggerProcesses: [],
  triggerAutoStop: false,
  pauseProcesses: [],
  pauseAction: "stop",
  failoverEnabled: false,
  failoverProfileIds: [],
  failoverIntervalMinutes: 5,
  blacklistRemoteUrl: "",
  miniModeAlwaysOnTop: true,
  closeBehavior: "tray",
  blacklistAutoSyncHours: 0,
  blacklistLastSyncedAt: null,
  healthMonitorEnabled: true,
};

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function loadDailyActiveSeconds(): number {
  try {
    const raw = localStorage.getItem("peepdpi_daily_active_v1");
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; seconds?: number };
    if (parsed.date === getTodayKey() && typeof parsed.seconds === "number") {
      return Math.max(0, Math.floor(parsed.seconds));
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

interface Toast {
  id: number;
  kind: "success" | "error";
  message: string;
}

function mergeSettings(raw: Partial<AppSettings>): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    theme: (raw.theme as ThemeMode) || "dark",
    language:
      raw.language === "tr" || raw.language === "en" || raw.language === "system"
        ? (raw.language as LanguageMode)
        : IS_GLOBAL_EDITION
        ? "en"
        : "system",
    autoCheckUpdates:
      typeof raw.autoCheckUpdates === "boolean" ? raw.autoCheckUpdates : true,
    blacklistEnabled: Boolean(raw.blacklistEnabled),
    blacklistDomains: Array.isArray(raw.blacklistDomains)
      ? raw.blacklistDomains
      : [],
    customProfiles: Array.isArray(raw.customProfiles) ? raw.customProfiles : [],
    autoConnectOnLaunch: Boolean(raw.autoConnectOnLaunch),
    startMinimizedToTray: Boolean(raw.startMinimizedToTray),
    watchdogEnabled:
      typeof raw.watchdogEnabled === "boolean" ? raw.watchdogEnabled : true,
    autoRecoverNetwork:
      typeof raw.autoRecoverNetwork === "boolean"
        ? raw.autoRecoverNetwork
        : true,
    onboardingCompleted:
      typeof raw.onboardingCompleted === "boolean"
        ? raw.onboardingCompleted
        : false,
    hotkeyEnabled:
      typeof raw.hotkeyEnabled === "boolean" ? raw.hotkeyEnabled : true,
    hotkeyShortcut:
      typeof raw.hotkeyShortcut === "string" && raw.hotkeyShortcut.trim()
        ? raw.hotkeyShortcut
        : "Ctrl+Alt+P",
    notificationsEnabled:
      typeof raw.notificationsEnabled === "boolean"
        ? raw.notificationsEnabled
        : true,
    notifyOnWatchdog:
      typeof raw.notifyOnWatchdog === "boolean" ? raw.notifyOnWatchdog : true,
    notifyOnDisconnect:
      typeof raw.notifyOnDisconnect === "boolean"
        ? raw.notifyOnDisconnect
        : true,
    notifyOnUpdate:
      typeof raw.notifyOnUpdate === "boolean" ? raw.notifyOnUpdate : true,
    networkRulesEnabled: Boolean(raw.networkRulesEnabled),
    networkRules: Array.isArray(raw.networkRules) ? raw.networkRules : [],
    processWatcherEnabled: Boolean(raw.processWatcherEnabled),
    triggerProcesses: Array.isArray(raw.triggerProcesses)
      ? raw.triggerProcesses
      : [],
    triggerAutoStop: Boolean(raw.triggerAutoStop),
    pauseProcesses: Array.isArray(raw.pauseProcesses) ? raw.pauseProcesses : [],
    pauseAction: raw.pauseAction === "blacklist" ? "blacklist" : "stop",
    failoverEnabled: Boolean(raw.failoverEnabled),
    failoverProfileIds: Array.isArray(raw.failoverProfileIds)
      ? raw.failoverProfileIds
      : [],
    failoverIntervalMinutes:
      typeof raw.failoverIntervalMinutes === "number" &&
      raw.failoverIntervalMinutes >= 1
        ? Math.min(120, Math.round(raw.failoverIntervalMinutes))
        : 5,
    blacklistRemoteUrl:
      typeof raw.blacklistRemoteUrl === "string" ? raw.blacklistRemoteUrl : "",
    miniModeAlwaysOnTop:
      typeof raw.miniModeAlwaysOnTop === "boolean"
        ? raw.miniModeAlwaysOnTop
        : true,
    closeBehavior: (raw.closeBehavior === "tray" ||
    raw.closeBehavior === "exit" ||
    raw.closeBehavior === "ask"
      ? raw.closeBehavior
      : raw.minimizeToTray === false
      ? "exit"
      : "tray") as CloseBehavior,
    blacklistAutoSyncHours:
      raw.blacklistAutoSyncHours === 24 || raw.blacklistAutoSyncHours === 168
        ? raw.blacklistAutoSyncHours
        : 0,
    blacklistLastSyncedAt:
      typeof raw.blacklistLastSyncedAt === "number"
        ? raw.blacklistLastSyncedAt
        : null,
    healthMonitorEnabled:
      typeof raw.healthMonitorEnabled === "boolean"
        ? raw.healthMonitorEnabled
        : true,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [dnsPresets, setDnsPresets] = useState<DnsPreset[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [commandPreview, setCommandPreview] = useState("goodbyedpi.exe ...");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const [probeResult, setProbeResult] = useState<ConnectionProbeResult | null>(
    null
  );
  const [probing, setProbing] = useState(false);
  const [testResults, setTestResults] = useState<ProfileTestResult[]>([]);
  const [testing, setTesting] = useState(false);

  const [adapters, setAdapters] = useState<NetworkAdapterInfo[]>([]);
  const [adaptersLoading, setAdaptersLoading] = useState(false);
  const [dohStatus, setDohStatus] = useState<DohStatus | null>(null);
  const [dnsBenchResults, setDnsBenchResults] = useState<DnsBenchmarkEntry[]>(
    []
  );
  const [dnsBenchLoading, setDnsBenchLoading] = useState(false);
  const [ispResult, setIspResult] = useState<IspDetectionResult | null>(null);
  const [detectingIsp, setDetectingIsp] = useState(false);

  const [diagnostics, setDiagnostics] = useState<DiagnosticsReport | null>(
    null
  );
  const [diagLoading, setDiagLoading] = useState(false);
  const [defenderStatus, setDefenderStatus] =
    useState<DefenderExclusionStatus | null>(null);
  const [defenderBusy, setDefenderBusy] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryReport, setRecoveryReport] =
    useState<EmergencyRecoveryReport | null>(null);

  // v1.0.8 state
  const [miniMode, setMiniMode] = useState(false);
  const [activeNetwork, setActiveNetwork] = useState<ActiveNetworkInfo | null>(
    null
  );
  const [refreshingNetwork, setRefreshingNetwork] = useState(false);
  const [failoverBusy, setFailoverBusy] = useState(false);
  const [discordRepairBusy, setDiscordRepairBusy] = useState(false);
  const [discordRepairReport, setDiscordRepairReport] =
    useState<DiscordRepairReport | null>(null);

  // v1.0.9 state
  const [browserQuicStatus, setBrowserQuicStatus] =
    useState<BrowserQuicStatus | null>(null);
  const [quicBusy, setQuicBusy] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceReport, setVoiceReport] = useState<DiscordVoiceReport | null>(
    null
  );
  const [healthSamples, setHealthSamples] = useState<HealthSample[]>([]);
  const [healthSampling, setHealthSampling] = useState(false);
  const healthBusyRef = useRef(false);
  const [dailyActiveSeconds, setDailyActiveSeconds] = useState<number>(() =>
    loadDailyActiveSeconds()
  );
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [rememberCloseChoice, setRememberCloseChoice] = useState(false);

  const [showOnboarding, setShowOnboarding] = useState(false);

  // GitHub Releases & Updater state
  const [releases, setReleases] = useState<GithubRelease[]>([]);
  const [releasesLoading, setReleasesLoading] = useState(false);
  const [releasesError, setReleasesError] = useState<string | null>(null);
  const [updateCheck, setUpdateCheck] = useState<UpdateCheckResult | null>(
    null
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);
  const [downloadProgress, setDownloadProgress] =
    useState<UpdateDownloadProgress | null>(null);
  const [dismissedUpdateBanner, setDismissedUpdateBanner] = useState(false);

  const [toast, setToast] = useState<Toast | null>(null);
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const resolvedTheme: "dark" | "light" =
    settings.theme === "system"
      ? systemPrefersDark
        ? "dark"
        : "light"
      : settings.theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [resolvedTheme]);

  const resolvedLang = resolveLanguage(
    settings.language,
    status?.edition || (IS_GLOBAL_EDITION ? "global" : "turkey")
  );

  // Also decides how CSS uppercases text: "i" becomes "İ" under lang="tr".
  useEffect(() => {
    document.documentElement.lang = resolvedLang;
  }, [resolvedLang]);

  const tr = useCallback(
    (turkish: string, english: string) =>
      resolvedLang === "en" ? english : turkish,
    [resolvedLang]
  );

  // Errors from the backend are Turkish; they are translated here for every caller.
  const showToast = useCallback(
    (kind: "success" | "error", message: string) => {
      const id = Date.now();
      setToast({
        id,
        kind,
        message: kind === "error" ? localizeBackendError(message, resolvedLang) : message,
      });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4200);
    },
    [resolvedLang]
  );

  const refreshStatus = useCallback(async () => {
    try {
      const st = await api.getStatus();
      setStatus(st);
      setTesting(st.testing);
      if (typeof st.miniMode === "boolean") {
        setMiniMode(st.miniMode);
      }
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  const refreshActiveNetwork = useCallback(async () => {
    setRefreshingNetwork(true);
    try {
      const info = await api.getActiveNetwork();
      setActiveNetwork(info);
    } catch {
      // ignore transient detection error
    } finally {
      setRefreshingNetwork(false);
    }
  }, []);

  const refreshProfiles = useCallback(async (selectedId?: string) => {
    try {
      const pList = await api.getProfiles();
      setProfiles(pList);
      if (selectedId) {
        const preview = await api.previewCommand(selectedId);
        setCommandPreview(preview);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshAdapters = useCallback(async () => {
    setAdaptersLoading(true);
    try {
      const [list, doh] = await Promise.all([
        api.getNetworkAdapters(),
        api.getDohStatus().catch(() => null),
      ]);
      setAdapters(list);
      if (doh) setDohStatus(doh);
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setAdaptersLoading(false);
    }
  }, [showToast]);

  const refreshDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const [rep, def, quic] = await Promise.all([
        api.getDiagnostics(),
        api.getDefenderExclusionStatus().catch(() => null),
        api.getBrowserQuicStatus().catch(() => null),
      ]);
      setDiagnostics(rep);
      if (def) setDefenderStatus(def);
      if (quic) setBrowserQuicStatus(quic);
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setDiagLoading(false);
    }
  }, [showToast]);

  const refreshQuicStatus = useCallback(async () => {
    setQuicBusy(true);
    try {
      const quic = await api.getBrowserQuicStatus();
      setBrowserQuicStatus(quic);
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setQuicBusy(false);
    }
  }, [showToast]);

  const refreshReleases = useCallback(async () => {
    setReleasesLoading(true);
    setReleasesError(null);
    try {
      const list = await api.fetchGithubReleases();
      setReleases(list);
    } catch (e) {
      setReleasesError(String(e));
    } finally {
      setReleasesLoading(false);
    }
  }, []);

  const handleCheckUpdates = useCallback(
    async (silent = false) => {
      setCheckingUpdate(true);
      try {
        const res = await api.checkForUpdates();
        setUpdateCheck(res);
        if (res.updateAvailable) {
          setDismissedUpdateBanner(false);
          if (!silent) {
            showToast(
              "success",
              tr(
                `Yeni sürüm bulundu: ${res.latestVersion}`,
                `New release found: ${res.latestVersion}`
              )
            );
          }
        } else if (!silent) {
          showToast(
            "success",
            tr(
              `peepDPI güncel (${res.currentVersion}).`,
              `peepDPI is up to date (${res.currentVersion}).`
            )
          );
        }
      } catch (e) {
        if (!silent) {
          showToast("error", String(e));
        }
      } finally {
        setCheckingUpdate(false);
      }
    },
    [showToast, tr]
  );

  const handleInstallUpdate = useCallback(
    async (
      downloadUrl: string,
      assetName: string,
      checksumUrl?: string | null
    ) => {
      setDownloadingUpdate(true);
      setDownloadProgress({
        downloaded: 0,
        total: null,
        percent: 0,
        status: tr("Bağlanılıyor...", "Connecting..."),
      });
      try {
        await api.downloadAndInstallUpdate(
          downloadUrl,
          assetName,
          checksumUrl
        );
      } catch (e) {
        showToast("error", String(e));
        setDownloadingUpdate(false);
        setDownloadProgress(null);
      }
    },
    [showToast, tr]
  );

  const handleOpenExternal = useCallback(
    async (url: string) => {
      try {
        await api.openExternalUrl(url);
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [showToast]
  );

  // Initial load + event subscriptions
  useEffect(() => {
    let unlistenLog: (() => void) | undefined;
    let unlistenStatus: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;
    let unlistenTest: (() => void) | undefined;
    let unlistenUpdate: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;

    (async () => {
      let autoCheck = true;
      try {
        const [pList, dList, savedSettings, st, initialLogs] =
          await Promise.all([
            api.getProfiles(),
            api.getDnsPresets(),
            api.getSettings(),
            api.getStatus(),
            api.getLogs(),
          ]);
        setProfiles(pList);
        setDnsPresets(dList);
        const merged = mergeSettings(savedSettings);
        setSettings(merged);
        autoCheck = merged.autoCheckUpdates;
        if (!merged.onboardingCompleted) {
          setShowOnboarding(true);
        }
        setStatus(st);
        setLogs(initialLogs);

        const preview = await api.previewCommand(merged.selectedProfileId);
        setCommandPreview(preview);
      } catch (e) {
        showToast(
          "error",
          tr(
            `Başlangıç verileri yüklenemedi: ${String(e)}`,
            `Failed to load initial data: ${localizeBackendError(e, "en")}`
          )
        );
      }

      refreshDiagnostics();
      refreshAdapters();
      refreshReleases();
      refreshActiveNetwork();
      if (autoCheck) {
        handleCheckUpdates(true);
      }

      unlistenLog = await api.onLogEntry((entry) => {
        setLogs((prev) => [...prev.slice(-499), entry]);
      });
      unlistenStatus = await api.onStatusChanged((st) => {
        setStatus(st);
        setTesting(st.testing);
        if (typeof st.miniMode === "boolean") {
          setMiniMode(st.miniMode);
        }
      });
      unlistenSettings = await api.onSettingsChanged((nextRaw) => {
        const merged = mergeSettings(nextRaw);
        setSettings(merged);
        refreshProfiles(merged.selectedProfileId);
      });
      unlistenTest = await api.onAutoTestProgress((res) => {
        setTestResults(res);
      });
      unlistenUpdate = await api.onUpdateDownloadProgress((prog) => {
        setDownloadProgress(prog);
      });
      unlistenClose = await api.onCloseRequested(() => {
        setRememberCloseChoice(false);
        setShowCloseModal(true);
      });
    })();

    const poll = setInterval(() => {
      refreshStatus();
    }, 3500);

    return () => {
      clearInterval(poll);
      unlistenLog?.();
      unlistenStatus?.();
      unlistenSettings?.();
      unlistenTest?.();
      unlistenUpdate?.();
      unlistenClose?.();
    };
  }, [
    handleCheckUpdates,
    refreshActiveNetwork,
    refreshAdapters,
    refreshDiagnostics,
    refreshProfiles,
    refreshReleases,
    refreshStatus,
    showToast,
  ]);

  const handleUpdateSettings = useCallback(
    async (next: AppSettings) => {
      setSettings(next);
      try {
        await api.updateSettings(next);
        const preview = await api.previewCommand(next.selectedProfileId);
        setCommandPreview(preview);
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [showToast]
  );

  const handleSaveCustomProfile = useCallback(
    async (profile: CustomProfile) => {
      try {
        const next = await api.saveCustomProfile(profile);
        const merged = mergeSettings(next);
        setSettings(merged);
        await refreshProfiles(merged.selectedProfileId);
        showToast(
          "success",
          tr(
            `Özel profil kaydedildi: ${profile.name}`,
            `Custom profile saved: ${profile.name}`
          )
        );
      } catch (e) {
        showToast("error", String(e));
        throw e;
      }
    },
    [refreshProfiles, showToast, tr]
  );

  const handleDeleteCustomProfile = useCallback(
    async (profileId: string) => {
      try {
        const next = await api.deleteCustomProfile(profileId);
        const merged = mergeSettings(next);
        setSettings(merged);
        await refreshProfiles(merged.selectedProfileId);
        showToast(
          "success",
          tr("Özel profil silindi.", "Custom profile deleted.")
        );
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [refreshProfiles, showToast, tr]
  );

  const handleToggleAutostart = useCallback(
    async (enabled: boolean) => {
      try {
        const st = await api.setAutostartEnabled(enabled);
        setStatus(st);
        showToast(
          "success",
          enabled
            ? tr(
                "Windows başlangıcında otomatik başlatma etkinleştirildi.",
                "Auto-start with Windows enabled."
              )
            : tr(
                "Windows başlangıcında otomatik başlatma kapatıldı.",
                "Auto-start with Windows disabled."
              )
        );
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [showToast, tr]
  );

  const handleToggleConnect = useCallback(async () => {
    setBusy(true);
    try {
      if (settings.runMode === "service") {
        if (status?.service.running) {
          const st = await api.stopService();
          setStatus(st);
          showToast(
            "success",
            tr(
              "peepDPI Windows servisi durduruldu.",
              "peepDPI Windows Service stopped."
            )
          );
        } else if (status?.service.installed) {
          const st = await api.startService();
          setStatus(st);
          showToast(
            "success",
            tr(
              "peepDPI Windows servisi başlatıldı.",
              "peepDPI Windows Service started."
            )
          );
        } else {
          const st = await api.installService(settings.selectedProfileId);
          setStatus(st);
          showToast(
            "success",
            tr(
              "Windows servisi kuruldu ve otomatik başlangıç aktif edildi.",
              "Windows Service installed and auto-start enabled."
            )
          );
        }
      } else {
        if (status?.instantRunning) {
          const st = await api.stopInstant();
          setStatus(st);
          showToast(
            "success",
            tr("peepDPI durduruldu.", "peepDPI stopped.")
          );
        } else {
          const st = await api.startInstant(settings.selectedProfileId);
          setStatus(st);
          showToast(
            "success",
            tr(
              "peepDPI anlık modda başlatıldı.",
              "peepDPI started in Instant Mode."
            )
          );
        }
      }
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusy(false);
    }
  }, [settings, status, showToast, tr]);

  const handleApplyAndConnect = useCallback(
    async (profileId: string) => {
      const next: AppSettings = { ...settings, selectedProfileId: profileId };
      await handleUpdateSettings(next);
      setBusy(true);
      try {
        const st =
          next.runMode === "service"
            ? await api.installService(profileId)
            : await api.startInstant(profileId);
        setStatus(st);
        setActiveTab("dashboard");
        showToast(
          "success",
          tr(
            "Profil uygulandı ve bağlantı başlatıldı.",
            "Profile applied and connection started."
          )
        );
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setBusy(false);
      }
    },
    [handleUpdateSettings, settings, showToast, tr]
  );

  const handleInstallService = useCallback(async () => {
    setBusy(true);
    try {
      const st = await api.installService(settings.selectedProfileId);
      setStatus(st);
      showToast(
        "success",
        tr(
          "peepDPI Windows servisi kuruldu ve başlatıldı.",
          "peepDPI Windows Service installed and started."
        )
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusy(false);
    }
  }, [settings.selectedProfileId, showToast, tr]);

  /** Puts the profile the Discord repair found into the installed Windows service. */
  const handleApplyRepairToService = useCallback(async () => {
    const profileId = discordRepairReport?.appliedProfileId;
    if (!profileId) return;
    setBusy(true);
    try {
      setStatus(await api.installService(profileId));
      setDiscordRepairReport((prev) => prev && { ...prev, offerServiceUpdate: false });
      showToast(
        "success",
        tr(
          "Windows servisi artık bu profille çalışıyor.",
          "The Windows service now runs with this profile."
        )
      );
    } catch (e) {
      showToast("error", String(e));
      refreshStatus();
    } finally {
      setBusy(false);
    }
  }, [discordRepairReport, refreshStatus, showToast, tr]);

  /** Restarts the running connection so changed settings take effect. */
  const handleApplySettings = useCallback(async () => {
    setBusy(true);
    try {
      setStatus(await api.applySettingsToConnection());
      showToast(
        "success",
        tr("Yeni ayarlar uygulandı.", "The new settings are in effect.")
      );
    } catch (e) {
      showToast("error", String(e));
      refreshStatus();
    } finally {
      setBusy(false);
    }
  }, [refreshStatus, showToast, tr]);

  const handleStartService = useCallback(async () => {
    setBusy(true);
    try {
      const st = await api.startService();
      setStatus(st);
      showToast(
        "success",
        tr(
          "peepDPI Windows servisi başlatıldı.",
          "peepDPI Windows Service started."
        )
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusy(false);
    }
  }, [showToast, tr]);

  const handleStopService = useCallback(async () => {
    setBusy(true);
    try {
      const st = await api.stopService();
      setStatus(st);
      showToast(
        "success",
        tr(
          "peepDPI Windows servisi durduruldu.",
          "peepDPI Windows Service stopped."
        )
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusy(false);
    }
  }, [showToast, tr]);

  const handleRemoveService = useCallback(async () => {
    setBusy(true);
    try {
      const st = await api.removeService();
      setStatus(st);
      refreshDiagnostics();
      showToast(
        "success",
        tr(
          "peepDPI servisi ve sürücüsü sistemden kaldırıldı.",
          "peepDPI's service and driver were removed."
        )
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusy(false);
    }
  }, [refreshDiagnostics, showToast, tr]);

  const handleRelaunchAdmin = useCallback(async () => {
    try {
      await api.relaunchAsAdmin();
    } catch (e) {
      showToast("error", String(e));
    }
  }, [showToast]);

  const handleProbeConnection = useCallback(
    async (url: string) => {
      setProbing(true);
      try {
        const res = await api.testConnection(url);
        setProbeResult(res);
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setProbing(false);
      }
    },
    [showToast]
  );

  const handleStartAutoTest = useCallback(
    async (targetUrls: string[], includeCustomProfiles = true) => {
      setTesting(true);
      setTestResults([]);
      const primaryUrl = targetUrls[0];
      if (primaryUrl && primaryUrl !== settings.testUrl) {
        handleUpdateSettings({ ...settings, testUrl: primaryUrl });
      }
      try {
        const res = await api.runAutoProfileTest(
          targetUrls,
          includeCustomProfiles
        );
        setTestResults(res);
        const working = res.filter((r) => r.status === "success");
        const full = working.filter((r) => !isPartialResult(r)).length;
        if (res.some((r) => r.status === "cancelled")) {
          showToast("success", tr("Test durduruldu.", "Test stopped."));
        } else if (full > 0) {
          showToast(
            "success",
            tr(
              `Test tamamlandı: ${full} profil seçtiğiniz sitelerin hepsini açtı.`,
              `Test complete: ${full} ${full === 1 ? "profile" : "profiles"} opened all the sites you picked.`
            )
          );
        } else if (working.length > 0) {
          showToast(
            "success",
            tr(
              `Test tamamlandı: Hiçbir profil sitelerin hepsini açamadı; ${working.length} profil bir kısmını açtı.`,
              `Test complete: no profile opened all the sites; ${working.length} opened some of them.`
            )
          );
        } else {
          showToast(
            "error",
            tr(
              "Test tamamlandı: Hiçbir profil seçtiğiniz siteleri açamadı.",
              "Test complete: no profile could open the sites you picked."
            )
          );
        }
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setTesting(false);
        refreshStatus();
      }
    },
    [handleUpdateSettings, refreshStatus, settings, showToast, tr]
  );

  const handleCancelAutoTest = useCallback(async () => {
    await api.cancelAutoProfileTest();
  }, []);

  const handleApplyAdapterDns = useCallback(
    async (adapterName: string, primary: string, secondary?: string) => {
      try {
        const msg = await api.applyAdapterDns(adapterName, primary, secondary);
        showToast("success", localizeBackendMessage(msg, resolvedLang));
        await refreshAdapters();
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [refreshAdapters, resolvedLang, showToast]
  );

  const handleResetAdapterDns = useCallback(
    async (adapterName: string) => {
      try {
        const msg = await api.resetAdapterDns(adapterName);
        showToast("success", localizeBackendMessage(msg, resolvedLang));
        await refreshAdapters();
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [refreshAdapters, resolvedLang, showToast]
  );

  const handleFlushDns = useCallback(async () => {
    try {
      const msg = await api.flushDns();
      showToast("success", localizeBackendMessage(msg, resolvedLang));
    } catch (e) {
      showToast("error", String(e));
    }
  }, [resolvedLang, showToast]);

  const handleApplyAdapterDoh = useCallback(
    async (
      adapterName: string,
      providerId: string,
      allowFallback: boolean
    ) => {
      try {
        const msg = await api.applyAdapterDnsDoh(
          adapterName,
          providerId,
          allowFallback
        );
        showToast("success", localizeBackendMessage(msg, resolvedLang));
        await refreshAdapters();
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [refreshAdapters, resolvedLang, showToast]
  );

  const handleDisableAdapterDoh = useCallback(
    async (providerId?: string | null) => {
      try {
        const msg = await api.disableAdapterDoh(providerId);
        showToast("success", localizeBackendMessage(msg, resolvedLang));
        await refreshAdapters();
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [refreshAdapters, resolvedLang, showToast]
  );

  const handleRunDnsBenchmark = useCallback(async () => {
    setDnsBenchLoading(true);
    try {
      const results = await api.runDnsBenchmark();
      setDnsBenchResults(results);
      const best = results.find((r) => r.reachable);
      if (best) {
        showToast(
          "success",
          tr(
            `En hızlı DNS: ${best.name} (${best.latencyMs} ms)`,
            `Fastest DNS: ${best.name} (${best.latencyMs} ms)`
          )
        );
      } else {
        showToast(
          "error",
          tr("DNS hız testinde hiçbir sunucu yanıt vermedi.", "No DNS server answered the speed test.")
        );
      }
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setDnsBenchLoading(false);
    }
  }, [showToast, tr]);

  const handleDetectIsp = useCallback(async () => {
    setDetectingIsp(true);
    try {
      const res = await api.detectIsp();
      setIspResult(res);
      showToast(
        "success",
        tr(
          `İSS: ${res.isp} → ${res.recommendedProfileName}`,
          `ISP: ${res.isp} → ${res.recommendedProfileName}`
        )
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setDetectingIsp(false);
    }
  }, [showToast, tr]);

  const handleToggleDefenderExclusion = useCallback(
    async (add: boolean) => {
      setDefenderBusy(true);
      try {
        const updated = await api.setDefenderExclusion(add);
        setDefenderStatus(updated);
        showToast(
          "success",
          add
            ? tr(
                "peepDPI motor klasörü Windows Defender dışlama listesine eklendi.",
                "peepDPI engine folder added to Windows Defender exclusions."
              )
            : tr(
                "peepDPI motor klasörü Windows Defender dışlama listesinden kaldırıldı.",
                "peepDPI engine folder removed from Windows Defender exclusions."
              )
        );
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setDefenderBusy(false);
      }
    },
    [showToast, tr]
  );

  const handleRunEmergencyRecovery = useCallback(async () => {
    setRecoveryBusy(true);
    try {
      const report = await api.emergencyNetworkRecovery();
      setRecoveryReport(report);
      showToast(
        report.allOk ? "success" : "error",
        report.allOk
          ? tr(
              "Acil Ağ Kurtarma tamamlandı: tüm servisler ve DNS ayarları sıfırlandı.",
              "Emergency Network Recovery completed: services and DNS reset cleanly."
            )
          : tr(
              "Acil Ağ Kurtarma kısmen tamamlandı; ayrıntılar için adımlara bakın.",
              "Emergency Network Recovery partially completed; review steps below."
            )
      );
      await Promise.all([
        refreshStatus(),
        refreshAdapters(),
        refreshDiagnostics(),
      ]);
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setRecoveryBusy(false);
    }
  }, [refreshAdapters, refreshDiagnostics, refreshStatus, showToast, tr]);

  const handleCompleteOnboarding = useCallback(
    async (options: {
      selectedProfileId: string;
      enableAutostart: boolean;
      autoConnectOnLaunch: boolean;
      dohProviderId: string | null;
      connectNow: boolean;
    }) => {
      const nextSettings: AppSettings = {
        ...settings,
        selectedProfileId: options.selectedProfileId,
        autoConnectOnLaunch: options.autoConnectOnLaunch,
        onboardingCompleted: true,
      };
      await handleUpdateSettings(nextSettings);

      if (status?.isAdmin) {
        if (options.enableAutostart !== status.autostartEnabled) {
          try {
            const st = await api.setAutostartEnabled(options.enableAutostart);
            setStatus(st);
          } catch (e) {
            showToast("error", String(e));
          }
        }
        if (options.dohProviderId && adapters[0]) {
          try {
            await api.applyAdapterDnsDoh(
              adapters[0].name,
              options.dohProviderId,
              true
            );
            await refreshAdapters();
          } catch (e) {
            showToast("error", String(e));
          }
        }
      }

      setShowOnboarding(false);

      if (options.connectNow && status?.isAdmin) {
        setBusy(true);
        try {
          const st = await api.startInstant(options.selectedProfileId);
          setStatus(st);
          setActiveTab("dashboard");
          showToast(
            "success",
            tr(
              "Kurulum tamamlandı ve peepDPI bağlandı!",
              "Setup completed and peepDPI is now connected!"
            )
          );
        } catch (e) {
          showToast("error", String(e));
        } finally {
          setBusy(false);
        }
      } else {
        showToast(
          "success",
          tr(
            "İlk kurulum tercihleri kaydedildi.",
            "Setup wizard preferences saved."
          )
        );
      }
    },
    [adapters, handleUpdateSettings, refreshAdapters, settings, showToast, status, tr]
  );

  const handleDismissOnboarding = useCallback(async () => {
    setShowOnboarding(false);
    if (!settings.onboardingCompleted) {
      await handleUpdateSettings({ ...settings, onboardingCompleted: true });
    }
  }, [handleUpdateSettings, settings]);

  const handleSendTestNotification = useCallback(async () => {
    try {
      const msg = await api.sendTestNotification();
      showToast("success", localizeBackendMessage(msg, resolvedLang));
    } catch (e) {
      showToast("error", String(e));
    }
  }, [resolvedLang, showToast]);

  const handleExportSettings = useCallback(async () => {
    try {
      const json = await api.exportSettingsJson();
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 10);
      const fileName =
        resolvedLang === "en"
          ? `peepdpi-backup-${stamp}.json`
          : `peepdpi-yedek-${stamp}.json`;
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(
        "success",
        tr(
          `Ayarlar dışa aktarıldı (${fileName}).`,
          `Settings exported (${fileName}).`
        )
      );
    } catch (e) {
      showToast("error", String(e));
    }
  }, [resolvedLang, showToast, tr]);

  const handleImportSettings = useCallback(
    async (jsonText: string) => {
      try {
        const next = await api.importSettingsJson(jsonText);
        const merged = mergeSettings(next);
        setSettings(merged);
        await Promise.all([
          refreshProfiles(merged.selectedProfileId),
          refreshStatus(),
        ]);
        showToast(
          "success",
          tr(
            "Ayar yedeği doğrulandı ve başarıyla geri yüklendi.",
            "Settings backup verified and restored successfully."
          )
        );
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [refreshProfiles, refreshStatus, showToast, tr]
  );

  const handleResetSettings = useCallback(async () => {
    try {
      const next = await api.resetSettingsToDefault();
      const merged = mergeSettings(next);
      setSettings(merged);
      await Promise.all([
        refreshProfiles(merged.selectedProfileId),
        refreshStatus(),
      ]);
      showToast(
        "success",
        tr(
          "Tüm yerel ayarlar fabrika varsayılanlarına sıfırlandı.",
          "All local settings reset to factory defaults."
        )
      );
    } catch (e) {
      showToast("error", String(e));
    }
  }, [refreshProfiles, refreshStatus, showToast, tr]);

  const handleClearLogs = useCallback(async () => {
    await api.clearLogs();
    setLogs([]);
  }, []);

  const handleFetchRemoteBlacklist = useCallback(
    async (url: string, mode: "merge" | "replace"): Promise<number> => {
      const res = await api.fetchRemoteBlacklist(url);
      const nextDomains =
        mode === "replace"
          ? res.domains
          : Array.from(
              new Set([...settings.blacklistDomains, ...res.domains])
            ).sort();
      const nextSettings: AppSettings = {
        ...settings,
        blacklistEnabled: true,
        blacklistDomains: nextDomains,
        blacklistRemoteUrl: res.url,
        blacklistLastSyncedAt: Date.now(),
      };
      await handleUpdateSettings(nextSettings);
      showToast(
        "success",
        tr(
          `İnternetteki listeden ${res.fetchedCount} site alındı (toplam: ${nextDomains.length}).`,
          `Synced ${res.fetchedCount} domains from remote list (Total: ${nextDomains.length}).`
        )
      );
      return res.fetchedCount;
    },
    [handleUpdateSettings, settings, showToast, tr]
  );

  const handleRunManualFailover = useCallback(async () => {
    setFailoverBusy(true);
    try {
      const msg = await api.runManualFailover();
      await refreshStatus();
      showToast("success", localizeBackendMessage(msg, resolvedLang));
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setFailoverBusy(false);
    }
  }, [refreshStatus, resolvedLang, showToast]);

  const handleRunDiscordRepair = useCallback(
    async (autoFix: boolean) => {
      setDiscordRepairBusy(true);
      try {
        const rep = await api.runDiscordRepair(autoFix);
        setDiscordRepairReport(rep);
        if (autoFix) {
          await Promise.all([refreshStatus(), refreshDiagnostics()]);
        }
        showToast(
          rep.repaired ? "success" : "error",
          resolvedLang === "en" ? rep.recommendationEn : rep.recommendationTr
        );
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setDiscordRepairBusy(false);
      }
    },
    [refreshDiagnostics, refreshStatus, resolvedLang, showToast]
  );

  const handleSetMiniMode = useCallback(
    async (enabled: boolean) => {
      try {
        await api.setMiniMode(enabled, settings.miniModeAlwaysOnTop);
        setMiniMode(enabled);
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [settings.miniModeAlwaysOnTop, showToast]
  );

  const handleToggleAlwaysOnTop = useCallback(async () => {
    const nextPin = !settings.miniModeAlwaysOnTop;
    try {
      await api.setAlwaysOnTop(nextPin);
      setSettings((prev) => ({ ...prev, miniModeAlwaysOnTop: nextPin }));
    } catch (e) {
      showToast("error", String(e));
    }
  }, [settings.miniModeAlwaysOnTop, showToast]);

  const handleMiniSelectProfile = useCallback(
    async (profileId: string) => {
      const isConnected =
        settings.runMode === "service"
          ? Boolean(status?.service.running)
          : Boolean(status?.instantRunning);
      if (isConnected) {
        await handleApplyAndConnect(profileId);
      } else {
        await handleUpdateSettings({ ...settings, selectedProfileId: profileId });
      }
    },
    [handleApplyAndConnect, handleUpdateSettings, settings, status]
  );

  // v1.0.9 Daily active seconds counter
  const anyProtectionActive =
    Boolean(status?.instantRunning) || Boolean(status?.service.running);

  useEffect(() => {
    if (!anyProtectionActive) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      setDailyActiveSeconds((prev) => {
        const next = prev + 1;
        if (ticks % 5 === 0) {
          try {
            localStorage.setItem(
              "peepdpi_daily_active_v1",
              JSON.stringify({ date: getTodayKey(), seconds: next })
            );
          } catch {
            // ignore
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [anyProtectionActive]);

  // v1.0.9 Live Connection Health Monitor sampler
  const sampleHealthNow = useCallback(async () => {
    if (healthBusyRef.current) return;
    healthBusyRef.current = true;
    setHealthSampling(true);
    try {
      const target = settings.testUrl?.trim() || "https://discord.com";
      const res = await api.probeHealthSilent(target);
      setHealthSamples((prev) => [
        ...prev.slice(-23),
        {
          timestamp: Date.now(),
          ok: res.ok,
          latencyMs: res.latencyMs,
        },
      ]);
    } catch {
      setHealthSamples((prev) => [
        ...prev.slice(-23),
        { timestamp: Date.now(), ok: false, latencyMs: null },
      ]);
    } finally {
      healthBusyRef.current = false;
      setHealthSampling(false);
    }
  }, [settings.testUrl]);

  useEffect(() => {
    if (
      miniMode ||
      activeTab !== "dashboard" ||
      !anyProtectionActive ||
      !settings.healthMonitorEnabled ||
      testing
    ) {
      return;
    }
    sampleHealthNow();
    const id = window.setInterval(() => {
      sampleHealthNow();
    }, 8000);
    return () => window.clearInterval(id);
  }, [
    activeTab,
    anyProtectionActive,
    miniMode,
    sampleHealthNow,
    settings.healthMonitorEnabled,
    testing,
  ]);

  const handleTestBlacklistDomain = useCallback(
    async (domain: string): Promise<ConnectionProbeResult> => {
      const url = domain.startsWith("http") ? domain : `https://${domain}`;
      return api.testConnection(url);
    },
    []
  );

  const handleSetBrowserQuic = useCallback(
    async (browserId: string, disableQuic: boolean) => {
      setQuicBusy(true);
      try {
        const next = await api.setBrowserQuicPolicy(browserId, disableQuic);
        setBrowserQuicStatus(next);
        showToast(
          "success",
          disableQuic
            ? tr(
                "QUIC (HTTP/3) kapatıldı. Değişiklik için tarayıcıyı yeniden başlatın.",
                "QUIC (HTTP/3) disabled. Restart the browser to apply."
              )
            : tr(
                "Tarayıcı QUIC ayarı varsayılana döndürüldü.",
                "Browser QUIC policy restored to default."
              )
        );
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setQuicBusy(false);
      }
    },
    [resolvedLang, showToast, tr]
  );

  const handleSetAllBrowsersQuic = useCallback(
    async (disableQuic: boolean) => {
      setQuicBusy(true);
      try {
        const next = await api.setAllBrowsersQuicPolicy(disableQuic);
        setBrowserQuicStatus(next);
        showToast(
          "success",
          disableQuic
            ? tr(
                "Kurulu tarayıcılarda QUIC (HTTP/3) kapatıldı. Açık tarayıcıları yeniden başlatın.",
                "QUIC (HTTP/3) disabled for installed browsers. Restart open browsers to apply."
              )
            : tr(
                "Tüm tarayıcılarda QUIC politikası varsayılana sıfırlandı.",
                "Reset QUIC policy to default across all browsers."
              )
        );
      } catch (e) {
        showToast("error", String(e));
      } finally {
        setQuicBusy(false);
      }
    },
    [resolvedLang, showToast, tr]
  );

  const handleRunDiscordVoiceCheck = useCallback(async () => {
    setVoiceBusy(true);
    try {
      const rep = await api.runDiscordVoiceCheck();
      setVoiceReport(rep);
      showToast(
        rep.overallOk ? "success" : "error",
        resolvedLang === "en" ? rep.recommendationEn : rep.recommendationTr
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setVoiceBusy(false);
    }
  }, [resolvedLang, showToast]);

  const handleCloseChoice = useCallback(
    async (choice: "tray" | "exit") => {
      setShowCloseModal(false);
      if (rememberCloseChoice) {
        await handleUpdateSettings({
          ...settings,
          closeBehavior: choice,
          minimizeToTray: choice !== "exit",
        });
      }
      if (choice === "tray") {
        await getCurrentWindow().hide().catch(() => {});
      } else {
        await api.quitApp().catch(() => {});
      }
    },
    [handleUpdateSettings, rememberCloseChoice, settings]
  );

  const closeConfirmModal = showCloseModal ? (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
            {tr("peepDPI kapatılsın mı?", "Close peepDPI?")}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {tr(
              "peepDPI'ı sistem tepsisine küçültüp arka planda çalıştırmaya devam edebilir ya da bağlantıyı durdurup tamamen çıkabilirsiniz.",
              "Keep peepDPI running in the system tray, or stop the connection and exit completely."
            )}
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberCloseChoice}
            onChange={(e) => setRememberCloseChoice(e.target.checked)}
            className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-950 dark:accent-white"
          />
          {tr("Seçimimi hatırla (bir daha sorma)", "Remember my choice")}
        </label>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleCloseChoice("tray")}
            className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer"
          >
            {tr("Tepsiye Küçült", "Minimize to Tray")}
          </button>
          <button
            type="button"
            onClick={() => handleCloseChoice("exit")}
            className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {tr("Durdur ve Çık", "Stop & Exit")}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowCloseModal(false)}
          className="w-full text-[11px] text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
        >
          {tr("Vazgeç", "Cancel")}
        </button>
      </div>
    </div>
  ) : null;

  const hasDiagWarning = useMemo(() => {
    if (!diagnostics) return false;
    return diagnostics.checks.some((c) => c.status !== "ok");
  }, [diagnostics]);

  const updateAvailable = Boolean(updateCheck?.updateAvailable);

  const localizedDohStatus = useMemo(
    () => localizeDohStatus(dohStatus, resolvedLang),
    [dohStatus, resolvedLang]
  );

  const activeProfileLabel = useMemo(() => {
    const id =
      status?.activeProfileId ??
      (status?.service.running ? status.service.profileId : null) ??
      settings.selectedProfileId;
    const found = profiles.find((p) => p.id === id);
    return found ? localizeProfile(found, resolvedLang).shortLabel : undefined;
  }, [
    profiles,
    resolvedLang,
    settings.selectedProfileId,
    status?.activeProfileId,
    status?.service.profileId,
    status?.service.running,
  ]);

  if (miniMode) {
    return (
      <LanguageProvider lang={resolvedLang}>
        <MiniWidgetView
          status={status}
          settings={settings}
          profiles={profiles}
          busy={busy}
          onConnectToggle={handleToggleConnect}
          onSelectProfile={handleMiniSelectProfile}
          onToggleAlwaysOnTop={handleToggleAlwaysOnTop}
          onExitMiniMode={() => handleSetMiniMode(false)}
        />
        {closeConfirmModal}
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider lang={resolvedLang}>
    <div className="h-screen w-screen flex flex-col bg-[#f6f6f7] dark:bg-[#050505] text-zinc-950 dark:text-zinc-100 overflow-hidden transition-colors border border-zinc-200 dark:border-zinc-800/80">
      <Titlebar
        status={status}
        activeProfileLabel={activeProfileLabel}
        onQuickToggleLanguage={(language) =>
          handleUpdateSettings({ ...settings, language })
        }
        onEnterMiniMode={() => handleSetMiniMode(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          status={status}
          resolvedTheme={resolvedTheme}
          onQuickToggleTheme={(theme) =>
            handleUpdateSettings({ ...settings, theme })
          }
          onRelaunchAdmin={handleRelaunchAdmin}
          hasDiagWarning={hasDiagWarning}
          updateAvailable={updateAvailable}
        />

        <main className="flex-1 overflow-y-auto bg-grid-subtle p-6 relative">
          {/* Global New Update Notification Bar */}
          {updateAvailable &&
            updateCheck &&
            !dismissedUpdateBanner &&
            activeTab !== "changelog" && (
              <div className="max-w-4xl mx-auto mb-5 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-2.5 text-xs min-w-0">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="font-semibold truncate">
                    {tr(
                      `peepDPI ${updateCheck.latestVersion} yayınlandı!`,
                      `peepDPI ${updateCheck.latestVersion} is available!`
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setActiveTab("changelog")}
                    className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 dark:bg-black/10 dark:hover:bg-black/20 text-[11px] font-medium cursor-pointer"
                  >
                    {tr("Notları Gör", "Release Notes")}
                  </button>
                  {updateCheck.downloadUrl && updateCheck.assetName && (
                    <button
                      onClick={() => {
                        setActiveTab("changelog");
                        handleInstallUpdate(
                          updateCheck.downloadUrl!,
                          updateCheck.assetName!,
                          updateCheck.checksumUrl
                        );
                      }}
                      disabled={downloadingUpdate}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3 h-3" />
                      {tr("Güncelle ve Yeniden Başlat", "Update & Restart")}
                    </button>
                  )}
                  <button
                    onClick={() => setDismissedUpdateBanner(true)}
                    className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                    aria-label={tr("Kapat", "Close")}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

          {activeTab === "dashboard" && (
            <DashboardView
              status={status}
              settings={settings}
              profiles={profiles}
              commandPreview={commandPreview}
              busy={busy}
              probeResult={probeResult}
              probing={probing}
              ispResult={ispResult}
              detectingIsp={detectingIsp}
              healthSamples={healthSamples}
              healthSampling={healthSampling}
              dailyActiveSeconds={dailyActiveSeconds}
              onChangeMode={(runMode) =>
                handleUpdateSettings({ ...settings, runMode })
              }
              onSelectProfile={(selectedProfileId) =>
                handleUpdateSettings({ ...settings, selectedProfileId })
              }
              onApplyAndConnect={handleApplyAndConnect}
              onDetectIsp={handleDetectIsp}
              onToggleConnect={handleToggleConnect}
              onInstallService={handleInstallService}
              onApplySettings={handleApplySettings}
              onStartService={handleStartService}
              onStopService={handleStopService}
              onRemoveService={handleRemoveService}
              onRelaunchAdmin={handleRelaunchAdmin}
              onProbeConnection={handleProbeConnection}
              onToggleHealthMonitor={(healthMonitorEnabled) =>
                handleUpdateSettings({ ...settings, healthMonitorEnabled })
              }
              onSampleHealthNow={sampleHealthNow}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "profiles" && (
            <ProfilesView
              profiles={profiles}
              dnsPresets={dnsPresets}
              settings={settings}
              status={status}
              commandPreview={commandPreview}
              busy={busy}
              onUpdateSettings={handleUpdateSettings}
              onSaveCustomProfile={handleSaveCustomProfile}
              onDeleteCustomProfile={handleDeleteCustomProfile}
              onApplyAndConnect={handleApplyAndConnect}
              onFetchRemoteBlacklist={handleFetchRemoteBlacklist}
              onTestDomain={handleTestBlacklistDomain}
            />
          )}

          {activeTab === "autotest" && (
            <AutoTestView
              testing={testing}
              isAdmin={Boolean(status?.isAdmin)}
              defaultUrl={settings.testUrl}
              builtinProfileCount={profiles.filter((p) => !p.isCustom).length}
              customProfileCount={settings.customProfiles.length}
              results={testResults}
              onStartTest={handleStartAutoTest}
              onCancelTest={handleCancelAutoTest}
              onApplyProfileAndConnect={handleApplyAndConnect}
            />
          )}

          {activeTab === "adapter-dns" && (
            <AdapterDnsView
              adapters={adapters}
              dohStatus={localizedDohStatus}
              loading={adaptersLoading}
              isAdmin={Boolean(status?.isAdmin)}
              dnsBenchResults={dnsBenchResults}
              dnsBenchLoading={dnsBenchLoading}
              onRefresh={refreshAdapters}
              onRunDnsBenchmark={handleRunDnsBenchmark}
              onSelectBuiltinDnsPreset={(dnsPresetId) => {
                handleUpdateSettings({ ...settings, dnsPresetId });
                showToast(
                  "success",
                  resolvedLang === "en"
                    ? `Built-in DNS preset updated (${dnsPresetId}).`
                    : `Dahili DNS sunucusu güncellendi (${dnsPresetId}).`
                );
              }}
              onApplyDns={handleApplyAdapterDns}
              onResetDhcp={handleResetAdapterDns}
              onFlushDns={handleFlushDns}
              onApplyDoh={handleApplyAdapterDoh}
              onDisableDoh={handleDisableAdapterDoh}
            />
          )}

          {activeTab === "diagnostics" && (
            <DiagnosticsLogsView
              isAdmin={Boolean(status?.isAdmin)}
              diagnostics={diagnostics}
              diagLoading={diagLoading}
              defenderStatus={defenderStatus}
              defenderBusy={defenderBusy}
              recoveryBusy={recoveryBusy}
              recoveryReport={recoveryReport}
              discordRepairBusy={discordRepairBusy}
              discordRepairReport={discordRepairReport}
              browserQuicStatus={browserQuicStatus}
              quicBusy={quicBusy}
              voiceBusy={voiceBusy}
              voiceReport={voiceReport}
              logs={logs}
              onRunDiagnostics={refreshDiagnostics}
              onClearLogs={handleClearLogs}
              onRelaunchAdmin={handleRelaunchAdmin}
              onCleanWinDivert={handleRemoveService}
              onToggleDefenderExclusion={handleToggleDefenderExclusion}
              onRunEmergencyRecovery={handleRunEmergencyRecovery}
              onRunDiscordRepair={handleRunDiscordRepair}
              serviceBusy={busy}
              onApplyRepairToService={handleApplyRepairToService}
              onRefreshQuicStatus={refreshQuicStatus}
              onSetBrowserQuic={handleSetBrowserQuic}
              onSetAllBrowsersQuic={handleSetAllBrowsersQuic}
              onRunDiscordVoiceCheck={handleRunDiscordVoiceCheck}
              onOpenBugReport={() => setActiveTab("bug-report")}
            />
          )}

          {activeTab === "changelog" && (
            <ChangelogView
              releases={releases}
              releasesLoading={releasesLoading}
              releasesError={releasesError}
              updateCheck={updateCheck}
              checkingUpdate={checkingUpdate}
              downloadingUpdate={downloadingUpdate}
              downloadProgress={downloadProgress}
              onRefreshReleases={refreshReleases}
              onCheckUpdates={() => handleCheckUpdates(false)}
              onInstallUpdate={handleInstallUpdate}
              onOpenExternal={handleOpenExternal}
            />
          )}

          {activeTab === "bug-report" && (
            <BugReportView
              onOpenExternal={handleOpenExternal}
              onNotify={showToast}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              settings={settings}
              status={status}
              profiles={profiles}
              activeNetwork={activeNetwork}
              refreshingNetwork={refreshingNetwork}
              failoverBusy={failoverBusy}
              updateCheck={updateCheck}
              checkingUpdate={checkingUpdate}
              downloadingUpdate={downloadingUpdate}
              downloadProgress={downloadProgress}
              onUpdateSettings={handleUpdateSettings}
              onToggleAutostart={handleToggleAutostart}
              onCheckUpdates={() => handleCheckUpdates(false)}
              onInstallUpdate={handleInstallUpdate}
              onOpenExternal={handleOpenExternal}
              onRelaunchAdmin={handleRelaunchAdmin}
              onNavigate={setActiveTab}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onSendTestNotification={handleSendTestNotification}
              onExportSettings={handleExportSettings}
              onImportSettings={handleImportSettings}
              onResetSettings={handleResetSettings}
              onRefreshNetwork={refreshActiveNetwork}
              onRunManualFailover={handleRunManualFailover}
            />
          )}

          {/* First-Run Setup Wizard */}
          <OnboardingModal
            open={showOnboarding}
            settings={settings}
            status={status}
            profiles={profiles}
            adapters={adapters}
            dohStatus={localizedDohStatus}
            testing={testing}
            testResults={testResults}
            onChangeTheme={(theme) =>
              handleUpdateSettings({ ...settings, theme })
            }
            onRelaunchAdmin={handleRelaunchAdmin}
            onStartQuickTest={(urls) => handleStartAutoTest(urls, true)}
            onCancelTest={handleCancelAutoTest}
            onComplete={handleCompleteOnboarding}
            onDismiss={handleDismissOnboarding}
          />

          {/* Close Behavior Confirmation Modal */}
          {closeConfirmModal}

          {/* Floating Monochrome Toast */}
          {toast && (
            <div
              className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-medium max-w-md backdrop-blur-md transition-all ${
                toast.kind === "success"
                  ? "bg-zinc-950 text-white border-zinc-800 dark:bg-white dark:text-black dark:border-zinc-200"
                  : "bg-white text-zinc-950 border-zinc-900 dark:bg-zinc-950 dark:text-white dark:border-white"
              }`}
            >
              {toast.kind === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          )}
        </main>
      </div>
    </div>
    </LanguageProvider>
  );
}

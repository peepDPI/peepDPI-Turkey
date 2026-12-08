import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileDown,
  FileUp,
  Gamepad2,
  Globe,
  History,
  Keyboard,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import peepLogo from "../assets/peeplogo.png";
import { APP_VERSION, GITHUB_REPO_URL } from "../changelog";
import { localizeProfile, useI18n } from "../i18n";
import type {
  ActiveNetworkInfo,
  AppSettings,
  AppStatus,
  CloseBehavior,
  LanguageMode,
  NetworkProfileRule,
  Profile,
  TabId,
  ThemeMode,
  UpdateCheckResult,
  UpdateDownloadProgress,
} from "../types";

interface SettingsViewProps {
  settings: AppSettings;
  status: AppStatus | null;
  profiles: Profile[];
  activeNetwork: ActiveNetworkInfo | null;
  refreshingNetwork: boolean;
  failoverBusy: boolean;
  updateCheck: UpdateCheckResult | null;
  checkingUpdate: boolean;
  downloadingUpdate: boolean;
  downloadProgress: UpdateDownloadProgress | null;
  onUpdateSettings: (next: AppSettings) => void;
  onToggleAutostart: (enabled: boolean) => Promise<void>;
  onCheckUpdates: () => void;
  onInstallUpdate: (
    downloadUrl: string,
    assetName: string,
    checksumUrl?: string | null
  ) => void;
  onOpenExternal: (url: string) => void;
  onRelaunchAdmin: () => void;
  onNavigate: (tab: TabId) => void;
  onOpenOnboarding: () => void;
  onSendTestNotification: () => Promise<void>;
  onExportSettings: () => Promise<void>;
  onImportSettings: (jsonText: string) => Promise<void>;
  onResetSettings: () => Promise<void>;
  onRefreshNetwork: () => Promise<void>;
  onRunManualFailover: () => Promise<void>;
}

type SettingsSubTab = "appearance" | "automation" | "general" | "updates";

const HOTKEY_PRESETS = ["Ctrl+Alt+P", "Ctrl+Shift+D", "Alt+F10"];
const TRIGGER_PROCESS_PRESETS = [
  "discord.exe",
  "robloxplayerbeta.exe",
  "steam.exe",
];
const PAUSE_PROCESS_PRESETS = [
  "vgc.exe",
  "valorant-win64-shipping.exe",
  "faceitclient.exe",
  "riotclientservices.exe",
];
const FAILOVER_INTERVAL_OPTIONS = [3, 5, 10, 15, 30];

function cleanProcessName(raw: string): string | null {
  const trimmed = raw.trim().replace(/^"+|"+$/g, "");
  if (!trimmed) return null;
  const base = trimmed.split(/[\\/]/).pop()?.trim().toLowerCase() ?? "";
  if (!base || base.length > 64) return null;
  const withExt = base.endsWith(".exe") ? base : `${base}.exe`;
  if (!/^[a-z0-9._-]{5,64}$/.test(withExt)) return null;
  return withExt;
}

function formatKeyEventToShortcut(e: KeyboardEvent): string | null {
  const mods: string[] = [];
  if (e.ctrlKey) mods.push("Ctrl");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  if (mods.length === 0) return null;

  const code = e.code;
  let key: string | null = null;
  if (/^Key[A-Z]$/.test(code)) {
    key = code.slice(3);
  } else if (/^Digit[0-9]$/.test(code)) {
    key = code.slice(5);
  } else if (/^F([1-9]|1[0-2])$/.test(code)) {
    key = code;
  } else if (code === "Space") {
    key = "Space";
  } else if (
    ["Home", "End", "Insert", "Delete", "PageUp", "PageDown"].includes(code)
  ) {
    key = code;
  }
  if (!key) return null;
  return [...mods, key].join("+");
}

function ToggleSwitch({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label
      className={`relative inline-flex items-center shrink-0 ${
        disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <div className="w-11 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 peer-checked:bg-zinc-950 dark:peer-checked:bg-white transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white dark:after:bg-black peer-checked:after:bg-white dark:peer-checked:after:bg-black after:shadow-sm after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  );
}

export function SettingsView({
  settings,
  status,
  profiles,
  activeNetwork,
  refreshingNetwork,
  failoverBusy,
  updateCheck,
  checkingUpdate,
  downloadingUpdate,
  downloadProgress,
  onUpdateSettings,
  onToggleAutostart,
  onCheckUpdates,
  onInstallUpdate,
  onOpenExternal,
  onRelaunchAdmin,
  onNavigate,
  onOpenOnboarding,
  onSendTestNotification,
  onExportSettings,
  onImportSettings,
  onResetSettings,
  onRefreshNetwork,
  onRunManualFailover,
}: SettingsViewProps) {
  const { lang, tr } = useI18n();
  const localizedProfiles = useMemo(
    () => profiles.map((p) => localizeProfile(p, lang)),
    [profiles, lang]
  );
  const [subTab, setSubTab] = useState<SettingsSubTab>("appearance");
  const [testUrlDraft, setTestUrlDraft] = useState(
    settings.testUrl || "https://discord.com"
  );
  const [savedUrl, setSavedUrl] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [autostartBusy, setAutostartBusy] = useState(false);
  const [recordingHotkey, setRecordingHotkey] = useState(false);
  const [notifTestBusy, setNotifTestBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // v1.0.8 Automation Local Draft State
  const [netRuleName, setNetRuleName] = useState("");
  const [netRuleAction, setNetRuleAction] = useState<"profile" | "stop">(
    "profile"
  );
  const [netRuleProfileId, setNetRuleProfileId] = useState(
    settings.selectedProfileId || profiles[0]?.id || ""
  );
  const [triggerInput, setTriggerInput] = useState("");
  const [pauseInput, setPauseInput] = useState("");
  const [failoverPickId, setFailoverPickId] = useState("");

  const currentNetworkName =
    activeNetwork?.networkName ?? status?.currentNetworkName ?? null;
  const availableFailoverProfiles = localizedProfiles.filter(
    (p) => !settings.failoverProfileIds.includes(p.id)
  );

  const handleAddNetworkRule = () => {
    const cleanName = netRuleName.trim();
    if (!cleanName) return;
    const targetPid =
      netRuleAction === "stop"
        ? null
        : netRuleProfileId || settings.selectedProfileId || profiles[0]?.id || null;
    const newRule: NetworkProfileRule = {
      id: `net_${Date.now()}`,
      networkName: cleanName,
      action: netRuleAction,
      profileId: targetPid,
    };
    const filtered = settings.networkRules.filter(
      (r) => r.networkName.toLowerCase() !== cleanName.toLowerCase()
    );
    onUpdateSettings({
      ...settings,
      networkRulesEnabled: true,
      networkRules: [...filtered, newRule],
    });
    setNetRuleName("");
  };

  const handleRemoveNetworkRule = (id: string) => {
    onUpdateSettings({
      ...settings,
      networkRules: settings.networkRules.filter((r) => r.id !== id),
    });
  };

  const handleToggleProcessChip = (
    listKey: "triggerProcesses" | "pauseProcesses",
    procName: string
  ) => {
    const current = settings[listKey];
    const exists = current.includes(procName);
    const next = exists
      ? current.filter((p) => p !== procName)
      : [...current, procName].sort();
    onUpdateSettings({
      ...settings,
      [listKey]: next,
    });
  };

  const handleAddCustomProcess = (
    listKey: "triggerProcesses" | "pauseProcesses",
    raw: string,
    clearFn: () => void
  ) => {
    const cleaned = cleanProcessName(raw);
    if (!cleaned) return;
    if (!settings[listKey].includes(cleaned)) {
      onUpdateSettings({
        ...settings,
        [listKey]: [...settings[listKey], cleaned].sort(),
      });
    }
    clearFn();
  };

  const handleAddFailoverProfile = () => {
    const pid = failoverPickId || availableFailoverProfiles[0]?.id;
    if (!pid || settings.failoverProfileIds.includes(pid)) return;
    onUpdateSettings({
      ...settings,
      failoverProfileIds: [...settings.failoverProfileIds, pid],
    });
    setFailoverPickId("");
  };

  const handleMoveFailoverProfile = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= settings.failoverProfileIds.length) {
      return;
    }
    const copy = [...settings.failoverProfileIds];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    onUpdateSettings({
      ...settings,
      failoverProfileIds: copy,
    });
  };

  const handleRemoveFailoverProfile = (pid: string) => {
    onUpdateSettings({
      ...settings,
      failoverProfileIds: settings.failoverProfileIds.filter((x) => x !== pid),
    });
  };

  const SETTINGS_TABS: Array<{
    id: SettingsSubTab;
    label: string;
    icon: typeof Palette;
  }> = [
    { id: "appearance", label: tr("Görünüm & Dil", "Appearance & Language"), icon: Palette },
    { id: "automation", label: tr("Otomasyon & Kısayol", "Automation & Hotkey"), icon: Zap },
    { id: "general", label: tr("Genel & Yedek", "General & Backup"), icon: SlidersHorizontal },
    { id: "updates", label: tr("Güncelleme & Hakkında", "Updates & About"), icon: Download },
  ];

  const THEME_OPTIONS: Array<{
    id: ThemeMode;
    title: string;
    desc: string;
    icon: typeof Sun;
  }> = [
    {
      id: "dark",
      title: tr("Koyu Mod", "Dark Mode"),
      desc: tr(
        "Derin siyah yüzeyler ve yüksek kontrastlı beyaz vurgu.",
        "Deep black surfaces with crisp high-contrast white accents."
      ),
      icon: Moon,
    },
    {
      id: "light",
      title: tr("Açık Mod", "Light Mode"),
      desc: tr(
        "Saf beyaz yüzeyler ve keskin siyah tipografi.",
        "Clean pure white surfaces with sharp monochrome typography."
      ),
      icon: Sun,
    },
    {
      id: "system",
      title: tr("Sistem Teması", "System Theme"),
      desc: tr(
        "Windows açık/koyu tema ayarına otomatik uyum sağlar.",
        "Automatically follows your Windows Light/Dark theme."
      ),
      icon: Monitor,
    },
  ];

  const LANGUAGE_OPTIONS: Array<{
    id: LanguageMode;
    title: string;
    desc: string;
  }> = [
    {
      id: "system",
      title: tr("Sistem Dili (Otomatik)", "System Language (Auto)"),
      desc: tr(
        "Windows dilinize göre Türkçe veya İngilizce otomatik seçilir.",
        "Automatically matches your Windows OS language (Turkish or English)."
      ),
    },
    {
      id: "tr",
      title: "Türkçe",
      desc: tr(
        "Tüm arayüz, bildirimler ve profil açıklamaları Türkçe gösterilir.",
        "Display the entire interface and profile descriptions in Turkish."
      ),
    },
    {
      id: "en",
      title: "English",
      desc: tr(
        "Tüm arayüz ve profil açıklamaları İngilizce gösterilir.",
        "Display the entire interface and profile descriptions in English."
      ),
    },
  ];

  useEffect(() => {
    setTestUrlDraft(settings.testUrl || "https://discord.com");
  }, [settings.testUrl]);

  useEffect(() => {
    if (!recordingHotkey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecordingHotkey(false);
        return;
      }
      const combo = formatKeyEventToShortcut(e);
      if (combo) {
        setRecordingHotkey(false);
        onUpdateSettings({
          ...settings,
          hotkeyEnabled: true,
          hotkeyShortcut: combo,
        });
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recordingHotkey, onUpdateSettings, settings]);

  const handleTestNotification = async () => {
    setNotifTestBusy(true);
    try {
      await onSendTestNotification();
    } finally {
      setNotifTestBusy(false);
    }
  };

  const handleSaveTestUrl = () => {
    const cleaned = testUrlDraft.trim() || "https://discord.com";
    onUpdateSettings({ ...settings, testUrl: cleaned });
    setSavedUrl(true);
    setTimeout(() => setSavedUrl(false), 1600);
  };

  const handleCopyBinaryDir = async () => {
    if (!status?.binaryDir) return;
    await navigator.clipboard.writeText(status.binaryDir);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 1800);
  };

  const handleAutostart = async (val: boolean) => {
    setAutostartBusy(true);
    try {
      await onToggleAutostart(val);
    } finally {
      setAutostartBusy(false);
    }
  };

  const handleExport = async () => {
    setBackupBusy(true);
    try {
      await onExportSettings();
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBackupBusy(true);
    try {
      const text = await file.text();
      await onImportSettings(text);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetBusy(true);
    try {
      await onResetSettings();
      setConfirmReset(false);
    } finally {
      setResetBusy(false);
    }
  };

  const currentLangSetting: LanguageMode = settings.language || "system";

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">
          {tr("Ayarlar", "Settings")}
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          {tr(
            "Görünüm, dil, başlangıç otomasyonu, yedekleme ve güncelleme tercihlerini yönetin.",
            "Manage appearance, language, startup automation, JSON backup, and update preferences."
          )}
        </p>
      </div>

      {/* Internal Sub-Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          const showUpdateBadge =
            tab.id === "updates" && Boolean(updateCheck?.updateAvailable);

          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                active
                  ? "bg-zinc-950 text-white dark:bg-white dark:text-black shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {showUpdateBadge && (
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                    active
                      ? "bg-white/20 text-white dark:bg-black/15 dark:text-black"
                      : "bg-zinc-950 text-white dark:bg-white dark:text-black"
                  }`}
                >
                  {tr("Yeni", "New")}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Appearance, Language & Window Behavior */}
      {subTab === "appearance" && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                {tr("Görünüm ve Tema", "Appearance & Theme")}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  "Monokrom siyah-beyaz arayüz ve özel başlık çubuğu için görünüm seçin.",
                  "Choose your monochrome theme for the interface and custom window titlebar."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = settings.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() =>
                      onUpdateSettings({ ...settings, theme: opt.id })
                    }
                    className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                      active
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white shadow-sm"
                        : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                          active
                            ? "bg-white/15 text-white dark:bg-black/10 dark:text-black"
                            : "bg-zinc-200/80 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          active
                            ? "bg-white border-white text-black dark:bg-black dark:border-black dark:text-white"
                            : "border-zinc-300 dark:border-zinc-700"
                        }`}
                      >
                        {active && (
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        )}
                      </div>
                    </div>
                    <div className="text-xs font-semibold mt-3">
                      {opt.title}
                    </div>
                    <p
                      className={`text-[11px] mt-1 leading-relaxed ${
                        active
                          ? "text-zinc-300 dark:text-zinc-600"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* v1.0.7 Language Selector */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-zinc-900 dark:text-white" />
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Uygulama Dili", "Application Language")}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Türkçe ve İngilizce arasında anında geçiş yapın veya Windows sistem dilini takip edin.",
                    "Switch instantly between Turkish and English, or follow your Windows language automatically."
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = currentLangSetting === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ ...settings, language: opt.id })
                    }
                    className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                      active
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white shadow-sm"
                        : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{opt.title}</span>
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          active
                            ? "bg-white border-white text-black dark:bg-black dark:border-black dark:text-white"
                            : "border-zinc-300 dark:border-zinc-700"
                        }`}
                      >
                        {active && (
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        )}
                      </div>
                    </div>
                    <p
                      className={`text-[11px] mt-1.5 leading-relaxed ${
                        active
                          ? "text-zinc-300 dark:text-zinc-600"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {tr("Pencere & Sistem Tepsisi", "Window & System Tray")}
              </h3>
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Pencere Kapanış Davranışı",
                    "Window Close Behavior"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Sağ üstteki Kapat (X) düğmesine basıldığında ne yapılacağını seçin. Tek Örnek Kilidi sayesinde tepsideyken kısayoldan tekrar açıldığında yeni kopya yerine mevcut pencere öne gelir.",
                    "Choose what happens when you click Close (X). Single-Instance Lock ensures relaunching from shortcuts brings back the existing window instead of stacking tray icons."
                  )}
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 shrink-0">
                {(
                  [
                    {
                      id: "tray" as CloseBehavior,
                      label: tr("Tepsiye Küçült", "To Tray"),
                    },
                    {
                      id: "ask" as CloseBehavior,
                      label: tr("Her Zaman Sor", "Always Ask"),
                    },
                    {
                      id: "exit" as CloseBehavior,
                      label: tr("Tamamen Kapat", "Exit App"),
                    },
                  ] as const
                ).map((opt) => {
                  const active =
                    (settings.closeBehavior ||
                      (settings.minimizeToTray ? "tray" : "exit")) === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          closeBehavior: opt.id,
                          minimizeToTray: opt.id !== "exit",
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Sistem Tepsisinde Küçültülmüş Başla",
                    "Start Minimized to System Tray"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Uygulama açıldığında pencereyi göstermeden doğrudan sistem tepsisine yerleşir.",
                    "Starts directly in the system tray without showing the main window."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.startMinimizedToTray}
                onChange={(startMinimizedToTray) =>
                  onUpdateSettings({ ...settings, startMinimizedToTray })
                }
              />
            </div>

            <div className="px-5 py-3 bg-zinc-50/70 dark:bg-black/40 text-[11px] text-zinc-500 dark:text-zinc-400 rounded-b-2xl">
              {tr(
                "Pencere boyutu, konumu ve tam ekran durumu her değiştiğinde otomatik hatırlanır; ikinci ekran çıkarılırsa pencere güvenle ana ekrana ortalanır.",
                "Window size, coordinates, and maximized state are persisted automatically with multi-monitor safety."
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Startup, Watchdog, Sleep/Network Recovery, Global Hotkey & Notifications */}
      {subTab === "automation" && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {tr("Başlangıç & Otomasyon (Anlık Mod)", "Startup & Automation (Instant Mode)")}
              </h3>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Windows Başlangıcında Tepside Otomatik Başlat (UAC'siz)",
                    "Auto-Start in System Tray on Windows Login (UAC-Free)"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Windows Görev Zamanlayıcı ile oturum açıldığında UAC onayı istemeden sistem tepsisinde sessizce başlar ve bağlanır.",
                    "Uses Windows Task Scheduler to launch silently in the tray at logon without a UAC prompt."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={Boolean(status?.autostartEnabled)}
                disabled={autostartBusy || !status?.isAdmin}
                onChange={handleAutostart}
              />
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Uygulama Açılışında Otomatik Bağlan",
                    "Auto-Connect on Application Launch"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "peepDPI her açıldığında seçili profili otomatik olarak Anlık Modda başlatır.",
                    "Automatically starts the selected profile in Instant Mode whenever peepDPI opens."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.autoConnectOnLaunch}
                onChange={(autoConnectOnLaunch) =>
                  onUpdateSettings({ ...settings, autoConnectOnLaunch })
                }
              />
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {tr("Otomatik Yeniden Başlatma (Watchdog)", "Auto-Restart Watchdog")}
                  </h4>
                  {status && status.watchdogRestarts > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {status.watchdogRestarts} {tr("kurtarma", "recoveries")}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Anlık Mod çalışırken motor beklenmedik şekilde kapanırsa otomatik olarak yeniden başlatır (en fazla 5 deneme).",
                    "Automatically restarts the engine if it exits unexpectedly while Instant Mode is active (up to 5 retries)."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.watchdogEnabled}
                onChange={(watchdogEnabled) =>
                  onUpdateSettings({ ...settings, watchdogEnabled })
                }
              />
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Uyku Modu & Ağ Değişikliğinde Otomatik Yenileme",
                    "Auto-Refresh After Sleep & Network Switches"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Bilgisayar uykudan uyandığında veya Wi-Fi / Ethernet ağı değiştiğinde WinDivert ve GoodbyeDPI bağlantısını otomatik tazeleyerek kopmaları önler.",
                    "Automatically refreshes WinDivert and GoodbyeDPI when resuming from Sleep/Hibernate or switching Wi-Fi/Ethernet networks."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.autoRecoverNetwork}
                onChange={(autoRecoverNetwork) =>
                  onUpdateSettings({ ...settings, autoRecoverNetwork })
                }
              />
            </div>
          </section>

          {/* Global Hotkey Card */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Keyboard className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {tr(
                    "Global Kısayol Tuşu (Arka Plandan Bağlan / Kes)",
                    "Global Hotkey (Background Connect / Disconnect)"
                  )}
                </h3>
              </div>
              <span
                className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                  settings.hotkeyEnabled && status?.hotkeyRegistered
                    ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                    : "bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {!settings.hotkeyEnabled
                  ? tr("Kapalı", "Disabled")
                  : status?.hotkeyRegistered
                  ? `${tr("Aktif", "Active")} · ${status.hotkeyShortcut}`
                  : status?.hotkeyError
                  ? tr("Çakışma", "Conflict")
                  : settings.hotkeyShortcut}
              </span>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Global Bağlan / Kes Kısayolunu Etkinleştir",
                    "Enable Global Connect / Disconnect Hotkey"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "peepDPI sistem tepsisindeyken veya başka bir uygulama açıkken tek tuş kombinasyonuyla bağlantıyı açıp kapatır.",
                    "Toggle connectivity from any window or while minimized to the system tray."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.hotkeyEnabled}
                onChange={(hotkeyEnabled) =>
                  onUpdateSettings({ ...settings, hotkeyEnabled })
                }
              />
            </div>

            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Kayıtlı Kısayol:", "Assigned Shortcut:")}
                  </span>
                  <kbd className="font-mono text-xs font-bold px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-black border border-zinc-300 dark:border-zinc-700 text-zinc-950 dark:text-white">
                    {recordingHotkey
                      ? tr(
                          "Tuş kombinasyonuna basın... (ESC: İptal)",
                          "Press key combination... (ESC to cancel)"
                        )
                      : settings.hotkeyShortcut || "Ctrl+Alt+P"}
                  </kbd>
                </div>

                <button
                  type="button"
                  onClick={() => setRecordingHotkey((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    recordingHotkey
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                      : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white"
                  }`}
                >
                  {recordingHotkey
                    ? tr("Dinleniyor...", "Listening...")
                    : tr("Kısayolu Değiştir", "Change Shortcut")}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-zinc-500">
                  {tr("Hızlı seçim:", "Quick presets:")}
                </span>
                {HOTKEY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setRecordingHotkey(false);
                      onUpdateSettings({
                        ...settings,
                        hotkeyEnabled: true,
                        hotkeyShortcut: preset,
                      });
                    }}
                    className={`font-mono text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                      settings.hotkeyShortcut === preset &&
                      settings.hotkeyEnabled
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                        : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {settings.hotkeyEnabled && status?.hotkeyError && (
                <p className="text-[11px] font-medium text-zinc-900 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2">
                  {status.hotkeyError}
                </p>
              )}
            </div>
          </section>

          {/* Desktop Notifications Card */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {tr(
                    "İsteğe Bağlı Masaüstü Bildirimleri (Windows)",
                    "Optional Desktop Notifications (Windows)"
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleTestNotification}
                disabled={notifTestBusy || !settings.notificationsEnabled}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-[11px] font-medium cursor-pointer disabled:opacity-40"
              >
                {notifTestBusy ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Bell className="w-3 h-3" />
                )}
                {tr("Test Bildirimi Gönder", "Send Test Notification")}
              </button>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Windows Masaüstü Bildirimleri", "Windows Desktop Notifications")}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Watchdog toparlama, bağlantı kopması/kısayol geçişi ve yeni sürüm uyarılarını Windows bildirim merkezinde gösterir.",
                    "Displays Watchdog recovery, connection/hotkey toggle, and update notifications in Windows Action Center."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.notificationsEnabled}
                onChange={(notificationsEnabled) =>
                  onUpdateSettings({ ...settings, notificationsEnabled })
                }
              />
            </div>

            {settings.notificationsEnabled && (
              <div className="p-5 space-y-3 bg-zinc-50/50 dark:bg-black/30">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {tr(
                        "Watchdog & Ağ Toparlama Bildirimleri",
                        "Watchdog & Network Recovery Notifications"
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {tr(
                        "Motor otomatik yeniden başlatıldığında, uyku sonrası tazeleme yapıldığında veya deneme limiti dolduğunda bildirir.",
                        "Notifies when the engine is auto-restarted or refreshed after sleep/network changes."
                      )}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.notifyOnWatchdog}
                    onChange={(notifyOnWatchdog) =>
                      onUpdateSettings({ ...settings, notifyOnWatchdog })
                    }
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {tr(
                        "Bağlantı Kopması & Global Kısayol Bildirimleri",
                        "Disconnect & Global Hotkey Notifications"
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {tr(
                        "Motor beklenmedik kapanırsa veya global kısayolla bağlanıp/kesildiğinde bildirir.",
                        "Notifies on unexpected disconnects or background global hotkey toggles."
                      )}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.notifyOnDisconnect}
                    onChange={(notifyOnDisconnect) =>
                      onUpdateSettings({ ...settings, notifyOnDisconnect })
                    }
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {tr("Yeni Güncelleme Bildirimleri", "New Release Notifications")}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {tr(
                        "GitHub Releases üzerinde yeni bir peepDPI sürümü bulunduğunda bildirir.",
                        "Notifies when a newer peepDPI release is published on GitHub Releases."
                      )}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.notifyOnUpdate}
                    onChange={(notifyOnUpdate) =>
                      onUpdateSettings({ ...settings, notifyOnUpdate })
                    }
                  />
                </label>
              </div>
            )}
          </section>

          {/* v1.0.8 Card 1: Wi-Fi / Per-Network Profile Rules */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Wifi className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {tr(
                    "Wi-Fi / Ağ Bazlı Otomatik Profil Kuralları",
                    "Wi-Fi / Per-Network Automatic Profile Rules"
                  )}
                </h3>
              </div>
              <ToggleSwitch
                checked={settings.networkRulesEnabled}
                onChange={(networkRulesEnabled) =>
                  onUpdateSettings({ ...settings, networkRulesEnabled })
                }
              />
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Bağlandığınız Wi-Fi (SSID) veya Ethernet ağı adına göre otomatik olarak seçili profile geçer ya da korumayı durdurur. `iPhone*` veya `*Misafir*` gibi joker desenler desteklenir.",
                  "Automatically switches to a specific profile or stops protection based on your active Wi-Fi SSID or Ethernet network name. Wildcards like `iPhone*` or `*Guest*` are supported."
                )}
              </p>

              {/* Current Network Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] text-zinc-500">
                    {tr("Mevcut Ağ:", "Current Network:")}
                  </span>
                  <span className="text-xs font-mono font-semibold text-zinc-950 dark:text-white truncate">
                    {currentNetworkName || tr("Algılanamadı", "Not detected")}
                  </span>
                  {activeNetwork && activeNetwork.connectionType !== "unknown" && (
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300">
                      {activeNetwork.connectionType === "wifi" ? "Wi-Fi" : "Ethernet"}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onRefreshNetwork}
                    disabled={refreshingNetwork}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${refreshingNetwork ? "animate-spin" : ""}`}
                    />
                    {tr("Yenile", "Refresh")}
                  </button>
                  {currentNetworkName && (
                    <button
                      type="button"
                      onClick={() => setNetRuleName(currentNetworkName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-black text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      {tr("Bu Ağı Kullan", "Use This Network")}
                    </button>
                  )}
                </div>
              </div>

              {/* Rule Builder */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={netRuleName}
                  onChange={(e) => setNetRuleName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddNetworkRule();
                    }
                  }}
                  placeholder={tr("Ağ adı (ör. Ev-WiFi, iPhone*)", "Network name (e.g. Home-WiFi, iPhone*)")}
                  className="sm:col-span-5 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
                <select
                  value={netRuleAction}
                  onChange={(e) =>
                    setNetRuleAction(e.target.value as "profile" | "stop")
                  }
                  className="sm:col-span-3 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white cursor-pointer"
                >
                  <option value="profile">
                    {tr("Profili Başlat", "Switch Profile")}
                  </option>
                  <option value="stop">
                    {tr("Korumayı Durdur", "Stop Protection")}
                  </option>
                </select>
                {netRuleAction === "profile" ? (
                  <select
                    value={netRuleProfileId}
                    onChange={(e) => setNetRuleProfileId(e.target.value)}
                    className="sm:col-span-3 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white cursor-pointer"
                  >
                    {localizedProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortLabel}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="sm:col-span-3 flex items-center px-3 rounded-xl bg-zinc-50/70 dark:bg-black/40 border border-dashed border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
                    {tr("Anlık Mod durur", "Stops Instant Mode")}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleAddNetworkRule}
                  disabled={!netRuleName.trim()}
                  className="sm:col-span-1 inline-flex items-center justify-center rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold py-2 cursor-pointer disabled:opacity-40"
                  title={tr("Kural Ekle", "Add Rule")}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Saved Rules List */}
              {settings.networkRules.length > 0 ? (
                <div className="space-y-1.5">
                  {settings.networkRules.map((rule) => {
                    const prof = localizedProfiles.find(
                      (p) => p.id === rule.profileId
                    );
                    return (
                      <div
                        key={rule.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Wifi className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                          <span className="font-mono font-semibold text-zinc-950 dark:text-white truncate">
                            {rule.networkName}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-200/80 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 truncate">
                            {rule.action === "stop"
                              ? tr("Korumayı Durdur", "Stop Protection")
                              : prof?.shortLabel || rule.profileId}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveNetworkRule(rule.id)}
                          className="text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer shrink-0"
                          title={tr("Kuralı sil", "Delete rule")}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  {tr(
                    "Henüz ağ kuralı eklenmedi. Örneğin okul veya iş ağı için 'Korumayı Durdur', ev Wi-Fi ağı için çalışan profilinizi tanımlayabilirsiniz.",
                    "No network rules yet. For example, set 'Stop Protection' on office/school Wi-Fi and assign your best profile to home Wi-Fi."
                  )}
                </p>
              )}
            </div>
          </section>

          {/* v1.0.8 Card 2: Process Watcher & Anti-Cheat Protection */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Cpu className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {tr(
                    "Uygulama Algılayıcı (Process Watcher & Anti-Cheat)",
                    "Process Watcher (Auto-Trigger & Anti-Cheat Protection)"
                  )}
                </h3>
                {status?.pausedByProcess && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-950 text-white dark:bg-white dark:text-black">
                    {tr("Duraklatıldı:", "Paused:")} {status.pausedByProcess}
                  </span>
                )}
                {!status?.pausedByProcess && status?.triggeredByProcess && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100">
                    {tr("Tetiklendi:", "Triggered:")} {status.triggeredByProcess}
                  </span>
                )}
              </div>
              <ToggleSwitch
                checked={settings.processWatcherEnabled}
                onChange={(processWatcherEnabled) =>
                  onUpdateSettings({ ...settings, processWatcherEnabled })
                }
              />
            </div>

            <div className="p-5 space-y-5">
              {/* Sub-block 1: Auto-Trigger Apps */}
              <div className="space-y-2.5">
                <div>
                  <h4 className="text-xs font-semibold text-zinc-950 dark:text-white">
                    {tr(
                      "Otomatik Başlatma Uygulamaları",
                      "Auto-Start Trigger Processes"
                    )}
                  </h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {tr(
                      "Aşağıdaki uygulamalardan biri açıldığında peepDPI seçili profille otomatik olarak bağlanır.",
                      "Automatically starts peepDPI with your selected profile whenever any of these apps launch."
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {TRIGGER_PROCESS_PRESETS.map((proc) => {
                    const active = settings.triggerProcesses.includes(proc);
                    return (
                      <button
                        key={proc}
                        type="button"
                        onClick={() =>
                          handleToggleProcessChip("triggerProcesses", proc)
                        }
                        className={`inline-flex items-center gap-1 font-mono text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                            : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400"
                        }`}
                      >
                        {active ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                        {proc}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={triggerInput}
                    onChange={(e) => setTriggerInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomProcess("triggerProcesses", triggerInput, () =>
                          setTriggerInput("")
                        );
                      }
                    }}
                    placeholder={tr(
                      "Özel işlem adı ekle (ör. spotify.exe)",
                      "Add custom process (e.g. spotify.exe)"
                    )}
                    className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleAddCustomProcess("triggerProcesses", triggerInput, () =>
                        setTriggerInput("")
                      )
                    }
                    disabled={!triggerInput.trim()}
                    className="px-3.5 py-1.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {tr("Ekle", "Add")}
                  </button>
                </div>

                {settings.triggerProcesses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {settings.triggerProcesses.map((proc) => (
                      <span
                        key={proc}
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                      >
                        {proc}
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleProcessChip("triggerProcesses", proc)
                          }
                          className="text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      {tr(
                        "Tetikleyici uygulamalar kapanınca bağlantıyı otomatik durdur",
                        "Auto-stop connection when trigger apps close"
                      )}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.triggerAutoStop}
                    onChange={(triggerAutoStop) =>
                      onUpdateSettings({ ...settings, triggerAutoStop })
                    }
                  />
                </label>
              </div>

              {/* Sub-block 2: Game / Anti-Cheat Protection */}
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-950 dark:text-white flex items-center gap-1.5">
                      <Gamepad2 className="w-3.5 h-3.5" />
                      {tr(
                        "Oyun & Anti-Cheat Uyumluluk Koruması",
                        "Game & Anti-Cheat Protection"
                      )}
                    </h4>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {tr(
                        "Vanguard, FACEIT gibi anti-cheat veya rekabetçi oyunlar çalışırken WinDivert çakışmasını ve ping dalgalanmasını önler; oyun kapanınca otomatik geri döner.",
                        "Prevents WinDivert conflicts and latency spikes while Vanguard, FACEIT, or competitive games run; resumes automatically after closing."
                      )}
                    </p>
                  </div>

                  <div className="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ...settings, pauseAction: "stop" })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        settings.pauseAction === "stop"
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : "text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      {tr("Geçici Durdur", "Pause Mode")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          pauseAction: "blacklist",
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        settings.pauseAction === "blacklist"
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : "text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      {tr("Sadece Blacklist", "Blacklist Only")}
                    </button>
                  </div>
                </div>

                {settings.pauseAction === "blacklist" &&
                  settings.blacklistDomains.length === 0 && (
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2">
                      {tr(
                        "Not: Domain listeniz şu an boş olduğu için oyun algılandığında güvenli olarak geçici durdurma uygulanır. Profiller → Blacklist sekmesinden domain ekleyebilirsiniz.",
                        "Note: Your Blacklist is currently empty, so peepDPI will safely fall back to pausing until you add domains under Profiles → Blacklist."
                      )}
                    </p>
                  )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {PAUSE_PROCESS_PRESETS.map((proc) => {
                    const active = settings.pauseProcesses.includes(proc);
                    return (
                      <button
                        key={proc}
                        type="button"
                        onClick={() =>
                          handleToggleProcessChip("pauseProcesses", proc)
                        }
                        className={`inline-flex items-center gap-1 font-mono text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                            : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400"
                        }`}
                      >
                        {active ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                        {proc}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pauseInput}
                    onChange={(e) => setPauseInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomProcess("pauseProcesses", pauseInput, () =>
                          setPauseInput("")
                        );
                      }
                    }}
                    placeholder={tr(
                      "Duraklatılacak oyun/anti-cheat ekle (ör. cs2.exe)",
                      "Add game/anti-cheat process (e.g. cs2.exe)"
                    )}
                    className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleAddCustomProcess("pauseProcesses", pauseInput, () =>
                        setPauseInput("")
                      )
                    }
                    disabled={!pauseInput.trim()}
                    className="px-3.5 py-1.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {tr("Ekle", "Add")}
                  </button>
                </div>

                {settings.pauseProcesses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {settings.pauseProcesses.map((proc) => (
                      <span
                        key={proc}
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                      >
                        {proc}
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleProcessChip("pauseProcesses", proc)
                          }
                          className="text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* v1.0.8 Card 3: Smart Profile Failover */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Repeat className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {tr(
                    "Akıllı Yedek Profil (Smart Failover)",
                    "Smart Profile Failover"
                  )}
                </h3>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onRunManualFailover}
                  disabled={failoverBusy || !status?.isAdmin || Boolean(status?.testing)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-[11px] font-medium cursor-pointer disabled:opacity-40"
                >
                  {failoverBusy ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Repeat className="w-3 h-3" />
                  )}
                  {tr("Şimdi Yedek Profile Geç", "Run Failover Now")}
                </button>
                <ToggleSwitch
                  checked={settings.failoverEnabled}
                  onChange={(failoverEnabled) =>
                    onUpdateSettings({ ...settings, failoverEnabled })
                  }
                />
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xl">
                  {tr(
                    `Bağlıyken hedef adresi (${settings.testUrl || "https://discord.com"}) periyodik olarak yoklar; 2 ardışık deneme başarısız olursa aşağıdaki sıradaki çalışan ilk yedek profile otomatik geçer.`,
                    `Periodically checks ${settings.testUrl || "https://discord.com"} while connected; after 2 consecutive failures, automatically switches to the first working backup profile below.`
                  )}
                </p>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-zinc-500">
                    {tr("Kontrol Aralığı:", "Check Interval:")}
                  </span>
                  <select
                    value={settings.failoverIntervalMinutes}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        failoverIntervalMinutes: Number(e.target.value) || 5,
                      })
                    }
                    className="bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs font-mono text-zinc-900 dark:text-zinc-100 cursor-pointer"
                  >
                    {FAILOVER_INTERVAL_OPTIONS.map((mins) => (
                      <option key={mins} value={mins}>
                        {mins} {tr("dk", "min")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Add Profile to Chain */}
              {availableFailoverProfiles.length > 0 && (
                <div className="flex gap-2">
                  <select
                    value={failoverPickId || availableFailoverProfiles[0]?.id || ""}
                    onChange={(e) => setFailoverPickId(e.target.value)}
                    className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 cursor-pointer"
                  >
                    {availableFailoverProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddFailoverProfile}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {tr("Zincire Ekle", "Add to Chain")}
                  </button>
                </div>
              )}

              {/* Ordered Fallback Chain */}
              {settings.failoverProfileIds.length > 0 ? (
                <div className="space-y-1.5">
                  {settings.failoverProfileIds.map((pid, idx) => {
                    const prof = localizedProfiles.find((p) => p.id === pid);
                    return (
                      <div
                        key={pid}
                        className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-zinc-950 text-white dark:bg-white dark:text-black font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {prof?.name || pid}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveFailoverProfile(idx, -1)}
                            className="p-1 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            title={tr("Yukarı taşı", "Move up")}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === settings.failoverProfileIds.length - 1}
                            onClick={() => handleMoveFailoverProfile(idx, 1)}
                            className="p-1 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            title={tr("Aşağı taşı", "Move down")}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveFailoverProfile(pid)}
                            className="p-1 rounded-md text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                            title={tr("Kaldır", "Remove")}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  {tr(
                    "Yedek profil zinciri boş. Otomatik failover için en az 2 profil eklemeniz önerilir (manuel tetikleme tüm hazır profilleri dener).",
                    "Failover chain is empty. Add at least 2 backup profiles for automatic failover (manual failover tries all built-in profiles)."
                  )}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: General, Backup & Factory Reset */}
      {subTab === "general" && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {tr("Çalışma Modu, Test & Sistem Yolu", "Run Mode, Probe Target & Core Path")}
              </h3>
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Varsayılan Çalışma Modu", "Default Run Mode")}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Kontrol Paneli açıldığında seçili olacak çalışma yöntemi.",
                    "Preferred execution mode selected by default on the Dashboard."
                  )}
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800">
                <button
                  onClick={() =>
                    onUpdateSettings({ ...settings, runMode: "instant" })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    settings.runMode === "instant"
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  {tr("Anlık Mod", "Instant Mode")}
                </button>
                <button
                  onClick={() =>
                    onUpdateSettings({ ...settings, runMode: "service" })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    settings.runMode === "service"
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                  }`}
                >
                  <Server className="w-3.5 h-3.5" />
                  {tr("Windows Servisi", "Windows Service")}
                </button>
              </div>
            </div>

            <div className="p-5 space-y-2.5">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Varsayılan Bağlantı Test Hedefi", "Default Connectivity Probe URL")}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Hızlı erişim kontrolü ve Otomatik Profil Testi için başlangıç URL adresi.",
                    "Default URL used for Quick Probe and Smart Auto Benchmark."
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={testUrlDraft}
                  onChange={(e) => setTestUrlDraft(e.target.value)}
                  placeholder="https://discord.com"
                  className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                />
                <button
                  onClick={handleSaveTestUrl}
                  className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  {savedUrl ? tr("Kaydedildi", "Saved") : tr("Kaydet", "Save")}
                </button>
              </div>
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("İlk Kurulum Sihirbazı", "First-Run Setup Wizard")}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "3 adımlı rehberle İSS'nize en uygun profili yeniden test edip başlangıç ve DoH tercihlerinizi yapılandırabilirsiniz.",
                    "Re-open the 3-step setup wizard to benchmark profiles and configure startup & DoH options."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                {tr("Sihirbazı Aç", "Open Wizard")}
              </button>
            </div>

            {status?.binaryDir && (
              <div className="p-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    {tr("Çekirdek Klasörü:", "Engine Directory:")}{" "}
                  </span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200 break-all">
                    {status.binaryDir}
                  </span>
                </div>
                <button
                  onClick={handleCopyBinaryDir}
                  className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer shrink-0"
                >
                  {copiedPath ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> {tr("Kopyalandı", "Copied")}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> {tr("Yolu Kopyala", "Copy Path")}
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Backup, Restore & Factory Reset Card */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="px-5 py-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {tr("Yedekleme & Fabrika Ayarlarına Sıfırlama", "Backup & Factory Reset")}
              </h3>
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-lg">
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Ayarları Yedekle / Geri Yükle (JSON)", "Backup / Restore Settings (JSON)")}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Seçili profil, özel profiller, Blacklist alan adları, kısayol ve tüm tercihlerinizi JSON dosyası olarak dışa aktarın veya format sonrası tek tıkla geri yükleyin.",
                    "Export your selected profile, custom profiles, Blacklist domains, hotkey, and all preferences as a validated JSON file."
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={backupBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {backupBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileDown className="w-3.5 h-3.5" />
                  )}
                  {tr("Dışa Aktar (.json)", "Export (.json)")}
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  disabled={backupBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {tr("Yedekten Geri Yükle", "Import Backup")}
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="max-w-lg">
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {tr("Fabrika Ayarlarına Sıfırla", "Reset to Factory Defaults")}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {tr(
                      "Tüm ayarları, özel profilleri, Blacklist kurallarını ve pencere konumunu ilk kurulum varsayılanlarına döndürür.",
                      "Resets all settings, custom profiles, Blacklist rules, and saved window coordinates to defaults."
                    )}
                  </p>
                </div>
                {!confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    disabled={resetBusy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {tr("Ayarları Sıfırla", "Reset Settings")}
                  </button>
                )}
              </div>

              {confirmReset && (
                <div className="rounded-xl bg-zinc-100 dark:bg-black border border-zinc-300 dark:border-zinc-700 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2 text-xs text-zinc-800 dark:text-zinc-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {tr(
                        "Özel profiller ve Blacklist dahil tüm yerel peepDPI ayarlarınız varsayılana sıfırlanacak. Devam edilsin mi?",
                        "All local peepDPI settings including custom profiles and Blacklist will be reset to defaults. Continue?"
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      disabled={resetBusy}
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                    >
                      {tr("Vazgeç", "Cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      disabled={resetBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {resetBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                      {tr("Evet, Sıfırla", "Yes, Reset")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: Updates & About */}
      {subTab === "updates" && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "Açılışta Otomatik Güncelleme Kontrolü",
                    "Auto-Check for Updates on Launch"
                  )}
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "peepDPI açıldığında GitHub Releases üzerinden yeni sürüm olup olmadığını arka planda denetler.",
                    "Checks GitHub Releases in the background on startup for newer versions."
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.autoCheckUpdates}
                onChange={(autoCheckUpdates) =>
                  onUpdateSettings({ ...settings, autoCheckUpdates })
                }
              />
            </div>

            <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-black/50 flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400 rounded-b-2xl">
              <RefreshCw className="w-4 h-4 text-zinc-900 dark:text-white shrink-0 mt-0.5" />
              <span>
                <strong className="text-zinc-950 dark:text-white">
                  {tr("Otomatik Güncelleme:", "Automatic Updates:")}
                </strong>{" "}
                {tr(
                  "Yeni sürüm kurulduğunda tüm profil ve ayarlarınız korunarak sessizce güncellenir ve uygulama otomatik olarak yeniden başlatılır.",
                  "New versions verify SHA-256 checksums, preserve all your settings and profiles, and restart automatically."
                )}
              </span>
            </div>
          </section>

          {/* About & Live Update Action Card */}
          <section className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-black shrink-0">
                  <img
                    src={peepLogo}
                    alt="peepDPI"
                    className="w-full h-full object-cover"
                    draggable={false}
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                      {status?.edition === "global"
                        ? "peepDPI Global"
                        : "peepDPI"}
                    </h3>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300">
                      v{APP_VERSION}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {tr(
                      "© 2026 Emir Can (peepDPI) · Tüm Hakları Saklıdır · SHA-256 Doğrulamalı Güncelleyici",
                      "© 2026 Emir Can (peepDPI) · All Rights Reserved · SHA-256 Verified Updater"
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={onCheckUpdates}
                  disabled={checkingUpdate || downloadingUpdate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {checkingUpdate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  {tr("Güncelleme Denetle", "Check for Updates")}
                </button>
                <button
                  onClick={() => onNavigate("changelog")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  {tr("Sürüm Notları", "Release Notes")}
                </button>
                <button
                  onClick={() => onOpenExternal(GITHUB_REPO_URL)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  GitHub
                </button>
                {status && !status.isAdmin && (
                  <button
                    onClick={onRelaunchAdmin}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {tr("Yönetici Başlat", "Run as Admin")}
                  </button>
                )}
              </div>
            </div>

            {updateCheck?.updateAvailable && (
              <div className="rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span>
                      {tr("Yeni sürüm hazır:", "New version ready:")}{" "}
                      {updateCheck.latestVersion}
                    </span>
                    {updateCheck.checksumUrl && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/15 dark:bg-black/15">
                        <ShieldCheck className="w-3 h-3" /> SHA-256
                      </span>
                    )}
                  </div>
                  {updateCheck.downloadUrl && updateCheck.assetName ? (
                    <button
                      onClick={() =>
                        onInstallUpdate(
                          updateCheck.downloadUrl!,
                          updateCheck.assetName!,
                          updateCheck.checksumUrl
                        )
                      }
                      disabled={downloadingUpdate}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {downloadingUpdate
                        ? tr("Güncelleniyor...", "Updating...")
                        : tr("Güncelle ve Yeniden Başlat", "Update & Restart")}
                    </button>
                  ) : (
                    <button
                      onClick={() => onOpenExternal(updateCheck.htmlUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white text-xs font-semibold cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {tr("GitHub'da Aç", "Open on GitHub")}
                    </button>
                  )}
                </div>
                {downloadingUpdate && downloadProgress && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono opacity-80">
                      {downloadProgress.status}
                    </div>
                    <div className="h-1.5 rounded-full bg-white/20 dark:bg-black/20 overflow-hidden">
                      <div
                        className="h-full bg-white dark:bg-black transition-all duration-150"
                        style={{
                          width: `${Math.min(100, Math.max(4, downloadProgress.percent))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

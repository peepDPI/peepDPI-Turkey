import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Headphones,
  LifeBuoy,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  localizeDefenderStatus,
  localizeDiagnostics,
  localizeDetailText,
  localizeLogEntry,
  localizeLogMessage,
  localizeRecoveryReport,
  useI18n,
} from "../i18n";
import SubTabs, { type SubTabItem } from "./SubTabs";
import type {
  BrowserQuicStatus,
  DefenderExclusionStatus,
  DiagnosticsReport,
  DiscordRepairReport,
  DiscordVoiceReport,
  EmergencyRecoveryReport,
  LogEntry,
} from "../types";

type DiagnosticsSubTab = "checks" | "recovery" | "apps" | "logs";

interface DiagnosticsLogsViewProps {
  isAdmin: boolean;
  diagnostics: DiagnosticsReport | null;
  diagLoading: boolean;
  defenderStatus: DefenderExclusionStatus | null;
  defenderBusy: boolean;
  recoveryBusy: boolean;
  recoveryReport: EmergencyRecoveryReport | null;
  discordRepairBusy: boolean;
  discordRepairReport: DiscordRepairReport | null;
  browserQuicStatus: BrowserQuicStatus | null;
  quicBusy: boolean;
  voiceBusy: boolean;
  voiceReport: DiscordVoiceReport | null;
  logs: LogEntry[];
  onRunDiagnostics: () => void;
  onClearLogs: () => void;
  onRelaunchAdmin: () => void;
  onCleanWinDivert: () => void;
  onToggleDefenderExclusion: (add: boolean) => Promise<void>;
  onRunEmergencyRecovery: () => Promise<void>;
  onRunDiscordRepair: (autoFix: boolean) => Promise<void>;
  serviceBusy: boolean;
  onApplyRepairToService: () => Promise<void>;
  onRefreshQuicStatus: () => void;
  onSetBrowserQuic: (browserId: string, disableQuic: boolean) => Promise<void>;
  onSetAllBrowsersQuic: (disableQuic: boolean) => Promise<void>;
  onRunDiscordVoiceCheck: () => Promise<void>;
  onOpenBugReport: () => void;
}

const LEVEL_STYLES: Record<LogEntry["level"], string> = {
  info: "text-zinc-700 dark:text-zinc-300",
  success: "text-zinc-950 dark:text-white font-medium",
  warn: "text-zinc-800 dark:text-zinc-200 underline decoration-dotted underline-offset-2",
  error: "text-zinc-950 dark:text-white font-semibold",
  proc: "text-zinc-600 dark:text-zinc-400",
};

const LEVEL_BADGE: Record<LogEntry["level"], string> = {
  info: "bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  success: "bg-zinc-950 text-white dark:bg-white dark:text-black",
  warn: "bg-zinc-300 text-zinc-900 dark:bg-zinc-700 dark:text-white",
  error: "bg-zinc-950 text-white dark:bg-white dark:text-black",
  proc: "bg-zinc-100 text-zinc-600 border border-zinc-300 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700",
};

export function DiagnosticsLogsView({
  isAdmin,
  diagnostics,
  diagLoading,
  defenderStatus,
  defenderBusy,
  recoveryBusy,
  recoveryReport,
  discordRepairBusy,
  discordRepairReport,
  browserQuicStatus,
  quicBusy,
  voiceBusy,
  voiceReport,
  logs,
  onRunDiagnostics,
  onClearLogs,
  onRelaunchAdmin,
  onCleanWinDivert,
  onToggleDefenderExclusion,
  onRunEmergencyRecovery,
  onRunDiscordRepair,
  serviceBusy,
  onApplyRepairToService,
  onRefreshQuicStatus,
  onSetBrowserQuic,
  onSetAllBrowsersQuic,
  onRunDiscordVoiceCheck,
  onOpenBugReport,
}: DiagnosticsLogsViewProps) {
  const { lang, tr } = useI18n();
  const localizedDiag = useMemo(
    () => localizeDiagnostics(diagnostics, lang),
    [diagnostics, lang]
  );
  const localizedDefender = useMemo(
    () => localizeDefenderStatus(defenderStatus, lang),
    [defenderStatus, lang]
  );
  const localizedRecovery = useMemo(
    () => localizeRecoveryReport(recoveryReport, lang),
    [recoveryReport, lang]
  );
  const [subTab, setSubTab] = useState<DiagnosticsSubTab>("checks");
  const [filterLevel, setFilterLevel] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [copiedDir, setCopiedDir] = useState(false);
  const [confirmDefender, setConfirmDefender] = useState(false);
  const [confirmRecovery, setConfirmRecovery] = useState(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const localizedLogs = useMemo(
    () => logs.map((entry) => localizeLogEntry(entry, lang)),
    [logs, lang]
  );

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return localizedLogs.filter((entry) => {
      if (filterLevel !== "all" && entry.level !== filterLevel) return false;
      if (
        q &&
        !entry.message.toLowerCase().includes(q) &&
        !entry.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [localizedLogs, filterLevel, query]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [filteredLogs.length]);

  const handleCopyLogs = async () => {
    const text = filteredLogs
      .map(
        (l) =>
          `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`
      )
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 1800);
  };

  const handleCopyBinaryDir = async () => {
    if (!diagnostics?.binaryDir) return;
    await navigator.clipboard.writeText(diagnostics.binaryDir);
    setCopiedDir(true);
    setTimeout(() => setCopiedDir(false), 1800);
  };

  const handleConfirmDefenderAction = async () => {
    const nextAdd = !(defenderStatus?.isExcluded ?? false);
    setConfirmDefender(false);
    await onToggleDefenderExclusion(nextAdd);
  };

  const handleConfirmRecoveryAction = async () => {
    setConfirmRecovery(false);
    await onRunEmergencyRecovery();
  };

  const failingChecks = (localizedDiag?.checks ?? []).filter(
    (chk) => chk.status !== "ok"
  ).length;
  const subTabs: Array<SubTabItem<DiagnosticsSubTab>> = [
    {
      id: "checks",
      label: tr("Sistem Kontrolü", "System Check"),
      icon: Activity,
      badge: failingChecks > 0 ? String(failingChecks) : undefined,
      badgeMono: true,
      badgeEmphasis: true,
    },
    { id: "recovery", label: tr("Kurtarma & Güvenlik", "Recovery & Security"), icon: LifeBuoy },
    { id: "apps", label: tr("Discord & Tarayıcı", "Discord & Browser"), icon: Headphones },
    {
      id: "logs",
      label: tr("Canlı Loglar", "Live Logs"),
      icon: Terminal,
      badge: String(logs.length),
      badgeMono: true,
    },
  ];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Diagnostics Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">
            {tr("Tanı & Loglar", "Diagnostics")}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {tr(
              "Bağlantı sorunlarını bulun ve giderin: sistem kontrolü, antivirüs ayarı, tek tıkla ağ kurtarma ve canlı kayıtlar.",
              "Find and fix connection problems: system check, antivirus settings, one-click network recovery and live logs."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenBugReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Bug className="w-3.5 h-3.5" />
            {tr("Hata Bildir", "Report Bug")}
          </button>
          <button
            onClick={onCleanWinDivert}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" />
            {tr("Takılı Sürücüyü Temizle", "Clean Up Driver")}
          </button>
          <button
            onClick={onRunDiagnostics}
            disabled={diagLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${diagLoading ? "animate-spin" : ""}`}
            />
            {tr("Yeniden Tara", "Re-scan")}
          </button>
        </div>
      </div>

      {/* Kaspersky Critical Alert */}
      {localizedDiag?.kasperskyDetected && (
        <div className="rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <h3 className="font-bold">
              {tr("Kaspersky Algılandı", "Kaspersky Detected")}
            </h3>
            <p className="opacity-80 mt-1">
              {tr(
                "GoodbyeDPI belgelerine göre Kaspersky, kapatılsa ya da dışlamalara eklense bile peepDPI'ın çalışmasını engelleyebilir. Bağlantı çalışmazsa Kaspersky'yi kaldırıp Windows Defender'ı kullanmayı deneyin.",
                "According to the GoodbyeDPI documentation, Kaspersky can stop peepDPI from working even when it is paused or peepDPI is excluded. If the connection does not work, try uninstalling Kaspersky and using Windows Defender."
              )}
            </p>
          </div>
        </div>
      )}

      {/* Internal Sub-Tabs */}
      <SubTabs
        tabs={subTabs}
        active={subTab}
        onChange={setSubTab}
        ariaLabel={tr("Tanı bölümleri", "Diagnostics sections")}
      />

      {/* Diagnostic Cards */}
      {subTab === "checks" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(localizedDiag?.checks ?? []).map((chk) => (
            <div
              key={chk.id}
              className={`rounded-2xl p-4 border ${
                chk.status === "ok"
                  ? "bg-white dark:bg-[#0f0f11] border-zinc-200 dark:border-zinc-800"
                  : "bg-zinc-100/80 dark:bg-zinc-900/70 border-zinc-900/30 dark:border-white/30"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {chk.status === "ok" ? (
                    <CheckCircle2 className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                  ) : chk.status === "warn" ? (
                    <AlertTriangle className="w-4 h-4 text-zinc-900 dark:text-white shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                  )}
                  <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                    {chk.title}
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                    chk.status === "ok"
                      ? "bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800"
                      : "bg-zinc-950 text-white dark:bg-white dark:text-black"
                  }`}
                >
                  {chk.status === "ok"
                    ? tr("Sağlıklı", "Healthy")
                    : chk.status === "warn"
                    ? tr("Uyarı", "Warning")
                    : tr("Sorun", "Issue")}
                </span>
              </div>
              <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 mt-2">
                {chk.summary}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed break-words">
                {chk.detail}
              </p>

              {chk.actionHint === "relaunch_admin" && (
                <button
                  onClick={onRelaunchAdmin}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-[11px] cursor-pointer"
                >
                  {tr("Yönetici Olarak Yeniden Başlat", "Restart as Administrator")}
                </button>
              )}
              {chk.actionHint === "clean_windivert" && (
                <button
                  onClick={onCleanWinDivert}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-[11px] cursor-pointer"
                >
                  {tr("Servisi ve Sürücüyü Temizle", "Clean Up Service & Driver")}
                </button>
              )}
              {chk.id === "binaries" && localizedDiag?.binaryDir && (
                <button
                  onClick={handleCopyBinaryDir}
                  className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                >
                  {copiedDir ? (
                    <>
                      <Check className="w-3 h-3" />{" "}
                      {tr("Yol Kopyalandı (Defender Dışlaması için)", "Path Copied (for Defender Exclusion)")}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />{" "}
                      {tr("Motor Klasör Yolunu Kopyala", "Copy Engine Folder Path")}
                    </>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Security & Recovery Tools (Defender Exclusion + Emergency Network Recovery) */}
      {subTab === "recovery" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Card 1: Windows Defender Exclusion Helper */}
          <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3.5">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {localizedDefender?.isExcluded ? (
                    <ShieldCheck className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                  ) : (
                    <Shield className="w-4 h-4 text-zinc-900 dark:text-white shrink-0" />
                  )}
                  <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                    {tr("Windows Defender Dışlama Yardımcısı", "Windows Defender Exclusion Helper")}
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                    localizedDefender?.isExcluded
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                      : "bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800"
                  }`}
                >
                  {!localizedDefender
                    ? tr("Denetleniyor", "Checking")
                    : !localizedDefender.available
                    ? tr("Kullanılamıyor", "Unavailable")
                    : localizedDefender.isExcluded
                    ? tr("Dışlamada", "Excluded")
                    : tr("Dışlama Yok", "Not Excluded")}
                </span>
              </div>

              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {localizedDefender?.detail ||
                  tr(
                    "Windows Defender dışlama durumu kontrol ediliyor...",
                    "Checking Windows Defender exclusion status..."
                  )}
              </p>

              {localizedDefender?.binaryDir && (
                <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2 font-mono text-[10px] text-zinc-700 dark:text-zinc-300 break-all">
                  {localizedDefender.binaryDir}
                </div>
              )}
            </div>

            <div className="pt-1">
              {!isAdmin ? (
                <button
                  onClick={onRelaunchAdmin}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-medium cursor-pointer"
                >
                  {tr("Yönetici Yetkisi Gerekli — Yeniden Başlat", "Admin Required — Restart Elevated")}
                </button>
              ) : !localizedDefender?.available ? (
                <div className="text-[11px] text-zinc-500">
                  {tr(
                    "Başka bir antivirüs kullanıyorsanız yukarıdaki klasörü o programın dışlamalar (istisnalar) listesine ekleyin.",
                    "If you use a third-party antivirus, add the folder path above to its exclusion list."
                  )}
                </div>
              ) : confirmDefender ? (
                <div className="rounded-xl bg-zinc-100 dark:bg-zinc-900/90 border border-zinc-300 dark:border-zinc-700 p-3 space-y-2">
                  <p className="text-[11px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    {localizedDefender.isExcluded
                      ? tr(
                          "peepDPI motor klasörü Windows Defender dışlama listesinden kaldırılacak. Onaylıyor musunuz?",
                          "The peepDPI engine folder will be removed from Windows Defender exclusions. Continue?"
                        )
                      : tr(
                          "Yalnızca yukarıdaki peepDPI motor klasörü Windows Defender dışlama listesine eklenecek. Onaylıyor musunuz?",
                          "Only the peepDPI engine folder shown above will be added to Windows Defender exclusions. Continue?"
                        )}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleConfirmDefenderAction}
                      disabled={defenderBusy}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {defenderBusy && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      {localizedDefender.isExcluded
                        ? tr("Evet, Kaldır", "Yes, Remove")
                        : tr("Evet, Dışlama Ekle", "Yes, Add Exclusion")}
                    </button>
                    <button
                      onClick={() => setConfirmDefender(false)}
                      disabled={defenderBusy}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 dark:bg-black dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] font-medium cursor-pointer"
                    >
                      {tr("Vazgeç", "Cancel")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDefender(true)}
                  disabled={defenderBusy}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    localizedDefender.isExcluded
                      ? "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white"
                      : "bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black"
                  }`}
                >
                  {defenderBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  {localizedDefender.isExcluded
                    ? tr("Defender Dışlamasını Kaldır", "Remove Defender Exclusion")
                    : tr("Klasörü Defender Dışlamasına Ekle", "Add Folder to Defender Exclusions")}
                </button>
              )}
            </div>
          </div>

          {/* Card 2: One-Click Emergency Network Recovery */}
          <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3.5">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LifeBuoy className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                  <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                    {tr("Tek Tıkla Acil Ağ Kurtarma", "One-Click Emergency Network Recovery")}
                  </h3>
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800 shrink-0">
                  {tr("5 Adımlı Sıfırlama", "5-Step Reset")}
                </span>
              </div>

              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {tr(
                  "İnternetiniz peepDPI'dan sonra düzgün çalışmıyorsa Anlık Mod'u, Windows servisini, sürücüyü, Şifreli DNS'i, DNS ayarlarını ve DNS önbelleğini tek seferde varsayılana döndürür.",
                  "If your internet does not work properly after using peepDPI, this resets Instant Mode, the Windows service, the driver, Encrypted DNS, DNS settings and the DNS cache to defaults in one go."
                )}
              </p>

              {localizedRecovery && (
                <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-1.5">
                  {localizedRecovery.steps.map((step) => (
                    <div
                      key={step.id}
                      className="flex items-start gap-2 text-[11px]"
                    >
                      {step.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {step.title}:
                        </span>{" "}
                        <span className="text-zinc-600 dark:text-zinc-400">
                          {step.detail}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-1">
              {!isAdmin ? (
                <button
                  onClick={onRelaunchAdmin}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-medium cursor-pointer"
                >
                  {tr("Yönetici Yetkisi Gerekli — Yeniden Başlat", "Admin Required — Restart Elevated")}
                </button>
              ) : confirmRecovery ? (
                <div className="rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black p-3 space-y-2">
                  <p className="text-[11px] leading-relaxed opacity-90">
                    {tr(
                      "peepDPI bağlantısı durdurulacak, servis ve sürücü kaldırılacak ve bütün ağ bağlantılarınızın DNS ayarı Otomatik'e döndürülecek. Devam edilsin mi?",
                      "The peepDPI connection will stop, the service and driver will be removed, and every network connection's DNS will be set back to Automatic. Continue?"
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleConfirmRecoveryAction}
                      disabled={recoveryBusy}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {recoveryBusy && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      {tr("Evet, Ağı Kurtar", "Yes, Recover Network")}
                    </button>
                    <button
                      onClick={() => setConfirmRecovery(false)}
                      disabled={recoveryBusy}
                      className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 dark:bg-black/15 dark:hover:bg-black/25 text-[11px] font-medium cursor-pointer"
                    >
                      {tr("Vazgeç", "Cancel")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmRecovery(true)}
                  disabled={recoveryBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-950 dark:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {recoveryBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LifeBuoy className="w-3.5 h-3.5" />
                  )}
                  {recoveryBusy
                    ? tr("Ağ Sıfırlanıyor...", "Recovering Network...")
                    : tr("Acil Ağ Kurtarmayı Başlat", "Start Emergency Network Recovery")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* v1.0.8: One-Click "Discord Update Failed" Diagnostic & Repair */}
      {subTab === "apps" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                  <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                    {tr(
                      'Discord "Update Failed" Teşhis ve Onarım',
                      'Discord "Update Failed" Diagnosis & Repair'
                    )}
                  </h3>
                  {discordRepairReport && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        discordRepairReport.repaired
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : "bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800"
                      }`}
                    >
                      {discordRepairReport.repaired
                        ? tr("Erişim Sağlandı", "Reachable")
                        : tr("Müdahale Gerekli", "Needs Attention")}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {tr(
                    "Discord açılırken \"Update failed - retrying\" döngüsünde kalıyorsa Discord'un dört adresini test eder. \"Tek Tıkla Teşhis & Onar\" DNS önbelleğini temizler, takılı kalan peepDPI işlemlerini kapatır ve çalışan bir profili bulup başlatır.",
                    "If Discord is stuck on \"Update failed - retrying\" when it starts, this tests four Discord addresses. \"1-Click Diagnose & Repair\" clears the DNS cache, closes stuck peepDPI processes, and finds and starts a working profile."
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onRunDiscordRepair(false)}
                  disabled={discordRepairBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {discordRepairBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Activity className="w-3.5 h-3.5" />
                  )}
                  {tr("4 Adresi Test Et", "Test 4 Addresses")}
                </button>

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => onRunDiscordRepair(true)}
                    disabled={discordRepairBusy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {discordRepairBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wrench className="w-3.5 h-3.5" />
                    )}
                    {discordRepairBusy
                      ? tr("Onarılıyor...", "Repairing...")
                      : tr("Tek Tıkla Teşhis & Onar", "1-Click Diagnose & Repair")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onRelaunchAdmin}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black text-xs font-semibold cursor-pointer"
                  >
                    {tr("Onarım Yönetici Yetkisi İster", "Repair Needs Admin")}
                  </button>
                )}
              </div>
            </div>

            {discordRepairReport && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {discordRepairReport.endpoints.map((ep) => (
                    <div
                      key={ep.url}
                      className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {ep.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-zinc-950 dark:text-white truncate">
                            {ep.label}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-500 truncate">
                            {ep.url.replace(/^https:\/\//, "")}
                          </div>
                          {!ep.ok && (
                            <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">
                              {localizeDetailText(ep.detail, lang)}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          ep.ok
                            ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                            : "bg-zinc-200 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                        }`}
                      >
                        {ep.ok && ep.latencyMs !== null
                          ? `${ep.latencyMs} ms`
                          : ep.ok
                          ? "OK"
                          : tr("Açılmadı", "Failed")}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-zinc-100/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 text-[11px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {lang === "en"
                    ? discordRepairReport.recommendationEn
                    : discordRepairReport.recommendationTr}
                </div>

                {discordRepairReport.serviceUpdate && (
                  <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-[11px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {discordRepairReport.serviceUpdate === "available"
                        ? tr(
                            "Windows servisiniz hâlâ eski profiline ayarlı ve bilgisayar açıldığında onunla başlar. Bulunan profili servise de uygulayabilirsiniz.",
                            "Your Windows service still has its old profile and will start with it when your PC starts. You can put the working profile into the service too."
                          )
                        : tr(
                            "Windows servisiniz hâlâ eski profiline ayarlı. zapret profilleri servis olarak çalışmaz; bilgisayarı yeniden başlattığınızda peepDPI'ı açıp bu profille bağlanın.",
                            "Your Windows service still has its old profile. zapret profiles can't run as a service, so after restarting your PC, open peepDPI and connect with this profile."
                          )}
                    </p>
                    {discordRepairReport.serviceUpdate === "available" && (
                      <button
                        type="button"
                        onClick={onApplyRepairToService}
                        disabled={serviceBusy || discordRepairBusy}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {serviceBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {tr("Servise Uygula", "Apply to Service")}
                      </button>
                    )}
                  </div>
                )}

                {discordRepairReport.actionsTaken.length > 0 && (
                  <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      {tr("Uygulanan Onarım Adımları", "Repair Actions Taken")}
                    </div>
                    {discordRepairReport.actionsTaken.map((act, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-1.5 text-[11px] text-zinc-700 dark:text-zinc-300"
                      >
                        <Check className="w-3 h-3 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                        <span>{localizeLogMessage(act, lang)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* v1.0.9: Discord Voice (RTC/UDP) & Browser QUIC (HTTP/3) Optimizer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Card A: Discord Voice / RTC Diagnostic */}
            <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                    <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {tr(
                        "Discord Sesli Sohbet Testi",
                        "Discord Voice Chat Test"
                      )}
                    </h3>
                  </div>
                  {voiceReport && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                        voiceReport.overallOk
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : "bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800"
                      }`}
                    >
                      {voiceReport.overallOk
                        ? tr("Ses Bağlantısı Sağlıklı", "Voice OK")
                        : tr("Sorun Algılandı", "Issue Found")}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {tr(
                    "Discord sesli sohbette \"RTC Bağlanıyor\" yazısında takılıyorsanız, ses sunucularına bağlantıyı ve sesin kullandığı UDP trafiğini test eder.",
                    "If Discord voice gets stuck on \"RTC Connecting\", this tests the connection to the voice servers and the UDP traffic voice uses."
                  )}
                </p>

                {voiceReport && (
                  <div className="space-y-2">
                    <div className="space-y-1.5">
                      {voiceReport.checks.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2 flex items-start justify-between gap-2"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            {item.ok ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                                {item.label}
                              </div>
                              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-snug">
                                {item.detail}
                              </div>
                            </div>
                          </div>
                          {item.ok && item.latencyMs !== null && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-950 text-white dark:bg-white dark:text-black shrink-0">
                              {item.latencyMs} ms
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl bg-zinc-100/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-[11px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
                      {lang === "en"
                        ? voiceReport.recommendationEn
                        : voiceReport.recommendationTr}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onRunDiscordVoiceCheck}
                disabled={voiceBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {voiceBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Headphones className="w-3.5 h-3.5" />
                )}
                {voiceBusy
                  ? tr("Sesli Sohbet Test Ediliyor...", "Testing Voice Chat...")
                  : tr("Sesli Sohbet Testini Başlat", "Run Voice Chat Test")}
              </button>
            </div>

            {/* Card B: Browser QUIC (HTTP/3) Policy Optimizer */}
            <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                    <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {tr(
                        "Tarayıcı QUIC (HTTP/3) Ayarı",
                        "Browser QUIC (HTTP/3) Setting"
                      )}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshQuicStatus}
                    disabled={quicBusy}
                    className="p-1 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                    title={tr("Durumu yenile", "Refresh status")}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${quicBusy ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>

                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {tr(
                    "Chrome, Edge, Brave ve Opera bazı siteleri QUIC (HTTP/3) adlı yöntemle açar; GoodbyeDPI profilleri bu trafiği işlemez. Tarayıcıda yarım yüklenen siteler veya Discord Web sorunları yaşıyorsanız QUIC'i buradan kapatın. Tek tıkla geri alabilirsiniz.",
                    "Chrome, Edge, Brave and Opera open some sites over QUIC (HTTP/3), which GoodbyeDPI profiles do not handle. If sites half-load in your browser or Discord Web misbehaves, turn QUIC off here. You can undo it with one click."
                  )}
                </p>

                {browserQuicStatus && (
                  <div className="space-y-1.5">
                    {browserQuicStatus.browsers.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {b.name}
                          </span>
                          {b.installed && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 shrink-0">
                              {tr("Kurulu", "Installed")}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={!isAdmin || quicBusy}
                          onClick={() => onSetBrowserQuic(b.id, !b.quicDisabled)}
                          className={`text-[10px] font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 shrink-0 ${
                            b.quicDisabled
                              ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                              : "bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-950 dark:hover:border-white"
                          }`}
                        >
                          {b.quicDisabled
                            ? tr("QUIC Kapalı ✓", "QUIC Off ✓")
                            : tr("QUIC Kapat", "Disable QUIC")}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-1">
                {!isAdmin ? (
                  <button
                    type="button"
                    onClick={onRelaunchAdmin}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-medium cursor-pointer"
                  >
                    {tr("Yönetici Yetkisi Gerekli — Yeniden Başlat", "Admin Required — Restart Elevated")}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSetAllBrowsersQuic(true)}
                      disabled={quicBusy}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {quicBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                      {tr("Tüm Tarayıcılarda Kapat", "Turn Off in All Browsers")}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetAllBrowsersQuic(false)}
                      disabled={quicBusy || !browserQuicStatus?.anyDisabled}
                      className="px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
                    >
                      {tr("Varsayılana Dön", "Reset Default")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Log Console */}
      {subTab === "logs" && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col">
          {/* Console Toolbar */}
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-zinc-900 dark:text-white" />
              <span className="text-xs font-semibold text-zinc-950 dark:text-white">
                {tr("Canlı Log Konsolu", "Live Log Console")}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400">
                {filteredLogs.length} {tr("kayıt", "entries")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={tr("Loglarda ara...", "Search logs...")}
                  className="bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-lg pl-8 pr-2.5 py-1 text-[11px] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white w-40"
                />
              </div>

              <select
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value)}
                className="bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1 text-[11px] text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="all">{tr("Tüm Seviyeler", "All Levels")}</option>
                <option value="proc">{tr("Motor Çıktısı", "Engine Output")}</option>
                <option value="success">{tr("Başarılı", "Success")}</option>
                <option value="info">{tr("Bilgi", "Info")}</option>
                <option value="warn">{tr("Uyarı", "Warning")}</option>
                <option value="error">{tr("Hata", "Error")}</option>
              </select>

              <button
                onClick={handleCopyLogs}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] cursor-pointer"
              >
                {copiedLogs ? (
                  <>
                    <Check className="w-3 h-3" /> {tr("Kopyalandı", "Copied")}
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> {tr("Kopyala", "Copy")}
                  </>
                )}
              </button>

              <button
                onClick={onClearLogs}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> {tr("Temizle", "Clear")}
              </button>
            </div>
          </div>

          {/* Log Lines */}
          <div className="h-64 overflow-y-auto p-3.5 font-mono text-[11px] space-y-1.5 bg-zinc-50 dark:bg-black">
            {filteredLogs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-zinc-400 dark:text-zinc-600">
                {tr("Gösterilecek kayıt yok.", "No log entries to display.")}
              </div>
            ) : (
              filteredLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 leading-relaxed hover:bg-black/[0.03] dark:hover:bg-white/[0.03] px-1.5 py-0.5 rounded"
                >
                  <span className="text-zinc-400 dark:text-zinc-600 shrink-0">
                    {entry.timestamp}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0 rounded shrink-0 uppercase ${
                      LEVEL_BADGE[entry.level]
                    }`}
                  >
                    {entry.source}
                  </span>
                  <span
                    className={`${LEVEL_STYLES[entry.level]} break-words flex-1`}
                  >
                    {entry.message}
                  </span>
                </div>
              ))
            )}
            <div ref={logEndRef} />
          </div>
        </div>
      )}
    </div>
  );
}

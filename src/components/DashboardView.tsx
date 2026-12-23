import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Loader2,
  Pause,
  Play,
  Power,
  Radio,
  RefreshCw,
  Server,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wifi,
  XCircle,
  Zap,
} from "lucide-react";
import {
  localizeDetailText,
  localizeProfile,
  localizeServiceState,
  useI18n,
} from "../i18n";
import type {
  AppSettings,
  AppStatus,
  ConnectionProbeResult,
  HealthSample,
  IspDetectionResult,
  Profile,
  TabId,
} from "../types";

interface DashboardViewProps {
  status: AppStatus | null;
  settings: AppSettings;
  profiles: Profile[];
  commandPreview: string;
  busy: boolean;
  probeResult: ConnectionProbeResult | null;
  probing: boolean;
  ispResult: IspDetectionResult | null;
  detectingIsp: boolean;
  healthSamples: HealthSample[];
  healthSampling: boolean;
  dailyActiveSeconds: number;
  onChangeMode: (mode: "instant" | "service") => void;
  onSelectProfile: (profileId: string) => void;
  onApplyAndConnect: (profileId: string) => void;
  onDetectIsp: () => void;
  onToggleConnect: () => void;
  onInstallService: () => void;
  onStartService: () => void;
  onStopService: () => void;
  onApplySettings: () => void;
  onRemoveService: () => void;
  onRelaunchAdmin: () => void;
  onProbeConnection: (url: string) => void;
  onToggleHealthMonitor: (enabled: boolean) => void;
  onSampleHealthNow: () => void;
  onNavigate: (tab: TabId) => void;
}

function formatSecondsHms(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, "0");
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

function formatDuration(startedAt: number | null): string {
  if (!startedAt) return "00:00:00";
  const diffSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const secs = String(diffSec % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

export function DashboardView({
  status,
  settings,
  profiles,
  commandPreview,
  busy,
  probeResult,
  probing,
  ispResult,
  detectingIsp,
  healthSamples,
  healthSampling,
  dailyActiveSeconds,
  onChangeMode,
  onSelectProfile,
  onApplyAndConnect,
  onDetectIsp,
  onToggleConnect,
  onInstallService,
  onStartService,
  onStopService,
  onApplySettings,
  onRemoveService,
  onRelaunchAdmin,
  onProbeConnection,
  onToggleHealthMonitor,
  onSampleHealthNow,
  onNavigate,
}: DashboardViewProps) {
  const { lang, tr } = useI18n();
  const [uptime, setUptime] = useState("00:00:00");
  const [copied, setCopied] = useState(false);
  const [quickUrl, setQuickUrl] = useState(
    settings.testUrl || "https://discord.com"
  );

  useEffect(() => {
    setQuickUrl(settings.testUrl || "https://discord.com");
  }, [settings.testUrl]);

  const localizedProfiles = profiles.map((p) => localizeProfile(p, lang));
  const selectedProfile =
    localizedProfiles.find((p) => p.id === settings.selectedProfileId) ??
    localizedProfiles[0];

  const isServiceMode = settings.runMode === "service";
  const isInstantRunning = Boolean(status?.instantRunning);
  const isServiceRunning = Boolean(status?.service.running);
  const serviceProfile = status?.service.installed
    ? localizedProfiles.find((p) => p.id === status.service.profileId)
    : undefined;
  const serviceEngineLabel =
    status?.service.engine === "zapret2" ? "zapret2" : status?.service.engine === "zapret" ? "zapret" : "GoodbyeDPI";
  const isActive = isServiceMode ? isServiceRunning : isInstantRunning;
  const anyActive = isInstantRunning || isServiceRunning;

  useEffect(() => {
    if (!isInstantRunning || !status?.startedAt) {
      setUptime("00:00:00");
      return;
    }
    setUptime(formatDuration(status.startedAt));
    const timer = setInterval(() => {
      setUptime(formatDuration(status.startedAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [isInstantRunning, status?.startedAt]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(commandPreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const needsManualDns =
    selectedProfile &&
    (settings.forceDnsRedir === false ||
      (settings.forceDnsRedir === null && !selectedProfile.usesDnsRedir));

  const recommendedProfile = ispResult
    ? localizedProfiles.find((p) => p.id === ispResult.recommendedProfileId)
    : null;
  const zapretProfile = ispResult?.zapretProfileId
    ? localizedProfiles.find((p) => p.id === ispResult.zapretProfileId)
    : null;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Admin Warning Banner */}
      {status && !status.isAdmin && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-900/25 dark:border-white/25 px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ShieldAlert className="w-5 h-5 text-zinc-950 dark:text-white shrink-0" />
            <div className="text-xs leading-relaxed">
              <p className="font-semibold text-zinc-950 dark:text-white">
                {tr("Yönetici yetkisi gerekiyor", "Administrator privileges required")}
              </p>
              <p className="text-zinc-600 dark:text-zinc-400">
                {tr(
                  "Bağlanmak, Windows servisini kullanmak ve DNS ayarlarını değiştirmek için peepDPI'ı yönetici olarak başlatın.",
                  "Run peepDPI as administrator to connect, use the Windows service or change DNS settings."
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onRelaunchAdmin}
            className="shrink-0 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-xs transition-colors cursor-pointer"
          >
            {tr("Yönetici Başlat", "Run as Admin")}
          </button>
        </div>
      )}

      {/* Missing Binaries Banner */}
      {status && !status.binariesOk && (
        <div className="rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div className="text-xs">
              <p className="font-semibold">
                {tr(
                  "peepDPI'ın çalışması için gereken dosyalar eksik",
                  "Files peepDPI needs are missing"
                )}
              </p>
              <p className="opacity-75">
                {tr(
                  "Antivirüsünüz bu dosyaları karantinaya almış olabilir. Ayrıntılar için Tanı & Loglar ekranını açın.",
                  "Your antivirus may have quarantined them. Open the Diagnostics screen for details."
                )}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate("diagnostics")}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 dark:bg-black/15 dark:hover:bg-black/25 text-xs font-semibold cursor-pointer"
          >
            {tr("Tanıyı Aç", "Open Diagnostics")}
          </button>
        </div>
      )}

      {/* Changed settings that the running connection does not use yet */}
      {status?.settingsPending && !status.testing && (
        <div
          role="status"
          className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-900/25 dark:border-white/25 px-4 py-3 flex items-center justify-between gap-4"
        >
          <div className="text-xs leading-relaxed min-w-0">
            <p className="font-semibold text-zinc-950 dark:text-white">
              {tr("Ayarlar değişti", "Settings changed")}
            </p>
            <p className="text-zinc-600 dark:text-zinc-400">
              {isInstantRunning
                ? tr(
                    "Bağlantınız hâlâ eski ayarlarla çalışıyor. Uyguladığınızda birkaç saniyeliğine kesilip yeni ayarlarla geri gelir.",
                    "Your connection still uses the old settings. Applying them reconnects you, which takes a few seconds."
                  )
                : tr(
                    "Windows servisi hâlâ eski ayarlarla çalışıyor. Uyguladığınızda servis birkaç saniye içinde yeni ayarlarla yeniden başlar.",
                    "The Windows service still uses the old settings. Applying them restarts the service, which takes a few seconds."
                  )}
            </p>
          </div>
          <button
            onClick={onApplySettings}
            disabled={busy}
            className="shrink-0 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {tr("Uygula", "Apply")}
          </button>
        </div>
      )}

      {/* Mode Switcher & Quick Profile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800">
          <button
            onClick={() => onChangeMode("instant")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              !isServiceMode
                ? "bg-zinc-950 text-white dark:bg-white dark:text-black shadow-sm"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {tr("Anlık Mod (Tepsi)", "Instant Mode (Tray)")}
          </button>
          <button
            onClick={() => onChangeMode("service")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              isServiceMode
                ? "bg-zinc-950 text-white dark:bg-white dark:text-black shadow-sm"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            {tr("Windows Servisi (Otomatik Başlat)", "Windows Service (Auto-Start)")}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {tr("Profil:", "Profile:")}
          </span>
          <select
            value={settings.selectedProfileId}
            onChange={(e) => onSelectProfile(e.target.value)}
            disabled={busy}
            className="bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-zinc-950 dark:focus:border-white cursor-pointer"
          >
            {localizedProfiles.map((p) => (
              <option
                key={p.id}
                value={p.id}
                className="bg-white dark:bg-zinc-950"
              >
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Centerpiece Monochrome Power Panel */}
      <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#0d0d0f] border border-zinc-200 dark:border-zinc-800 p-8 shadow-sm dark:shadow-none">
        <div
          className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[460px] h-[260px] rounded-full blur-3xl transition-opacity duration-700 ${
            anyActive
              ? "bg-zinc-900/[0.06] dark:bg-white/[0.09] opacity-100"
              : "bg-zinc-500/[0.04] dark:bg-white/[0.03] opacity-60"
          }`}
        />

        <div className="relative flex flex-col items-center text-center">
          {/* Status Pill */}
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-medium border mb-7 transition-colors ${
              anyActive
                ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800"
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${anyActive ? "animate-pulse" : ""}`}
            />
            {isInstantRunning
              ? tr("Anlık Mod Çalışıyor", "Instant Mode Running")
              : isServiceRunning
              ? tr(
                  "Windows Servisi Arka Planda Aktif",
                  "Windows Service Active in Background"
                )
              : isServiceMode
              ? `${tr("Servis Durumu", "Service Status")}: ${localizeServiceState(
                  status?.service.stateText,
                  lang
                )}`
              : tr("DPI Atlatma Pasif", "DPI Bypass Idle")}
          </div>

          {/* Big Tactile Monochrome Power Button */}
          <div className="relative flex items-center justify-center mb-7">
            {isActive && (
              <>
                <span className="absolute w-36 h-36 rounded-full border border-zinc-950/35 dark:border-white/40 animate-radar pointer-events-none" />
                <span className="absolute w-36 h-36 rounded-full border border-zinc-950/20 dark:border-white/25 animate-radar-delayed pointer-events-none" />
              </>
            )}

            <button
              onClick={onToggleConnect}
              disabled={busy || Boolean(status?.testing)}
              className={`relative w-36 h-36 rounded-full flex flex-col items-center justify-center transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isActive
                  ? "bg-zinc-950 text-white dark:bg-white dark:text-black shadow-[0_14px_45px_rgba(0,0,0,0.3)] dark:shadow-[0_0_55px_rgba(255,255,255,0.28)] hover:scale-[1.03] active:scale-[0.98]"
                  : "bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 border-2 border-zinc-300 dark:border-zinc-700 hover:border-zinc-950 dark:hover:border-white shadow-sm dark:shadow-[0_12px_40px_rgba(0,0,0,0.65)] hover:scale-[1.03] active:scale-[0.98]"
              }`}
            >
              {busy ? (
                <Loader2 className="w-11 h-11 animate-spin" />
              ) : (
                <Power className="w-11 h-11 stroke-[2.2]" />
              )}
              <span className="text-[11px] font-bold uppercase tracking-wider mt-2">
                {busy
                  ? tr("İşleniyor", "Working")
                  : isActive
                  ? tr("Durdur", "Stop")
                  : isServiceMode
                  ? status?.service.installed
                    ? tr("Başlat", "Start")
                    : tr("Kur & Başlat", "Install & Start")
                  : tr("Bağlan", "Connect")}
              </span>
            </button>
          </div>

          <h2 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            {isActive
              ? tr("peepDPI Aktif", "peepDPI Active")
              : isServiceMode
              ? tr("Windows Servis Modu", "Windows Service Mode")
              : tr("Bağlanmaya Hazır", "Ready to Connect")}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 max-w-md">
            {isInstantRunning ? (
              <>
                {tr("Çalışma süresi:", "Uptime:")}{" "}
                <span className="font-mono text-zinc-950 dark:text-white font-semibold">
                  {uptime}
                </span>{" "}
                ·{" "}
                {tr(
                  "Pencereyi kapatsanız bile sistem tepsisinde çalışmaya devam eder.",
                  "Continues running silently in the system tray even if you close the window."
                )}
              </>
            ) : isServiceRunning ? (
              tr(
                "Servis Windows açılışında otomatik başlar; uygulamayı kapatsanız bile arka planda çalışmayı sürdürür.",
                "The service starts automatically with Windows and stays active in the background."
              )
            ) : isServiceMode ? (
              tr(
                "Seçili profili kalıcı Windows servisi olarak kurar. Bilgisayar her açıldığında elle açmanız gerekmez.",
                "Installs the selected profile as a persistent Windows service that starts automatically at boot."
              )
            ) : (
              tr(
                "Tek tıkla bağlanın; peepDPI arka planda sessizce çalışır. VPN değildir, trafiğiniz başka bir sunucuya yönlendirilmez.",
                "Connect with one click; peepDPI runs quietly in the background. It is not a VPN: your traffic is not routed through another server."
              )
            )}
          </p>

          {/* Service Action Bar */}
          {isServiceMode && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
              {status?.service.installed && (
                <p className="basis-full text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr("Serviste kurulu profil:", "Profile in the service:")}{" "}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                    {serviceProfile?.name ?? serviceEngineLabel}
                  </span>
                </p>
              )}
              <button
                onClick={onInstallService}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {status?.service.installed
                  ? tr("Seçili Profille Yeniden Kur", "Reinstall With Selected Profile")
                  : tr("Servisi Kur ve Başlat", "Install & Start Service")}
              </button>
              {status?.service.installed && !status.service.running && (
                <button
                  onClick={onStartService}
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {tr("Mevcut Servisi Başlat", "Start Existing Service")}
                </button>
              )}
              {status?.service.running && (
                <button
                  onClick={onStopService}
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {tr("Servisi Durdur", "Stop Service")}
                </button>
              )}
              <button
                onClick={onRemoveService}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {tr("Servisi ve Sürücüyü Kaldır", "Remove Service & Driver")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Two Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Quick Connection Check */}
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Wifi className="w-4 h-4 text-zinc-900 dark:text-white" />
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Hızlı Bağlantı Testi", "Quick Connection Test")}
                </h3>
              </div>
              <button
                onClick={() => onNavigate("autotest")}
                className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {tr("Profilleri Test Et", "Benchmark Profiles")}{" "}
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={quickUrl}
                onChange={(e) => setQuickUrl(e.target.value)}
                placeholder="https://discord.com"
                className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white font-mono"
              />
              <button
                onClick={() => onProbeConnection(quickUrl)}
                disabled={probing}
                className="px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {probing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  tr("Test Et", "Test")
                )}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {[
                "https://discord.com",
                "https://gateway.discord.gg",
                "https://roblox.com",
              ].map((u) => (
                <button
                  key={u}
                  onClick={() => {
                    setQuickUrl(u);
                    onProbeConnection(u);
                  }}
                  className="text-[10px] px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {u.replace("https://", "")}
                </button>
              ))}
            </div>
          </div>

          {probeResult && (
            <div
              className={`mt-4 rounded-xl px-3.5 py-2.5 border text-xs flex items-center gap-2.5 ${
                probeResult.ok
                  ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                  : "bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700"
              }`}
            >
              {probeResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate font-medium">
                {localizeDetailText(probeResult.detail, lang)}
              </span>
            </div>
          )}
        </div>

        {/* Active Profile & Command Summary */}
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                {tr("Seçili Profil", "Selected Profile")}
              </h3>
              <button
                onClick={() => onNavigate("profiles")}
                className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {tr("Özelleştir", "Customize")}{" "}
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {selectedProfile && (
              <>
                <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  {selectedProfile.name}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {selectedProfile.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </>
            )}

            {needsManualDns && (
              <div className="mt-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-700 dark:text-zinc-300">
                  {tr(
                    "Bu profil DNS yönlendirmesi yapmaz. Siteler açılmazsa Adaptör DNS ekranından bir DNS sunucusu seçin.",
                    "This profile does not redirect DNS. If sites do not open, pick a DNS server on the Adapter DNS screen."
                  )}
                </span>
                <button
                  onClick={() => onNavigate("adapter-dns")}
                  className="text-[11px] font-semibold text-zinc-950 dark:text-white hover:underline shrink-0 cursor-pointer"
                >
                  {tr("DNS Ayarla", "Configure DNS")}
                </button>
              </div>
            )}
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-1">
              <span>{tr("Çalıştırılacak Komut", "Command Preview")}</span>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3" /> {tr("Kopyalandı", "Copied")}
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> {tr("Kopyala", "Copy")}
                  </>
                )}
              </button>
            </div>
            <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2 font-mono text-[11px] text-zinc-800 dark:text-zinc-300 break-all leading-relaxed">
              {commandPreview}
            </div>
          </div>
        </div>
      </div>

      {/* v1.0.9 Live Connection Health Monitor & Monochrome Ping Sparkline */}
      {(() => {
        const okSamples = healthSamples.filter(
          (s) => s.ok && s.latencyMs !== null
        );
        const dropCount = healthSamples.filter((s) => !s.ok).length;
        const lastSample = healthSamples[healthSamples.length - 1] ?? null;
        const avgLatency =
          okSamples.length > 0
            ? Math.round(
                okSamples.reduce((acc, s) => acc + (s.latencyMs ?? 0), 0) /
                  okSamples.length
              )
            : null;
        const successRate =
          healthSamples.length > 0
            ? Math.round(
                ((healthSamples.length - dropCount) / healthSamples.length) *
                  100
              )
            : null;

        const maxMs = Math.max(
          120,
          ...okSamples.map((s) => s.latencyMs ?? 0)
        );
        const w = 360;
        const h = 64;
        const padX = 8;
        const padY = 8;
        const points = healthSamples.map((s, idx) => {
          const x =
            healthSamples.length <= 1
              ? w / 2
              : padX +
                (idx / (healthSamples.length - 1)) * (w - padX * 2);
          const msVal = s.ok && s.latencyMs !== null ? s.latencyMs : maxMs;
          const y =
            h - padY - (Math.min(msVal, maxMs) / maxMs) * (h - padY * 2);
          return { x, y, sample: s };
        });
        const polylinePoints = points
          .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
          .join(" ");
        const areaPath =
          points.length >= 2
            ? `M ${points[0].x.toFixed(1)},${h - padY} ` +
              points
                .map((pt) => `L ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
                .join(" ") +
              ` L ${points[points.length - 1].x.toFixed(1)},${h - padY} Z`
            : "";
        const avgY =
          avgLatency !== null
            ? h - padY - (Math.min(avgLatency, maxMs) / maxMs) * (h - padY * 2)
            : null;

        return (
          <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-zinc-900 dark:text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {tr(
                        "Canlı Bağlantı İzleme",
                        "Live Connection Health Monitor"
                      )}
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 truncate max-w-[180px]">
                      {(settings.testUrl || "https://discord.com").replace(
                        /^https?:\/\//,
                        ""
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {tr(
                      "Yalnızca bağlıyken ve bu ekran açıkken, test adresinin yanıt süresini 8 saniyede bir ölçer.",
                      "Measures the response time of your test address every 8 seconds, only while connected and this screen is open."
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onToggleHealthMonitor(!settings.healthMonitorEnabled)
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                    settings.healthMonitorEnabled
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                      : "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {settings.healthMonitorEnabled ? (
                    <>
                      <Pause className="w-3 h-3" />
                      {tr("İzleme Açık", "Live On")}
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      {tr("Duraklatıldı", "Paused")}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onSampleHealthNow}
                  disabled={healthSampling}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${healthSampling ? "animate-spin" : ""}`}
                  />
                  {tr("Ölç", "Ping")}
                </button>
              </div>
            </div>

            {/* Sparkline + KPI Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <div className="lg:col-span-7 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2 flex flex-col justify-between">
                {points.length > 0 ? (
                  <svg
                    viewBox={`0 0 ${w} ${h}`}
                    className="w-full h-16 text-zinc-950 dark:text-white overflow-visible"
                    preserveAspectRatio="none"
                    aria-label={tr("Gecikme grafiği", "Latency sparkline")}
                  >
                    {avgY !== null && (
                      <line
                        x1={padX}
                        x2={w - padX}
                        y1={avgY}
                        y2={avgY}
                        stroke="currentColor"
                        strokeOpacity="0.18"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                    )}
                    {areaPath && (
                      <path d={areaPath} fill="currentColor" fillOpacity="0.08" />
                    )}
                    {points.length >= 2 && (
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePoints}
                      />
                    )}
                    {points.map((pt, i) => (
                      <circle
                        key={pt.sample.timestamp + "-" + i}
                        cx={pt.x}
                        cy={pt.y}
                        r={i === points.length - 1 ? 3 : 2}
                        fill={pt.sample.ok ? "currentColor" : "none"}
                        stroke="currentColor"
                        strokeWidth={pt.sample.ok ? 0 : 1.5}
                      />
                    ))}
                  </svg>
                ) : (
                  <div className="h-16 flex items-center justify-center text-[11px] text-zinc-500">
                    {anyActive
                      ? tr(
                          "İlk ölçüm bekleniyor...",
                          "Waiting for the first measurement..."
                        )
                      : tr(
                          "Grafiği görmek için bağlanın veya 'Ölç' düğmesine tıklayın.",
                          "Connect or click 'Ping' to start plotting latency."
                        )}
                  </div>
                )}
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1">
                  <span>
                    {tr("Son 24 örnek", "Last 24 samples")} ({healthSamples.length})
                  </span>
                  <span>
                    {tr("Ölçek:", "Scale:")} {maxMs} ms
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2">
                  <div className="text-[10px] text-zinc-500 uppercase tracking-wider">
                    {tr("Son Gecikme", "Last Ping")}
                  </div>
                  <div className="text-sm font-mono font-bold text-zinc-950 dark:text-white mt-0.5">
                    {lastSample
                      ? lastSample.ok && lastSample.latencyMs !== null
                        ? `${lastSample.latencyMs} ms`
                        : tr("Kopma", "Timeout")
                      : "—"}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2">
                  <div className="text-[10px] text-zinc-500 uppercase tracking-wider">
                    {tr("Ortalama", "Average")}
                  </div>
                  <div className="text-sm font-mono font-bold text-zinc-950 dark:text-white mt-0.5">
                    {avgLatency !== null ? `${avgLatency} ms` : "—"}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2">
                  <div className="text-[10px] text-zinc-500 uppercase tracking-wider">
                    {tr("Başarı / Kopma", "Health / Drops")}
                  </div>
                  <div className="text-sm font-mono font-bold text-zinc-950 dark:text-white mt-0.5">
                    {successRate !== null
                      ? `${successRate}% · ${dropCount}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3 py-2">
                  <div className="text-[10px] text-zinc-500 uppercase tracking-wider">
                    {tr("Bugünkü Koruma", "Today Active")}
                  </div>
                  <div className="text-sm font-mono font-bold text-zinc-950 dark:text-white mt-0.5">
                    {formatSecondsHms(dailyActiveSeconds)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* v1.0.7 On-Demand ISP Detection & Smart Profile Advisor */}
      <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-zinc-900 dark:text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    "İnternet Sağlayıcınıza Göre Profil Önerisi",
                    "Profile Suggestion for Your ISP"
                  )}
                </h3>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
                  {tr("Yalnızca siz tıklayınca çalışır", "Runs only when you click")}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  "Tıkladığınızda internet adresinizin hangi sağlayıcıya ait olduğu çevrimiçi bir servisten (ipwho.is) sorgulanır ve hattınız için başlangıç profili önerilir.",
                  "When you click, an online service (ipwho.is) is asked which provider your internet address belongs to, and a starting profile is suggested for your connection."
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDetectIsp}
            disabled={detectingIsp}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            {detectingIsp ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {detectingIsp
              ? tr("Algılanıyor...", "Detecting...")
              : ispResult
              ? tr("Yeniden Algıla", "Re-detect ISP")
              : tr("İSS'mi Algıla", "Detect My ISP")}
          </button>
        </div>

        {ispResult && (
          <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-zinc-950 dark:text-white">
                  {ispResult.isp}
                </span>
                {ispResult.asn && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400">
                    {ispResult.asn}
                  </span>
                )}
                {ispResult.country && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400">
                    {ispResult.country}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === "en" ? ispResult.reasonEn : ispResult.reasonTr}
              </p>
              <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-200 pt-0.5">
                {tr("Önerilen Profil:", "Recommended Profile:")}{" "}
                <span className="font-semibold underline decoration-zinc-400 dark:decoration-zinc-600">
                  {recommendedProfile?.name || ispResult.recommendedProfileName}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectProfile(ispResult.recommendedProfileId)}
                disabled={busy}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {tr("Profili Seç", "Select Profile")}
              </button>
              <button
                type="button"
                onClick={() =>
                  onApplyAndConnect(ispResult.recommendedProfileId)
                }
                disabled={busy || !status?.isAdmin}
                className="px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {tr("Uygula & Bağlan", "Apply & Connect")}
              </button>
            </div>
          </div>
        )}

        {ispResult && zapretProfile && (
          <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-200">
                {tr("zapret Önerisi:", "zapret Suggestion:")}{" "}
                <span className="font-semibold underline decoration-zinc-400 dark:decoration-zinc-600">
                  {zapretProfile.name}
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {ispResult.zapretTested
                  ? tr(
                      "GoodbyeDPI profilleri bağlantınızı açmazsa bunu deneyin. Bu İSS'de denendi ve çalıştı.",
                      "If the GoodbyeDPI profiles don't open your connection, try this one. It was tested on this ISP and worked."
                    )
                  : tr(
                      "GoodbyeDPI profilleri bağlantınızı açmazsa bunu deneyin. Bu İSS'de henüz denenmedi.",
                      "If the GoodbyeDPI profiles don't open your connection, try this one. It hasn't been tested on this ISP yet."
                    )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectProfile(zapretProfile.id)}
                disabled={busy}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {tr("Profili Seç", "Select Profile")}
              </button>
              <button
                type="button"
                onClick={() => onApplyAndConnect(zapretProfile.id)}
                disabled={busy || !status?.isAdmin}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {tr("Uygula & Bağlan", "Apply & Connect")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

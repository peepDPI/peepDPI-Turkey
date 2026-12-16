import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Lock,
  Monitor,
  Moon,
  Power,
  ShieldAlert,
  ShieldCheck,
  Square,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import peepLogo from "../assets/peeplogo.png";
import { localizeDetailText, localizeProfile, useI18n } from "../i18n";
import type {
  AppSettings,
  AppStatus,
  DohStatus,
  NetworkAdapterInfo,
  Profile,
  ProfileTestResult,
  ThemeMode,
} from "../types";

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
  status: AppStatus | null;
  profiles: Profile[];
  adapters: NetworkAdapterInfo[];
  dohStatus: DohStatus | null;
  testing: boolean;
  testResults: ProfileTestResult[];
  onChangeTheme: (theme: ThemeMode) => void;
  onRelaunchAdmin: () => void;
  onStartQuickTest: (targetUrls: string[]) => Promise<void>;
  onCancelTest: () => void;
  onComplete: (options: {
    selectedProfileId: string;
    enableAutostart: boolean;
    autoConnectOnLaunch: boolean;
    dohProviderId: string | null;
    connectNow: boolean;
  }) => Promise<void>;
  onDismiss: () => void;
}

const WIZARD_TARGETS = [
  "https://discord.com",
  "https://roblox.com",
  "https://pastebin.com",
];

const THEME_CHOICES: Array<{
  id: ThemeMode;
  labelTr: string;
  labelEn: string;
  icon: typeof Moon;
}> = [
  { id: "dark", labelTr: "Koyu", labelEn: "Dark", icon: Moon },
  { id: "light", labelTr: "Açık", labelEn: "Light", icon: Sun },
  { id: "system", labelTr: "Sistem", labelEn: "System", icon: Monitor },
];

export function OnboardingModal({
  open,
  settings,
  status,
  profiles,
  adapters,
  dohStatus,
  testing,
  testResults,
  onChangeTheme,
  onRelaunchAdmin,
  onStartQuickTest,
  onCancelTest,
  onComplete,
  onDismiss,
}: OnboardingModalProps) {
  const { lang, tr } = useI18n();
  const localizedProfiles = useMemo(
    () => profiles.map((p) => localizeProfile(p, lang)),
    [profiles, lang]
  );
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [chosenProfileId, setChosenProfileId] = useState(
    settings.selectedProfileId ||
      (status?.edition === "global" ? "global_default" : "turkey_default")
  );
  const [enableAutostart, setEnableAutostart] = useState(
    Boolean(status?.autostartEnabled)
  );
  const [autoConnectOnLaunch, setAutoConnectOnLaunch] = useState(
    settings.autoConnectOnLaunch
  );
  const [dohProviderId, setDohProviderId] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const isAdmin = Boolean(status?.isAdmin);
  const primaryAdapter = adapters[0] ?? null;

  const bestResult = useMemo(() => {
    const successes = testResults.filter(
      (r) => r.status === "success" && (r.passedTargets > 0 || r.latencyMs !== null)
    );
    if (successes.length === 0) return null;
    return [...successes].sort((a, b) => {
      if (b.passedTargets !== a.passedTargets) {
        return b.passedTargets - a.passedTargets;
      }
      return (a.latencyMs ?? 99999) - (b.latencyMs ?? 99999);
    })[0];
  }, [testResults]);

  const completedCount = useMemo(
    () =>
      testResults.filter(
        (r) =>
          r.status === "success" ||
          r.status === "failed" ||
          r.status === "cancelled"
      ).length,
    [testResults]
  );

  if (!open) return null;

  const handleRunWizardTest = async () => {
    await onStartQuickTest(WIZARD_TARGETS);
  };

  const handleFinish = async (connectNow: boolean) => {
    setFinishing(true);
    try {
      await onComplete({
        selectedProfileId: chosenProfileId,
        enableAutostart,
        autoConnectOnLaunch,
        dohProviderId,
        connectNow,
      });
    } finally {
      setFinishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0b0b0d] border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-black shrink-0">
              <img
                src={peepLogo}
                alt="peepDPI"
                className="w-full h-full object-cover"
                draggable={false}
              />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                {tr("peepDPI İlk Kurulum Sihirbazı", "peepDPI Setup Wizard")}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {tr(
                  `Adım ${step} / 3 · Hiçbir kullanım verisi toplanmaz`,
                  `Step ${step} / 3 · No usage data is collected`
                )}
              </p>
            </div>
          </div>

          <button
            onClick={onDismiss}
            disabled={testing || finishing}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer disabled:opacity-40"
            aria-label={tr("Kapat", "Close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator Bar */}
        <div className="px-6 pt-3 pb-1 flex items-center gap-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1 flex-1 rounded-full transition-colors ${
                n <= step
                  ? "bg-zinc-950 dark:bg-white"
                  : "bg-zinc-200 dark:bg-zinc-800"
              }`}
            />
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  {tr(
                    "Hoş geldiniz! Önce sisteminizi kontrol edelim",
                    "Welcome! Let's check your system first"
                  )}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  {tr(
                    "peepDPI bir VPN değildir: trafiğinizi başka bir sunucuya yönlendirmez, engelleri doğrudan bilgisayarınızda aşar ve hiçbir veri toplamaz.",
                    "peepDPI is not a VPN: it does not route your traffic through another server, it gets past blocks right on your PC, and it collects no data."
                  )}
                </p>
              </div>

              {/* Admin Check Card */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {isAdmin ? (
                    <ShieldCheck className="w-4 h-4 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-zinc-900 dark:text-white shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {isAdmin
                        ? tr("Yönetici Yetkisi Var", "Administrator Privileges Active")
                        : tr("Yönetici Yetkisi Gerekli", "Administrator Privileges Required")}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {isAdmin
                        ? tr(
                            "Bağlanmak, profil testi ve Şifreli DNS için gereken izinler hazır.",
                            "Everything needed to connect, test profiles and use Encrypted DNS is ready."
                          )
                        : tr(
                            "Profilleri test etmek ve bağlanmak için peepDPI'ı yönetici olarak başlatın.",
                            "Run peepDPI as administrator to test profiles and connect."
                          )}
                    </p>
                  </div>
                </div>
                {!isAdmin && (
                  <button
                    onClick={onRelaunchAdmin}
                    className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    {tr("Yönetici Başlat", "Run as Admin")}
                  </button>
                )}
              </div>

              {/* Theme Picker */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {tr("Görünüm Teması", "Appearance Theme")}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {THEME_CHOICES.map((opt) => {
                    const Icon = opt.icon;
                    const active = settings.theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeTheme(opt.id)}
                        className={`rounded-xl p-3 border text-center flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                            : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-xs font-semibold">
                          {tr(opt.labelTr, opt.labelEn)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  {tr("İnternet Sağlayıcınıza Uygun Profili Seçin", "Choose the Best Profile for Your ISP")}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  {tr(
                    "İsterseniz tek tıkla Discord, Roblox ve Pastebin'i deneyerek size en uygun profili bulun, isterseniz aşağıdan kendiniz seçin.",
                    "Find the best profile with a one-click test on Discord, Roblox and Pastebin, or choose one yourself below."
                  )}
                </p>
              </div>

              {/* Quick Auto-Test Box */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-zinc-950 dark:text-white" />
                    <span className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {tr("Otomatik Profil Testi", "Automatic Profile Test")}
                    </span>
                  </div>
                  {testing ? (
                    <button
                      onClick={onCancelTest}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-950 dark:text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      {tr("Durdur", "Stop")}
                    </button>
                  ) : (
                    <button
                      onClick={handleRunWizardTest}
                      disabled={!isAdmin}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      <FlaskConical className="w-3 h-3" />
                      {tr("En İyi Profili Bul", "Find Best Profile")}
                    </button>
                  )}
                </div>

                {testResults.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span>
                        {testing
                          ? tr("Profiller sırayla test ediliyor...", "Testing profiles sequentially...")
                          : tr("Test tamamlandı", "Test completed")}
                      </span>
                      <span className="font-mono">
                        {completedCount} / {testResults.length}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-zinc-950 dark:bg-white transition-all duration-300"
                        style={{
                          width: `${
                            (completedCount / Math.max(1, testResults.length)) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {!testing && bestResult && (
                  <div className="rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Trophy className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {tr("Önerilen:", "Recommended:")}{" "}
                          {localizedProfiles.find((p) => p.id === bestResult.profileId)?.name ??
                            bestResult.profileName}
                        </div>
                        <div className="text-[11px] opacity-80 truncate">
                          {localizeDetailText(bestResult.detail, lang)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChosenProfileId(bestResult.profileId)}
                      className="px-2.5 py-1 rounded-lg bg-white text-black dark:bg-black dark:text-white text-[11px] font-semibold cursor-pointer shrink-0"
                    >
                      {chosenProfileId === bestResult.profileId
                        ? tr("Seçildi ✓", "Selected ✓")
                        : tr("Seç", "Select")}
                    </button>
                  </div>
                )}
              </div>

              {/* Manual Profile Selector */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {tr("Seçili Profil", "Selected Profile")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {localizedProfiles.map((p) => {
                    const selected = chosenProfileId === p.id;
                    const res = testResults.find((r) => r.profileId === p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setChosenProfileId(p.id)}
                        className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                          selected
                            ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                            : "bg-white dark:bg-black border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">
                            {p.shortLabel}
                          </span>
                          {res?.status === "success" ? (
                            <span className="font-mono text-[10px] opacity-80">
                              {res.passedTargets}/{res.totalTargets} ·{" "}
                              {res.latencyMs ?? "-"}ms
                            </span>
                          ) : selected ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : null}
                        </div>
                        <div
                          className={`text-[10px] truncate mt-0.5 ${
                            selected
                              ? "text-zinc-300 dark:text-zinc-600"
                              : "text-zinc-500"
                          }`}
                        >
                          {p.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  {tr("Son Tercihler ve Bağlantı", "Final Preferences & Connect")}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {tr(
                    "Bu ayarları daha sonra Ayarlar ve Adaptör DNS ekranlarından istediğiniz zaman değiştirebilirsiniz.",
                    "You can change any of these options later under Settings or Adapter DNS."
                  )}
                </p>
              </div>

              {/* Autostart & Autoconnect */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
                <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {tr(
                        "Windows Açılınca Otomatik Başlat",
                        "Start Automatically With Windows"
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {tr(
                        "Windows'a giriş yaptığınızda yönetici onayı sormadan sistem tepsisinde başlar ve bağlanır.",
                        "When you sign in to Windows, starts in the system tray and connects without asking for admin permission."
                      )}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableAutostart}
                    onChange={(e) => setEnableAutostart(e.target.checked)}
                    disabled={!isAdmin}
                    className="w-4 h-4 accent-zinc-950 dark:accent-white"
                  />
                </label>

                <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {tr(
                        "Uygulama Açılınca Otomatik Bağlan",
                        "Auto-Connect on Launch"
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {tr(
                        "peepDPI açılınca seçili profille hemen bağlanır.",
                        "Connects with your selected profile as soon as peepDPI opens."
                      )}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoConnectOnLaunch}
                    onChange={(e) => setAutoConnectOnLaunch(e.target.checked)}
                    className="w-4 h-4 accent-zinc-950 dark:accent-white"
                  />
                </label>
              </div>

              {/* Optional Windows 11 DoH */}
              {dohStatus?.supported && primaryAdapter && (
                <div className="rounded-2xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-zinc-950 dark:text-white" />
                    <span className="text-xs font-semibold text-zinc-950 dark:text-white">
                      {tr(
                        "İsteğe Bağlı: Windows 11 Şifreli DNS (DoH)",
                        "Optional: Windows 11 Encrypted DNS (DoH)"
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {tr(
                      `"${primaryAdapter.name}" bağlantınız için Şifreli DNS açılsın mı?`,
                      `Turn on Encrypted DNS for your "${primaryAdapter.name}" connection?`
                    )}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: null, label: tr("Olduğu Gibi Kalsın", "Keep Current") },
                      { id: "cloudflare", label: "Cloudflare 1.1.1.1" },
                      { id: "google", label: "Google 8.8.8.8" },
                    ].map((opt) => (
                      <button
                        key={String(opt.id)}
                        type="button"
                        disabled={!isAdmin && opt.id !== null}
                        onClick={() => setDohProviderId(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                          dohProviderId === opt.id
                            ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                            : "bg-white dark:bg-[#0f0f11] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 bg-zinc-50/70 dark:bg-black/40">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              disabled={testing || finishing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium cursor-pointer disabled:opacity-40"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {tr("Geri", "Back")}
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              {tr("Şimdilik Geç", "Skip for Now")}
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 2 && bestResult && !chosenProfileId) {
                  setChosenProfileId(bestResult.profileId);
                }
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              {tr("Devam Et", "Continue")}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleFinish(false)}
                disabled={finishing}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium cursor-pointer disabled:opacity-40"
              >
                {tr("Bağlanmadan Bitir", "Finish Without Connecting")}
              </button>
              <button
                type="button"
                onClick={() => handleFinish(true)}
                disabled={finishing || !isAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                {finishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Power className="w-3.5 h-3.5" />
                )}
                {tr("Tamamla ve Bağlan", "Finish & Connect")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import {
  Activity,
  Bug,
  Cpu,
  FlaskConical,
  Globe,
  History,
  Moon,
  Power,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  Terminal,
} from "lucide-react";
import peepLogo from "../assets/peeplogo.png";
import { APP_VERSION } from "../changelog";
import { useI18n } from "../i18n";
import type { AppStatus, TabId, ThemeMode } from "../types";

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  status: AppStatus | null;
  resolvedTheme: "dark" | "light";
  onQuickToggleTheme: (next: ThemeMode) => void;
  onRelaunchAdmin: () => void;
  hasDiagWarning: boolean;
  updateAvailable: boolean;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  status,
  resolvedTheme,
  onQuickToggleTheme,
  onRelaunchAdmin,
  hasDiagWarning,
  updateAvailable,
}: SidebarProps) {
  const { tr } = useI18n();
  const isConnected =
    Boolean(status?.instantRunning) || Boolean(status?.service.running);
  const isGlobal = status?.edition === "global";

  const MAIN_NAV: Array<{
    id: TabId;
    label: string;
    subtitle: string;
    icon: typeof Power;
  }> = [
    {
      id: "dashboard",
      label: tr("Kontrol Paneli", "Dashboard"),
      subtitle: tr("Bağlan ve yönet", "Connect & manage"),
      icon: Power,
    },
    {
      id: "profiles",
      label: tr("Profiller & DNS", "Profiles & DNS"),
      subtitle: tr("Profiller, Site Listesi & DNS", "Profiles, Blacklist & DNS"),
      icon: Sliders,
    },
    {
      id: "autotest",
      label: tr("Otomatik Test", "Auto Benchmark"),
      subtitle: tr("Çalışan profili bul", "Find a working profile"),
      icon: FlaskConical,
    },
    {
      id: "adapter-dns",
      label: tr("Adaptör DNS", "Adapter DNS"),
      subtitle: tr("DoH & DNS hız testi", "DoH & DNS speed test"),
      icon: Globe,
    },
    {
      id: "diagnostics",
      label: tr("Tanı & Loglar", "Diagnostics"),
      subtitle: tr("Sorun giderme & kayıtlar", "Troubleshooting & logs"),
      icon: Terminal,
    },
  ];

  const SECONDARY_NAV: Array<{
    id: TabId;
    label: string;
    icon: typeof Settings;
    badge?: string;
  }> = [
    {
      id: "changelog",
      label: tr("Güncelleme Notları", "Release Notes"),
      icon: History,
      badge: `v${APP_VERSION}`,
    },
    {
      id: "bug-report",
      label: tr("Hata Bildir", "Report Bug"),
      icon: Bug,
    },
    {
      id: "settings",
      label: tr("Ayarlar", "Settings"),
      icon: Settings,
    },
  ];

  return (
    <aside className="w-60 shrink-0 border-r border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#0a0a0b] flex flex-col justify-between p-4 transition-colors">
      <div className="min-h-0 flex flex-col">
        {/* Brand */}
        <div className="flex items-center gap-3 px-1.5 pt-0.5 pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-zinc-200 dark:border-zinc-700/80 shadow-sm bg-black">
            <img
              src={peepLogo}
              alt="peepDPI"
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[15px] font-bold tracking-tight text-zinc-950 dark:text-white truncate">
                {isGlobal ? "peepDPI" : "peepDPI"}
              </h1>
              <button
                onClick={() => onSelectTab("changelog")}
                title={tr("Güncelleme Notlarını Gör", "View Release Notes")}
                className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                v{APP_VERSION}
              </button>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  isConnected
                    ? "bg-zinc-950 dark:bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)] dark:shadow-[0_0_8px_rgba(255,255,255,0.75)]"
                    : "bg-zinc-300 dark:bg-zinc-700"
                }`}
              />
              <span
                className={`text-[11px] font-medium truncate ${
                  isConnected
                    ? "text-zinc-950 dark:text-white"
                    : "text-zinc-500 dark:text-zinc-500"
                }`}
              >
                {status?.instantRunning
                  ? tr("Anlık Mod Aktif", "Instant Mode Active")
                  : status?.service.running
                  ? tr("Windows Servisi Aktif", "Windows Service Active")
                  : tr("Bağlı Değil", "Disconnected")}
              </span>
            </div>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="mt-3.5 space-y-1">
          {MAIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showAlertDot = item.id === "diagnostics" && hasDiagWarning;
            const showTestingDot =
              item.id === "autotest" && Boolean(status?.testing);

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer group border ${
                  active
                    ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white shadow-sm"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 border-transparent"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    active
                      ? "text-white dark:text-black"
                      : "text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium leading-tight truncate">
                    {item.label}
                  </div>
                  <div
                    className={`text-[10.5px] leading-tight mt-0.5 truncate ${
                      active
                        ? "text-zinc-300 dark:text-zinc-600"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
                {showAlertDot && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      active
                        ? "bg-white dark:bg-black"
                        : "bg-zinc-900 dark:bg-white"
                    }`}
                  />
                )}
                {showTestingDot && (
                  <Activity className="w-3.5 h-3.5 animate-pulse shrink-0" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Secondary Navigation */}
        <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800/80 space-y-1">
          {SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer border ${
                  active
                    ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white shadow-sm"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[12.5px] font-medium truncate">
                    {item.label}
                  </span>
                </span>
                {item.id === "changelog" && updateAvailable ? (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      active
                        ? "bg-white/20 text-white dark:bg-black/20 dark:text-black"
                        : "bg-zinc-950 text-white dark:bg-white dark:text-black"
                    }`}
                  >
                    {tr("Yeni", "New")}
                  </span>
                ) : (
                  item.badge && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                        active
                          ? "bg-white/15 text-white dark:bg-black/15 dark:text-black"
                          : "bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Quick Theme Toggle & System Status */}
      <div className="space-y-2.5 pt-3 border-t border-zinc-200 dark:border-zinc-800/80">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          <button
            onClick={() => onQuickToggleTheme("light")}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              resolvedTheme === "light"
                ? "bg-white text-zinc-950 shadow-sm border border-zinc-200"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white border border-transparent"
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            {tr("Açık", "Light")}
          </button>
          <button
            onClick={() => onQuickToggleTheme("dark")}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              resolvedTheme === "dark"
                ? "bg-zinc-950 dark:bg-white text-white dark:text-black shadow-sm border border-transparent"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white border border-transparent"
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            {tr("Koyu", "Dark")}
          </button>
        </div>

        {/* Privilege & Architecture Card */}
        <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800/90 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              {status?.isAdmin ? (
                <ShieldCheck className="w-3.5 h-3.5 text-zinc-900 dark:text-white" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
              )}
              {tr("Yetki", "Privilege")}
            </span>
            <span className="font-semibold text-zinc-900 dark:text-white">
              {status?.isAdmin
                ? tr("Yönetici", "Admin")
                : tr("Standart", "Standard")}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <Cpu className="w-3.5 h-3.5" />
              {tr("Mimari", "Arch")}
            </span>
            <span className="font-mono text-zinc-700 dark:text-zinc-300">
              {status?.arch ?? "x86_64"}
            </span>
          </div>

          {status && !status.isAdmin && (
            <button
              onClick={onRelaunchAdmin}
              className="w-full mt-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black transition-colors cursor-pointer"
            >
              {tr("Yönetici Olarak Başlat", "Run as Administrator")}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

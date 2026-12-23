import { useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Loader2,
  Maximize2,
  Pin,
  PinOff,
  Power,
  ShieldAlert,
  Wifi,
  X,
} from "lucide-react";
import peepLogo from "../assets/peeplogo.png";
import { localizeProfile, useI18n } from "../i18n";
import type { AppSettings, AppStatus, Profile } from "../types";

interface MiniWidgetViewProps {
  status: AppStatus | null;
  settings: AppSettings;
  profiles: Profile[];
  busy: boolean;
  onConnectToggle: () => void;
  onSelectProfile: (profileId: string) => void;
  onToggleAlwaysOnTop: () => void;
  onExitMiniMode: () => void;
}

function formatUptime(startedAt: number | null | undefined, now: number): string {
  if (!startedAt) return "";
  const totalSecs = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export function MiniWidgetView({
  status,
  settings,
  profiles,
  busy,
  onConnectToggle,
  onSelectProfile,
  onToggleAlwaysOnTop,
  onExitMiniMode,
}: MiniWidgetViewProps) {
  const { lang, tr } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  const localizedProfiles = useMemo(
    () => profiles.map((p) => localizeProfile(p, lang)),
    [profiles, lang]
  );

  const isServiceMode = settings.runMode === "service";
  const isConnected = isServiceMode
    ? Boolean(status?.service.running)
    : Boolean(status?.instantRunning);
  const pinned = settings.miniModeAlwaysOnTop;
  const pausedProc = status?.pausedByProcess ?? null;
  const networkName = status?.currentNetworkName ?? null;
  const currentProfileId =
    status?.activeProfileId ||
    (isServiceMode && status?.service.running && status.service.profileId) ||
    settings.selectedProfileId;

  useEffect(() => {
    if (!status?.instantRunning || !status.startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [status?.instantRunning, status?.startedAt]);

  const uptimeText =
    !isServiceMode && status?.instantRunning
      ? formatUptime(status.startedAt, now)
      : "";

  const handleClose = () => {
    getCurrentWindow().close().catch(() => {});
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-white dark:bg-[#08080a] text-zinc-900 dark:text-zinc-100 select-none border border-zinc-200 dark:border-zinc-800">
      {/* Compact Draggable Header */}
      <header
        data-tauri-drag-region
        onDoubleClick={onExitMiniMode}
        className="h-8 shrink-0 flex items-center justify-between pl-2.5 pr-1 border-b border-zinc-200 dark:border-zinc-800/90 bg-zinc-50/90 dark:bg-[#0e0e11]"
      >
        <div
          data-tauri-drag-region
          className="flex items-center gap-2 min-w-0 pointer-events-none"
        >
          <img
            src={peepLogo}
            alt="peepDPI"
            className="w-3.5 h-3.5 rounded-[3px] object-cover border border-zinc-300 dark:border-zinc-700 bg-black"
            draggable={false}
          />
          <span className="text-[11px] font-bold tracking-tight text-zinc-950 dark:text-white">
            peepDPI
          </span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isConnected
                ? "bg-zinc-950 dark:bg-white shadow-[0_0_6px_rgba(0,0,0,0.45)] dark:shadow-[0_0_6px_rgba(255,255,255,0.85)]"
                : "bg-zinc-300 dark:bg-zinc-700"
            }`}
          />
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleAlwaysOnTop}
            title={
              pinned
                ? tr("Üstte tutmayı kapat", "Disable Always on Top")
                : tr("Her zaman üstte tut", "Pin Always on Top")
            }
            className={`w-7 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
              pinned
                ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            {pinned ? (
              <Pin className="w-3 h-3" />
            ) : (
              <PinOff className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            onClick={onExitMiniMode}
            title={tr("Tam pencereye dön", "Return to Full Window")}
            className="w-7 h-6 rounded flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            title={tr("Tepsiye gizle / Kapat", "Hide to Tray / Close")}
            className="w-7 h-6 rounded flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Compact Control Surface */}
      <div className="flex-1 flex items-center gap-3.5 px-4 py-3 min-h-0">
        {/* Power Button */}
        <button
          type="button"
          onClick={onConnectToggle}
          disabled={busy || Boolean(status?.testing)}
          title={
            isConnected
              ? tr("Bağlantıyı kes", "Disconnect")
              : tr("Bağlan", "Connect")
          }
          className={`relative w-16 h-16 shrink-0 rounded-full flex items-center justify-center border transition-all cursor-pointer disabled:opacity-50 ${
            isConnected
              ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white shadow-[0_6px_22px_rgba(0,0,0,0.22)] dark:shadow-[0_6px_22px_rgba(255,255,255,0.16)]"
              : "bg-zinc-100 text-zinc-900 border-zinc-300 hover:border-zinc-950 dark:bg-zinc-900 dark:text-zinc-100 dark:border-zinc-700 dark:hover:border-white"
          }`}
        >
          {isConnected && !busy && (
            <span className="absolute inset-0 rounded-full border border-zinc-950/30 dark:border-white/40 animate-ping pointer-events-none" />
          )}
          {busy || status?.testing ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <Power className="w-6 h-6" />
          )}
        </button>

        {/* Status + Quick Profile Selector */}
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-bold tracking-tight text-zinc-950 dark:text-white truncate">
              {status?.testing
                ? tr("Test Sürüyor...", "Testing...")
                : pausedProc
                ? tr("Oyun İçin Duraklatıldı", "Paused for Game")
                : isConnected
                ? tr("Bağlı & Aktif", "Connected")
                : tr("Bağlı Değil", "Disconnected")}
            </span>
            {uptimeText && (
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                {uptimeText}
              </span>
            )}
          </div>

          {/* Context sub-line */}
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
            {pausedProc ? (
              <>
                <ShieldAlert className="w-3 h-3 shrink-0" />
                <span className="truncate font-mono">{pausedProc}</span>
              </>
            ) : networkName ? (
              <>
                <Wifi className="w-3 h-3 shrink-0" />
                <span className="truncate">{networkName}</span>
              </>
            ) : (
              <span className="truncate">
                {isServiceMode
                  ? tr("Windows Servisi", "Windows Service")
                  : tr("Anlık Mod", "Instant Mode")}
              </span>
            )}
          </div>

          {/* Profile Quick Picker */}
          <select
            value={currentProfileId}
            disabled={busy || Boolean(status?.testing)}
            onChange={(e) => onSelectProfile(e.target.value)}
            aria-label={tr("Profil seç", "Select profile")}
            className="w-full h-7 px-2 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white cursor-pointer truncate"
          >
            {localizedProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.shortLabel}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

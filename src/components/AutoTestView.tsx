import { useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleDot,
  Clock,
  FlaskConical,
  Loader2,
  Play,
  Plus,
  Square,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { localizeDetailText, useI18n } from "../i18n";
import { isPartialResult, type ProfileTestResult } from "../types";

interface AutoTestViewProps {
  testing: boolean;
  isAdmin: boolean;
  defaultUrl: string;
  builtinProfileCount: number;
  customProfileCount: number;
  results: ProfileTestResult[];
  onStartTest: (targetUrls: string[], includeCustomProfiles: boolean) => void;
  onCancelTest: () => void;
  onApplyProfileAndConnect: (profileId: string) => void;
}

const TARGET_PRESETS = [
  { label: "Discord", url: "https://discord.com" },
  { label: "Discord Gateway", url: "https://gateway.discord.gg" },
  { label: "Roblox", url: "https://roblox.com" },
  { label: "Pastebin", url: "https://pastebin.com" },
  { label: "YouTube", url: "https://youtube.com" },
  { label: "GitHub", url: "https://github.com" },
];

function shortHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl.replace(/^https?:\/\//, "").split("/")[0] || rawUrl;
  }
}

export function AutoTestView({
  testing,
  isAdmin,
  defaultUrl,
  builtinProfileCount,
  customProfileCount,
  results,
  onStartTest,
  onCancelTest,
  onApplyProfileAndConnect,
}: AutoTestViewProps) {
  const { lang, tr } = useI18n();
  const [selectedTargets, setSelectedTargets] = useState<string[]>(() => {
    const base = [
      defaultUrl || "https://discord.com",
      "https://roblox.com",
      "https://pastebin.com",
    ];
    return Array.from(new Set(base.map((u) => u.trim()).filter(Boolean)));
  });
  const [customUrlInput, setCustomUrlInput] = useState("");
  const [includeCustom, setIncludeCustom] = useState(true);

  const toggleTarget = (url: string) => {
    setSelectedTargets((prev) => {
      if (prev.includes(url)) {
        if (prev.length <= 1) return prev;
        return prev.filter((u) => u !== url);
      }
      if (prev.length >= 8) return prev;
      return [...prev, url];
    });
  };

  const handleAddCustomUrl = () => {
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    const normalized =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`;
    if (!selectedTargets.includes(normalized) && selectedTargets.length < 8) {
      setSelectedTargets((prev) => [...prev, normalized]);
    }
    setCustomUrlInput("");
  };

  const completedCount = useMemo(
    () =>
      results.filter(
        (r) =>
          r.status === "success" ||
          r.status === "failed" ||
          r.status === "cancelled"
      ).length,
    [results]
  );

  const bestWorking = useMemo(() => {
    const successes = results.filter(
      (r) =>
        r.status === "success" && (r.passedTargets > 0 || r.latencyMs !== null)
    );
    if (successes.length === 0) return null;
    return [...successes].sort((a, b) => {
      if (b.passedTargets !== a.passedTargets) {
        return b.passedTargets - a.passedTargets;
      }
      return (a.latencyMs ?? 99999) - (b.latencyMs ?? 99999);
    })[0];
  }, [results]);

  const totalProfilesToTest = builtinProfileCount + (includeCustom ? customProfileCount : 0);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">
          {tr("Otomatik Profil Testi", "Automatic Profile Test")}
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          {tr(
            "Profilleri tek tek başlatır ve seçtiğiniz siteleri açmayı dener. Hattınızda en çok siteyi en hızlı açan profili bulur.",
            "Starts each profile in turn and tries to open the sites you picked, then finds the profile that opens the most sites fastest on your connection."
          )}
        </p>
      </div>

      {/* Control Box */}
      <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {tr(
                `Test Edilecek Siteler (${selectedTargets.length}/8 seçili)`,
                `Sites to Test (${selectedTargets.length}/8 selected)`
              )}
            </span>
            <span className="text-[11px] text-zinc-500">
              {tr("Birden fazla site seçebilirsiniz", "You can pick several sites")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TARGET_PRESETS.map((preset) => {
              const active = selectedTargets.includes(preset.url);
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => toggleTarget(preset.url)}
                  disabled={testing}
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                      : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                  }`}
                >
                  {active && <CheckCircle2 className="w-3 h-3" />}
                  {preset.label}
                </button>
              );
            })}

            {selectedTargets
              .filter((u) => !TARGET_PRESETS.some((p) => p.url === u))
              .map((url) => (
                <span
                  key={url}
                  className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-black"
                >
                  {shortHost(url)}
                  <button
                    type="button"
                    disabled={testing || selectedTargets.length <= 1}
                    onClick={() => toggleTarget(url)}
                    className="opacity-70 hover:opacity-100 cursor-pointer disabled:opacity-30"
                    aria-label={tr("Siteyi kaldır", "Remove site")}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              value={customUrlInput}
              onChange={(e) => setCustomUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCustomUrl();
                }
              }}
              disabled={testing || selectedTargets.length >= 8}
              placeholder={tr("Site ekle (ör. reddit.com)", "Add site (e.g. reddit.com)")}
              className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white disabled:opacity-60"
            />
            <button
              type="button"
              onClick={handleAddCustomUrl}
              disabled={
                testing || !customUrlInput.trim() || selectedTargets.length >= 8
              }
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {tr("Ekle", "Add")}
            </button>
          </div>

          {testing ? (
            <button
              onClick={onCancelTest}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              {tr("Testi Durdur", "Stop Test")}
            </button>
          ) : (
            <button
              onClick={() => onStartTest(selectedTargets, includeCustom)}
              disabled={!isAdmin || selectedTargets.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {tr(
                `${totalProfilesToTest} Profil × ${selectedTargets.length} Site Test Et`,
                `Test ${totalProfilesToTest} Profiles × ${selectedTargets.length} Sites`
              )}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-200/70 dark:border-zinc-800/80">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeCustom}
              onChange={(e) => setIncludeCustom(e.target.checked)}
              disabled={testing || customProfileCount === 0}
              className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-950 dark:accent-white"
            />
            <span>
              {tr("Özel profillerimi de teste dahil et", "Include my custom profiles")}{" "}
              <span className="font-mono text-[11px] text-zinc-500">
                ({customProfileCount} {tr("özel profil", "custom")})
              </span>
            </span>
          </label>

          {!isAdmin && (
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium">
              {tr("Test için peepDPI'ı yönetici olarak başlatın.", "Run peepDPI as administrator to test.")}
            </span>
          )}
        </div>

        {results.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>
                {testing
                  ? tr("Profiller test ediliyor...", "Testing profiles...")
                  : tr("Test tamamlandı", "Test completed")}
              </span>
              <span className="font-mono">
                {completedCount} / {results.length}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-zinc-950 dark:bg-white transition-all duration-300"
                style={{
                  width: `${
                    results.length > 0
                      ? (completedCount / results.length) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Best Result Callout */}
      {!testing && bestWorking && (
        <div className="rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-black p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 dark:bg-black/10 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide opacity-75">
                {isPartialResult(bestWorking)
                  ? tr("En Çok Siteyi Açan Profil", "Profile That Opened the Most Sites")
                  : tr("En İyi Profil Bulundu", "Best Profile Found")}
              </div>
              <div className="text-sm font-bold mt-0.5 flex items-center gap-2">
                <span>{bestWorking.profileName}</span>
                {bestWorking.totalTargets > 1 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/15 dark:bg-black/15">
                    {bestWorking.passedTargets}/{bestWorking.totalTargets}{" "}
                    {tr("site", "sites")}
                  </span>
                )}
              </div>
              <div className="text-[11px] opacity-80">
                {localizeDetailText(bestWorking.detail, lang)}
              </div>
            </div>
          </div>
          <button
            onClick={() => onApplyProfileAndConnect(bestWorking.profileId)}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            {tr("Bu Profili Seç ve Bağlan", "Select & Connect")}
          </button>
        </div>
      )}

      {/* Results List */}
      {results.length === 0 ? (
        <div className="rounded-2xl bg-white/70 dark:bg-[#0f0f11]/60 border border-dashed border-zinc-300 dark:border-zinc-800 p-10 text-center">
          <FlaskConical className="w-9 h-9 text-zinc-400 dark:text-zinc-600 mx-auto mb-3" />
          <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {tr("Henüz test başlatılmadı", "No test run yet")}
          </h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
            {tr(
              "Sitelerinizi seçip testi başlatın; her profil bu siteleri açıp açamadığına ve ne kadar hızlı açtığına göre puanlanır. Test sürerken mevcut bağlantınız durdurulur, test bitince yeniden açılır.",
              "Pick your sites and start the test; each profile is scored by whether and how fast it opens them. Your current connection is paused during the test and comes back when it ends."
            )}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-800/80">
          {results.map((r) => {
            const isBest = bestWorking?.profileId === r.profileId;
            return (
              <div
                key={r.profileId}
                className={`px-4 py-3.5 flex flex-col gap-2.5 transition-colors ${
                  r.status === "testing"
                    ? "bg-zinc-100/80 dark:bg-zinc-900/70"
                    : isBest
                    ? "bg-zinc-50 dark:bg-zinc-900/40"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {r.status === "testing" ? (
                      <Loader2 className="w-4 h-4 text-zinc-900 dark:text-white animate-spin shrink-0" />
                    ) : isPartialResult(r) ? (
                      <CircleDot className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                    ) : r.status === "success" ? (
                      <CheckCircle2 className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                    ) : r.status === "failed" ? (
                      <XCircle className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-zinc-300 dark:text-zinc-700 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                          {r.profileName}
                        </span>
                        {r.isCustom && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            {tr("Özel", "Custom")}
                          </span>
                        )}
                        {isBest && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-950 text-white dark:bg-white dark:text-black">
                            {tr("En İyi", "Best")}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] truncate mt-0.5 ${
                          r.status === "success" && !isPartialResult(r)
                            ? "text-zinc-800 dark:text-zinc-200 font-medium"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {localizeDetailText(r.detail, lang)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {r.totalTargets > 1 &&
                      (r.status === "success" || r.status === "failed") && (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300">
                          {r.passedTargets}/{r.totalTargets}
                        </span>
                      )}
                    {r.latencyMs !== null && (
                      <span className="font-mono text-xs px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white">
                        {r.latencyMs} ms
                      </span>
                    )}
                    {r.status === "success" && !testing && (
                      <button
                        onClick={() => onApplyProfileAndConnect(r.profileId)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        {tr("Kullan", "Use")}
                      </button>
                    )}
                  </div>
                </div>

                {r.targetResults && r.targetResults.length > 0 && (
                  <div className="pl-7 flex flex-wrap gap-1.5">
                    {r.targetResults.map((resItem) => (
                      <span
                        key={resItem.url}
                        title={localizeDetailText(resItem.detail, lang)}
                        className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-md border ${
                          resItem.ok
                            ? "bg-zinc-100 dark:bg-black border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
                            : "bg-zinc-50 dark:bg-black/40 border-zinc-200 dark:border-zinc-800/80 text-zinc-400 dark:text-zinc-500 line-through"
                        }`}
                      >
                        <span>{resItem.ok ? "✓" : "✗"}</span>
                        <span>{shortHost(resItem.url)}</span>
                        {resItem.latencyMs !== null && (
                          <span className="opacity-70">{resItem.latencyMs}ms</span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

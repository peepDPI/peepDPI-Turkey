import { useMemo, useState, type ReactNode } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import {
  APP_VERSION,
  FALLBACK_RELEASES,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_SLUG,
} from "../changelog";
import { localizeBackendError, useI18n } from "../i18n";
import type {
  GithubRelease,
  UpdateCheckResult,
  UpdateDownloadProgress,
} from "../types";

interface ChangelogViewProps {
  releases: GithubRelease[];
  releasesLoading: boolean;
  releasesError: string | null;
  updateCheck: UpdateCheckResult | null;
  checkingUpdate: boolean;
  downloadingUpdate: boolean;
  downloadProgress: UpdateDownloadProgress | null;
  onRefreshReleases: () => void;
  onCheckUpdates: () => void;
  onInstallUpdate: (
    downloadUrl: string,
    assetName: string,
    checksumUrl?: string | null
  ) => void;
  onOpenExternal: (url: string) => void;
}

interface ParsedSection {
  heading: string | null;
  bullets: string[];
}

interface ParsedReleaseContent {
  sections: ParsedSection[];
  sha256Lines: Array<{ hash: string; file: string }>;
  totalBullets: number;
}

function formatDate(iso: string, lang: "tr" | "en" = "tr"): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function cleanReleaseTitle(name: string, tagName: string): string {
  const cleaned = (name || "")
    .replace(/^peepDPI\s+v?[\d.]+\s*[—–-]\s*/i, "")
    .trim();
  return cleaned || tagName;
}

function parseReleaseBody(body: string): ParsedReleaseContent {
  const rawLines = (body || "").split(/\r?\n/);
  const sections: ParsedSection[] = [];
  const sha256Lines: Array<{ hash: string; file: string }> = [];

  let currentSection: ParsedSection = { heading: null, bullets: [] };
  let skipSection = false;
  let inCodeFence = false;

  const pushCurrent = () => {
    if (currentSection.bullets.length > 0) {
      sections.push(currentSection);
    }
  };

  for (const rawLine of rawLines) {
    const line = rawLine.trim();

    if (line.startsWith("```")) {
      inCodeFence = !inCodeFence;
      continue;
    }

    // Extract SHA-256 checksum pairs cleanly instead of showing raw code blocks
    const hashMatch = line.match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (hashMatch) {
      sha256Lines.push({
        hash: hashMatch[1].toLowerCase(),
        file: hashMatch[2].trim(),
      });
      continue;
    }

    if (inCodeFence || !line || line === "---") {
      continue;
    }

    // Skip redundant top-level title (# peepDPI v1.x.x)
    if (/^#\s+peepDPI/i.test(line) || /^##\s+peepDPI/i.test(line)) {
      continue;
    }

    const headingMatch = line.match(/^#{2,4}\s+(.+)$/);
    if (headingMatch) {
      const headingText = headingMatch[1].trim();
      if (
        /^(İndirme|Indirme|Doğrulama|Dogrulama|Lisans|Kurulum Dosyaları|Checksum|SHA-?256)/i.test(
          headingText
        )
      ) {
        skipSection = true;
        continue;
      }
      skipSection = false;
      pushCurrent();
      currentSection = { heading: headingText, bullets: [] };
      continue;
    }

    if (skipSection) {
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      const item = line.slice(2).trim();
      if (item) {
        currentSection.bullets.push(item);
      }
    } else if (
      !/^>/.test(line) &&
      !line.startsWith("Get-FileHash") &&
      line.length > 8
    ) {
      currentSection.bullets.push(line);
    }
  }

  pushCurrent();

  const totalBullets = sections.reduce((acc, s) => acc + s.bullets.length, 0);
  return { sections, sha256Lines, totalBullets };
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong
          key={i}
          className="font-semibold text-zinc-950 dark:text-white"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function ChangelogView({
  releases,
  releasesLoading,
  releasesError,
  updateCheck,
  checkingUpdate,
  downloadingUpdate,
  downloadProgress,
  onRefreshReleases,
  onCheckUpdates,
  onInstallUpdate,
  onOpenExternal,
}: ChangelogViewProps) {
  const { lang, tr } = useI18n();
  const displayList = releases.length > 0 ? releases : FALLBACK_RELEASES;
  const usingFallback = releases.length === 0 && Boolean(releasesError);

  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});
  const [openShaTag, setOpenShaTag] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const isExpanded = (tag: string, idx: number) => {
    if (tag in expandedTags) {
      return expandedTags[tag];
    }
    return idx === 0; // Only latest release expanded by default
  };

  const toggleTag = (tag: string, idx: number) => {
    setExpandedTags((prev) => ({
      ...prev,
      [tag]: !(tag in prev ? prev[tag] : idx === 0),
    }));
  };

  const allExpanded = useMemo(
    () => displayList.every((r, idx) => isExpanded(r.tagName, idx)),
    [displayList, expandedTags]
  );

  const toggleAll = () => {
    const nextVal = !allExpanded;
    const map: Record<string, boolean> = {};
    for (const r of displayList) {
      map[r.tagName] = nextVal;
    }
    setExpandedTags(map);
  };

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">
              {tr("Güncelleme Notları", "Release Notes")}
            </h2>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-zinc-950 text-white dark:bg-white dark:text-black">
              v{APP_VERSION}
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {tr(
              "En yeni sürüm en üstte açık gösterilir; eski sürümlerin ayrıntıları için üzerlerine tıklayın.",
              "The newest release is shown open at the top; click an older release to see its details."
            )}
          </p>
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
            {tr("Güncellemeleri Denetle", "Check for Updates")}
          </button>
          <button
            onClick={onRefreshReleases}
            disabled={releasesLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${releasesLoading ? "animate-spin" : ""}`}
            />
            {tr("Yenile", "Refresh")}
          </button>
          {displayList.length > 1 && (
            <button
              onClick={toggleAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
            >
              {allExpanded
                ? tr("Geçmişi Daralt", "Collapse History")
                : tr("Tümünü Aç", "Expand All")}
            </button>
          )}
        </div>
      </div>

      {/* Live Update Banner */}
      {updateCheck && (
        <div
          className={`rounded-2xl p-4 border ${
            updateCheck.updateAvailable
              ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
              : "bg-white dark:bg-[#0f0f11] border-zinc-200 dark:border-zinc-800"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {updateCheck.updateAvailable ? (
                <Sparkles className="w-5 h-5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-zinc-900 dark:text-white shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold">
                  {updateCheck.updateAvailable
                    ? tr(
                        `Yeni sürüm mevcut: ${updateCheck.latestVersion}`,
                        `New release available: ${updateCheck.latestVersion}`
                      )
                    : tr(
                        `peepDPI güncel (${updateCheck.currentVersion})`,
                        `peepDPI is up to date (${updateCheck.currentVersion})`
                      )}
                </div>
                <p
                  className={`text-[11px] mt-0.5 truncate ${
                    updateCheck.updateAvailable
                      ? "opacity-80"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  {updateCheck.updateAvailable
                    ? `${cleanReleaseTitle(
                        updateCheck.releaseName,
                        updateCheck.latestVersion
                      )}${
                        updateCheck.assetSize
                          ? ` · ${formatBytes(updateCheck.assetSize)}`
                          : ""
                      }`
                    : tr(
                        `GitHub'daki en yeni sürüm: ${updateCheck.latestVersion}`,
                        `Latest release on GitHub: ${updateCheck.latestVersion}`
                      )}
                </p>
              </div>
            </div>

            {updateCheck.updateAvailable && (
              <div className="flex items-center gap-2 shrink-0">
                {updateCheck.checksumUrl && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg bg-white/15 dark:bg-black/15">
                    <ShieldCheck className="w-3 h-3" />
                    SHA-256
                  </span>
                )}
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {downloadingUpdate ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    {downloadingUpdate
                      ? tr("Güncelleniyor...", "Updating...")
                      : tr("Güncelle ve Yeniden Başlat", "Update & Restart")}
                  </button>
                ) : (
                  <button
                    onClick={() => onOpenExternal(updateCheck.htmlUrl)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-black dark:bg-black dark:hover:bg-zinc-800 dark:text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {tr("GitHub'dan İndir", "Download on GitHub")}
                  </button>
                )}
              </div>
            )}
          </div>

          {downloadingUpdate && downloadProgress && (
            <div className="mt-3.5 pt-3 border-t border-white/15 dark:border-black/15 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span>{downloadProgress.status}</span>
                <span>
                  {formatBytes(downloadProgress.downloaded)}
                  {downloadProgress.total
                    ? ` / ${formatBytes(downloadProgress.total)} (${Math.round(
                        downloadProgress.percent
                      )}%)`
                    : ""}
                </span>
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

      {/* Offline Fallback Notice */}
      {usingFallback && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-zinc-600 dark:text-zinc-400">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {tr(
                `GitHub'a ulaşılamadı (${releasesError}). Uygulamanın içindeki sürüm notları gösteriliyor.`,
                `Could not reach GitHub (${localizeBackendError(releasesError, "en")}). Showing the release notes built into the app.`
              )}
            </span>
          </div>
          <button
            onClick={onRefreshReleases}
            className="text-xs font-semibold text-zinc-950 dark:text-white hover:underline shrink-0 cursor-pointer"
          >
            {tr("Tekrar Dene", "Retry")}
          </button>
        </div>
      )}

      {/* Structured Release Cards */}
      {releasesLoading && releases.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-10 flex items-center justify-center gap-2.5 text-xs text-zinc-500">
          <Loader2 className="w-4 h-4 animate-spin text-zinc-900 dark:text-white" />
          {tr(
            "Sürüm notları GitHub'dan yükleniyor...",
            "Loading release notes from GitHub..."
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {displayList.map((release, idx) => {
            const isLatest = idx === 0;
            const isCurrent =
              release.tagName.replace(/^v/i, "") === APP_VERSION;
            const expanded = isExpanded(release.tagName, idx);
            const parsed = parseReleaseBody(release.body);
            const cleanTitle = cleanReleaseTitle(release.name, release.tagName);

            const setupAsset = release.assets.find((a) =>
              /setup\.exe$/i.test(a.name)
            );
            const portableAsset = release.assets.find((a) =>
              /portable\.zip$/i.test(a.name)
            );
            const checksumAsset = release.assets.find((a) =>
              /^sha256sums\.txt$/i.test(a.name)
            );
            const showSha = openShaTag === release.tagName;

            return (
              <article
                key={release.tagName}
                className={`rounded-2xl bg-white dark:bg-[#0f0f11] border transition-colors overflow-hidden ${
                  isLatest
                    ? "border-zinc-900/40 dark:border-white/30"
                    : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                {/* Clickable Summary Header */}
                <button
                  type="button"
                  onClick={() => toggleTag(release.tagName, idx)}
                  className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md ${
                          isLatest
                            ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                            : "bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                        }`}
                      >
                        {release.tagName}
                      </span>
                      {isLatest && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200">
                          {tr("En Güncel", "Latest")}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {tr("Yüklü", "Installed")}
                        </span>
                      )}
                      {parsed.totalBullets > 0 && (
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {parsed.totalBullets} {tr("değişiklik", "changes")}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-zinc-950 dark:text-white leading-snug">
                      {cleanTitle}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {release.publishedAt && (
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(release.publishedAt, lang)}
                      </span>
                    )}
                    <div className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-400">
                      {expanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </div>
                  </div>
                </button>

                {/* Expanded Clean Body + Direct Actions */}
                {expanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 space-y-4">
                    {parsed.sections.length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {tr(
                          "Bu sürüm için özet not bulunmuyor.",
                          "No release notes summary available for this version."
                        )}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {parsed.sections.map((sec, sIdx) => (
                          <div key={sIdx} className="space-y-2">
                            {sec.heading && parsed.sections.length > 1 && (
                              <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                {sec.heading}
                              </h4>
                            )}
                            <ul className="space-y-2">
                              {sec.bullets.map((bullet, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-white shrink-0 mt-1.5" />
                                  <span>{renderInlineMarkdown(bullet)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Bar (Website-style clean buttons) */}
                    <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isCurrent && setupAsset && (
                          <button
                            onClick={() =>
                              onInstallUpdate(
                                setupAsset.downloadUrl,
                                setupAsset.name,
                                checksumAsset?.downloadUrl
                              )
                            }
                            disabled={downloadingUpdate}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3 h-3" />
                            {tr("Kur ve Yeniden Başlat", "Install & Restart")} ({formatBytes(setupAsset.size)})
                          </button>
                        )}
                        {setupAsset && isCurrent && (
                          <button
                            onClick={() =>
                              onOpenExternal(setupAsset.downloadUrl)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-[11px] font-medium cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            {tr("Kurulum", "Installer")} (.exe · {formatBytes(setupAsset.size)})
                          </button>
                        )}
                        {portableAsset && (
                          <button
                            onClick={() =>
                              onOpenExternal(portableAsset.downloadUrl)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-[11px] font-medium cursor-pointer"
                          >
                            {tr("Taşınabilir", "Portable")} (.zip · {formatBytes(portableAsset.size)})
                          </button>
                        )}
                        {checksumAsset && (
                          <button
                            onClick={() =>
                              onOpenExternal(checksumAsset.downloadUrl)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] font-mono cursor-pointer"
                          >
                            SHA256SUMS.txt
                          </button>
                        )}
                        {parsed.sha256Lines.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenShaTag(showSha ? null : release.tagName)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] font-medium cursor-pointer"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {showSha
                              ? tr("SHA-256 Gizle", "Hide SHA-256")
                              : tr("SHA-256 Özetleri", "SHA-256 Hashes")}
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => onOpenExternal(release.htmlUrl)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] font-medium cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        GitHub
                      </button>
                    </div>

                    {/* Optional Clean SHA-256 Drawer */}
                    {showSha && parsed.sha256Lines.length > 0 && (
                      <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-3 space-y-2">
                        {parsed.sha256Lines.map((entry) => (
                          <div
                            key={entry.file}
                            className="flex items-center justify-between gap-2 text-[11px] font-mono"
                          >
                            <div className="min-w-0">
                              <div className="text-zinc-900 dark:text-zinc-100 font-semibold truncate">
                                {entry.file}
                              </div>
                              <div className="text-[10px] text-zinc-500 break-all">
                                {entry.hash}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyHash(entry.hash)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] cursor-pointer shrink-0"
                            >
                              {copiedHash === entry.hash ? (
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
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Footer note */}
      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <History className="w-3.5 h-3.5" />
          {tr("Kaynak:", "Source:")} GitHub Releases ({GITHUB_REPO_SLUG})
        </span>
        <button
          onClick={() => onOpenExternal(GITHUB_RELEASES_URL)}
          className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
        >
          {tr(
            `Toplam ${displayList.length} sürüm · GitHub'da aç →`,
            `Total ${displayList.length} releases · Open on GitHub →`
          )}
        </button>
      </div>
    </div>
  );
}

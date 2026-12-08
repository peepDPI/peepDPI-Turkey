import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Check,
  Clock,
  CloudDownload,
  Copy,
  FileDown,
  FileUp,
  Filter,
  Flame,
  Globe2,
  Info,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { localizeDnsPreset, localizeProfile, useI18n } from "../i18n";
import type {
  AppSettings,
  AppStatus,
  ConnectionProbeResult,
  CustomDnsConfig,
  CustomProfile,
  DnsPreset,
  Profile,
} from "../types";

interface ProfilesViewProps {
  profiles: Profile[];
  dnsPresets: DnsPreset[];
  settings: AppSettings;
  status: AppStatus | null;
  commandPreview: string;
  busy: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveCustomProfile: (profile: CustomProfile) => Promise<void>;
  onDeleteCustomProfile: (profileId: string) => Promise<void>;
  onApplyAndConnect: (profileId: string) => void;
  onFetchRemoteBlacklist: (
    url: string,
    mode: "merge" | "replace"
  ) => Promise<number>;
  onTestDomain: (domain: string) => Promise<ConnectionProbeResult>;
}

type ProfilesSubTab = "builtin" | "custom" | "blacklist" | "dns";

const DOMAIN_PACKS: Array<{
  id: string;
  label: string;
  domains: string[];
}> = [
  {
    id: "discord",
    label: "Discord",
    domains: [
      "discord.com",
      "discord.gg",
      "discordapp.com",
      "discordapp.net",
      "discord.media",
      "cdn.discordapp.com",
      "gateway.discord.gg",
      "updates.discord.com",
      "discord.co",
      "discordstatus.com",
      "dis.gd",
    ],
  },
  {
    id: "roblox",
    label: "Roblox",
    domains: [
      "roblox.com",
      "rbxcdn.com",
      "robloxlabs.com",
      "rbx.com",
      "roblox.qq.com",
    ],
  },
  {
    id: "media",
    label: "Pastebin & Medya",
    domains: [
      "pastebin.com",
      "imgur.com",
      "i.imgur.com",
      "wattpad.com",
      "w.tt",
    ],
  },
  {
    id: "steam",
    label: "Steam & Epic",
    domains: [
      "steampowered.com",
      "steamcommunity.com",
      "steamstatic.com",
      "epicgames.com",
    ],
  },
  {
    id: "video",
    label: "YouTube & Twitch",
    domains: [
      "youtube.com",
      "youtu.be",
      "googlevideo.com",
      "ytimg.com",
      "twitch.tv",
      "ttvnw.net",
    ],
  },
  {
    id: "spotify",
    label: "Spotify",
    domains: ["spotify.com", "scdn.co", "spotifycdn.com"],
  },
  {
    id: "telegram",
    label: "Telegram",
    domains: ["telegram.org", "t.me", "web.telegram.org"],
  },
  {
    id: "reddit",
    label: "Reddit",
    domains: ["reddit.com", "redd.it", "redditstatic.com", "redditmedia.com"],
  },
];

const FLAG_CHIPS = [
  "-5",
  "-9",
  "--set-ttl 5",
  "--set-ttl 3",
  "--wrong-checksum",
  "--fake-gen 5",
  "--native-frag",
  "-e 2",
];

function cleanDomainInput(raw: string): string | null {
  let s = raw.trim().toLowerCase();
  s = s.replace(/^https?:\/\//, "");
  s = s.split("/")[0].split(":")[0].replace(/^\.+|\.+$/g, "");
  if (s.length < 3 || !s.includes(".")) return null;
  if (!/^[a-z0-9.-]+$/.test(s)) return null;
  return s;
}

function parseBlacklistFileText(content: string): string[] {
  const found: string[] = [];
  for (const line of content.split(/\r?\n/)) {
    const stripped = line
      .split("#")[0]
      .replace(/(^|[^:])\/\/.*$/, "$1")
      .trim();
    if (!stripped || stripped.startsWith("!")) continue;
    for (const token of stripped.split(/[\s,;]+/)) {
      const t = token.trim();
      if (!t || t === "0.0.0.0" || t === "127.0.0.1" || t === "::1") continue;
      const cleaned = cleanDomainInput(t);
      if (cleaned) found.push(cleaned);
    }
  }
  return Array.from(new Set(found)).sort();
}

export function ProfilesView({
  profiles,
  dnsPresets,
  settings,
  status,
  commandPreview,
  busy,
  onUpdateSettings,
  onSaveCustomProfile,
  onDeleteCustomProfile,
  onApplyAndConnect,
  onFetchRemoteBlacklist,
  onTestDomain,
}: ProfilesViewProps) {
  const { lang, tr } = useI18n();
  const [subTab, setSubTab] = useState<ProfilesSubTab>("builtin");
  const [copied, setCopied] = useState(false);

  // Custom Profile Form State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>("");
  const [cpName, setCpName] = useState("");
  const [cpShort, setCpShort] = useState("");
  const [cpDesc, setCpDesc] = useState("");
  const [cpArgs, setCpArgs] = useState("-5 --set-ttl 5");
  const [cpDnsRedir, setCpDnsRedir] = useState(true);
  const [savingCp, setSavingCp] = useState(false);

  // Blacklist Domain Input & Import/Sync
  const [domainInput, setDomainInput] = useState("");
  const [domainError, setDomainError] = useState<string | null>(null);
  const [blacklistImportMode, setBlacklistImportMode] = useState<
    "merge" | "replace"
  >("merge");
  const [remoteUrlDraft, setRemoteUrlDraft] = useState(
    settings.blacklistRemoteUrl || ""
  );
  const [remoteSyncBusy, setRemoteSyncBusy] = useState(false);
  const [blacklistNotice, setBlacklistNotice] = useState<string | null>(null);
  const blacklistFileRef = useRef<HTMLInputElement | null>(null);
  const [domainSearch, setDomainSearch] = useState("");
  const [testingDomain, setTestingDomain] = useState<string | null>(null);
  const [domainProbeMap, setDomainProbeMap] = useState<
    Record<string, { ok: boolean; latencyMs: number | null }>
  >({});

  const filteredBlacklistDomains = useMemo(() => {
    const q = domainSearch.trim().toLowerCase();
    if (!q) return settings.blacklistDomains;
    return settings.blacklistDomains.filter((d) => d.toLowerCase().includes(q));
  }, [domainSearch, settings.blacklistDomains]);

  const handleProbeSingleDomain = async (domain: string) => {
    setTestingDomain(domain);
    try {
      const res = await onTestDomain(domain);
      setDomainProbeMap((prev) => ({
        ...prev,
        [domain]: { ok: res.ok, latencyMs: res.latencyMs },
      }));
    } catch {
      setDomainProbeMap((prev) => ({
        ...prev,
        [domain]: { ok: false, latencyMs: null },
      }));
    } finally {
      setTestingDomain(null);
    }
  };

  useEffect(() => {
    setRemoteUrlDraft(settings.blacklistRemoteUrl || "");
  }, [settings.blacklistRemoteUrl]);

  const localizedProfiles = useMemo(
    () => profiles.map((p) => localizeProfile(p, lang)),
    [profiles, lang]
  );

  const builtinProfiles = useMemo(
    () => localizedProfiles.filter((p) => !p.isCustom),
    [localizedProfiles]
  );
  const customProfiles = useMemo(
    () => localizedProfiles.filter((p) => p.isCustom),
    [localizedProfiles]
  );

  const localizedDnsPresets = useMemo(
    () => dnsPresets.map((d) => localizeDnsPreset(d, lang)),
    [dnsPresets, lang]
  );

  const selectedProfile =
    localizedProfiles.find((p) => p.id === settings.selectedProfileId) ??
    localizedProfiles[0];
  const selectedDnsPreset =
    localizedDnsPresets.find((d) => d.id === settings.dnsPresetId) ??
    localizedDnsPresets[0];

  const dnsBadge =
    settings.forceDnsRedir === false
      ? tr("Kapalı", "Off")
      : selectedDnsPreset?.name.split(" (")[0] ?? "DNS";

  const handleCustomDnsChange = (field: keyof CustomDnsConfig, val: string) => {
    const nextCustom: CustomDnsConfig = {
      ...settings.customDns,
      [field]:
        field === "ipv4Port" || field === "ipv6Port"
          ? Math.max(0, Math.min(65535, Number(val) || 0))
          : val,
    };
    onUpdateSettings({
      ...settings,
      dnsPresetId: "custom",
      customDns: nextCustom,
    });
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(commandPreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const openNewProfileForm = () => {
    setEditingId("");
    setCpName("");
    setCpShort("");
    setCpDesc("");
    setCpArgs("-5 --set-ttl 5");
    setCpDnsRedir(true);
    setSubTab("custom");
    setEditorOpen(true);
  };

  const openEditProfileForm = (profile: Profile) => {
    const raw = settings.customProfiles.find((c) => c.id === profile.id);
    setEditingId(profile.id);
    setCpName(raw?.name ?? profile.name);
    setCpShort(raw?.shortLabel ?? profile.shortLabel);
    setCpDesc(raw?.description ?? profile.description);
    setCpArgs(raw?.args ?? profile.baseArgs.join(" "));
    setCpDnsRedir(raw?.usesDnsRedir ?? profile.usesDnsRedir);
    setSubTab("custom");
    setEditorOpen(true);
  };

  const handleSaveCustom = async () => {
    setSavingCp(true);
    try {
      await onSaveCustomProfile({
        id: editingId,
        name: cpName,
        shortLabel: cpShort,
        description: cpDesc,
        args: cpArgs,
        usesDnsRedir: cpDnsRedir,
      });
      setEditorOpen(false);
    } finally {
      setSavingCp(false);
    }
  };

  const appendFlagChip = (flag: string) => {
    const trimmed = cpArgs.trim();
    if (trimmed.split(/\s+/).includes(flag)) return;
    setCpArgs(trimmed ? `${trimmed} ${flag}` : flag);
  };

  const handleAddDomain = () => {
    const entries = domainInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (entries.length === 0) return;

    const valid: string[] = [];
    for (const entry of entries) {
      const cleaned = cleanDomainInput(entry);
      if (!cleaned) {
        setDomainError(
          tr(
            `Geçersiz domain biçimi: "${entry}" (ör. discord.com)`,
            `Invalid domain format: "${entry}" (e.g. discord.com)`
          )
        );
        return;
      }
      valid.push(cleaned);
    }
    setDomainError(null);
    const merged = Array.from(
      new Set([...settings.blacklistDomains, ...valid])
    ).sort();
    onUpdateSettings({
      ...settings,
      blacklistEnabled: true,
      blacklistDomains: merged,
    });
    setDomainInput("");
  };

  const handleExportBlacklistTxt = () => {
    const content = [
      "# peepDPI Blacklist Export",
      ...settings.blacklistDomains,
      "",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "peepdpi-blacklist.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBlacklistNotice(
      tr(
        `${settings.blacklistDomains.length} alan adı peepdpi-blacklist.txt olarak indirildi.`,
        `Exported ${settings.blacklistDomains.length} domains to peepdpi-blacklist.txt.`
      )
    );
  };

  const handleImportBlacklistTxt = async (file: File) => {
    setDomainError(null);
    setBlacklistNotice(null);
    try {
      const text = await file.text();
      const parsed = parseBlacklistFileText(text);
      if (parsed.length === 0) {
        setDomainError(
          tr(
            "Seçilen dosyada geçerli alan adı bulunamadı.",
            "No valid domain names found in the selected file."
          )
        );
        return;
      }
      const nextDomains =
        blacklistImportMode === "replace"
          ? parsed
          : Array.from(new Set([...settings.blacklistDomains, ...parsed])).sort();
      onUpdateSettings({
        ...settings,
        blacklistEnabled: true,
        blacklistDomains: nextDomains,
      });
      setBlacklistNotice(
        tr(
          `${parsed.length} alan adı dosyadan okundu (Toplam: ${nextDomains.length}).`,
          `Imported ${parsed.length} domains from file (Total: ${nextDomains.length}).`
        )
      );
    } catch (e) {
      setDomainError(String(e));
    }
  };

  const handleSyncRemoteBlacklist = async () => {
    const url = remoteUrlDraft.trim();
    if (!url) return;
    setDomainError(null);
    setBlacklistNotice(null);
    setRemoteSyncBusy(true);
    try {
      const count = await onFetchRemoteBlacklist(url, blacklistImportMode);
      setBlacklistNotice(
        tr(
          `Uzak listeden ${count} geçerli alan adı başarıyla eşitlendi.`,
          `Synced ${count} valid domains from remote list.`
        )
      );
    } catch (e) {
      setDomainError(String(e));
    } finally {
      setRemoteSyncBusy(false);
    }
  };

  const handleTogglePack = (packDomains: string[]) => {
    const currentSet = new Set(settings.blacklistDomains);
    const allPresent = packDomains.every((d) => currentSet.has(d));
    let next: string[];
    if (allPresent) {
      next = settings.blacklistDomains.filter((d) => !packDomains.includes(d));
    } else {
      next = Array.from(
        new Set([...settings.blacklistDomains, ...packDomains])
      ).sort();
    }
    onUpdateSettings({
      ...settings,
      blacklistEnabled: next.length > 0 ? true : settings.blacklistEnabled,
      blacklistDomains: next,
    });
  };

  const handleRemoveDomain = (domain: string) => {
    const next = settings.blacklistDomains.filter((d) => d !== domain);
    onUpdateSettings({
      ...settings,
      blacklistDomains: next,
    });
  };

  const renderProfileCard = (profile: Profile) => {
    const isSelected = settings.selectedProfileId === profile.id;
    const isRunningThis = status?.activeProfileId === profile.id;

    return (
      <div
        key={profile.id}
        onClick={() =>
          onUpdateSettings({
            ...settings,
            selectedProfileId: profile.id,
          })
        }
        className={`text-left rounded-2xl p-4 border transition-all duration-150 cursor-pointer relative ${
          isSelected
            ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white shadow-sm"
            : "bg-white dark:bg-[#0f0f11] border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {profile.isCustom ? (
              <Sliders className="w-4 h-4 shrink-0" />
            ) : profile.recommended ? (
              <Sparkles className="w-4 h-4 shrink-0" />
            ) : profile.isAggressive ? (
              <Flame className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            )}
            <h3 className="text-[13px] font-semibold truncate">
              {profile.name}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {profile.isCustom && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditProfileForm(profile);
                  }}
                  title={tr("Düzenle", "Edit")}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    isSelected
                      ? "hover:bg-white/20 dark:hover:bg-black/15"
                      : "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
                  }`}
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCustomProfile(profile.id);
                  }}
                  title={tr("Sil", "Delete")}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    isSelected
                      ? "hover:bg-white/20 dark:hover:bg-black/15"
                      : "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
                  }`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
            <div
              className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                isSelected
                  ? "bg-white border-white text-black dark:bg-black dark:border-black dark:text-white"
                  : "border-zinc-300 dark:border-zinc-700"
              }`}
            >
              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </div>
          </div>
        </div>

        <p
          className={`text-[11px] mt-2 leading-relaxed ${
            isSelected
              ? "text-zinc-300 dark:text-zinc-600"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          {profile.description}
        </p>

        <div className="flex flex-wrap items-center gap-1.5 mt-3">
          {isRunningThis && (
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                isSelected
                  ? "bg-white/20 text-white dark:bg-black/15 dark:text-black"
                  : "bg-zinc-950 text-white dark:bg-white dark:text-black"
              }`}
            >
              {tr("Şu An Aktif", "Active Now")}
            </span>
          )}
          {profile.tags.map((tag) => (
            <span
              key={tag}
              className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${
                isSelected
                  ? "bg-white/15 text-zinc-100 dark:bg-black/10 dark:text-zinc-800"
                  : "bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800"
              }`}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const tabs: Array<{
    id: ProfilesSubTab;
    label: string;
    icon: typeof ShieldCheck;
    badge: string;
    highlightDot?: boolean;
  }> = [
    {
      id: "builtin",
      label: tr("Hazır Profiller", "Built-in Profiles"),
      icon: ShieldCheck,
      badge: String(builtinProfiles.length),
      highlightDot: Boolean(selectedProfile && !selectedProfile.isCustom),
    },
    {
      id: "custom",
      label: tr("Özel Parametreler", "Custom Profiles"),
      icon: Sliders,
      badge: String(customProfiles.length),
      highlightDot: Boolean(selectedProfile?.isCustom),
    },
    {
      id: "blacklist",
      label: "Blacklist",
      icon: Filter,
      badge: settings.blacklistEnabled
        ? `${settings.blacklistDomains.length} ${tr("aktif", "active")}`
        : String(settings.blacklistDomains.length),
      highlightDot:
        settings.blacklistEnabled && settings.blacklistDomains.length > 0,
    },
    {
      id: "dns",
      label: tr("Dahili DNS", "Built-in DNS"),
      icon: Globe2,
      badge: dnsBadge,
    },
  ];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">
            {tr("Profiller, Özel Parametreler & DNS", "Profiles, Custom Flags & DNS")}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {tr(
              "Hazır profiller, özel parametreler, Blacklist ve dahili DNS ayarlarını ayrı sekmelerde yönetin.",
              "Manage built-in presets, custom CLI profiles, domain Blacklist, and internal DNS redirection."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedProfile && (
            <span className="text-[11px] font-medium px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300">
              {tr("Seçili:", "Selected:")}{" "}
              <strong className="text-zinc-950 dark:text-white">
                {selectedProfile.shortLabel}
              </strong>
            </span>
          )}
          <button
            onClick={() => onApplyAndConnect(settings.selectedProfileId)}
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {status?.instantRunning
              ? tr("Yeni Profille Yeniden Başlat", "Restart With Selected Profile")
              : tr("Seçili Profille Bağlan", "Connect Selected Profile")}
          </button>
        </div>
      </div>

      {/* Internal Sub-Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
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
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                  active
                    ? "bg-white/20 text-white dark:bg-black/15 dark:text-black"
                    : tab.highlightDot
                    ? "bg-zinc-900 text-white dark:bg-zinc-200 dark:text-black"
                    : "bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400"
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Built-in Profiles */}
      {subTab === "builtin" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {builtinProfiles.map(renderProfileCard)}
        </div>
      )}

      {/* TAB 2: Custom Profiles / Custom Parameters */}
      {subTab === "custom" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                {tr("Özel Profiller & Parametreler", "Custom Profiles & CLI Flags")}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  "Kendi GoodbyeDPI bayraklarınızla sınırsız özel profil oluşturabilir, düzenleyebilir ve tepsi menüsünden seçebilirsiniz.",
                  "Create unlimited custom GoodbyeDPI flag profiles, edit them anytime, and pick them directly from the system tray."
                )}
              </p>
            </div>
            <button
              onClick={openNewProfileForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {tr("Yeni Özel Profil", "New Custom Profile")}
            </button>
          </div>

          {editorOpen && (
            <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border-2 border-zinc-950 dark:border-white p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-zinc-950 dark:text-white" />
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {editingId
                      ? tr("Özel Profili Düzenle", "Edit Custom Profile")
                      : tr("Yeni Özel Profil Oluştur", "Create New Custom Profile")}
                  </h3>
                </div>
                <button
                  onClick={() => setEditorOpen(false)}
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {tr("Profil Adı", "Profile Name")}
                  </label>
                  <input
                    type="text"
                    value={cpName}
                    onChange={(e) => setCpName(e.target.value)}
                    placeholder={tr("Örn: TurkNet Özel Ayarım", "e.g. Custom Fiber SNI")}
                    className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {tr("Kısa Etiket (Tepsi menüsü için)", "Short Label (for Tray menu)")}
                  </label>
                  <input
                    type="text"
                    value={cpShort}
                    onChange={(e) => setCpShort(e.target.value)}
                    placeholder={tr("Örn: TurkNet Özel", "e.g. Fiber SNI")}
                    className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  {tr("Açıklama (Opsiyonel)", "Description (Optional)")}
                </label>
                <input
                  type="text"
                  value={cpDesc}
                  onChange={(e) => setCpDesc(e.target.value)}
                  placeholder={tr(
                    "Bu profilin hangi ağda iyi çalıştığını not edebilirsiniz",
                    "Note which ISP or network this profile works best on"
                  )}
                  className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  {tr("GoodbyeDPI Parametreleri", "GoodbyeDPI CLI Arguments")}
                </label>
                <input
                  type="text"
                  value={cpArgs}
                  onChange={(e) => setCpArgs(e.target.value)}
                  placeholder="-5 --set-ttl 5 --wrong-checksum"
                  className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] text-zinc-500">
                    {tr("Hızlı bayrak ekle:", "Quick-insert flags:")}
                  </span>
                  {FLAG_CHIPS.map((flag) => (
                    <button
                      key={flag}
                      type="button"
                      onClick={() => appendFlagChip(flag)}
                      className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      + {flag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cpDnsRedir}
                    onChange={(e) => setCpDnsRedir(e.target.checked)}
                    className="accent-zinc-950 dark:accent-white w-4 h-4 rounded"
                  />
                  {tr(
                    "Dahili DNS Yönlendirme (`--dns-addr`) uygula",
                    "Apply Built-in DNS Redirection (`--dns-addr`)"
                  )}
                </label>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditorOpen(false)}
                    className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium cursor-pointer"
                  >
                    {tr("İptal", "Cancel")}
                  </button>
                  <button
                    onClick={handleSaveCustom}
                    disabled={savingCp || !cpName.trim() || !cpArgs.trim()}
                    className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingCp
                      ? tr("Kaydediliyor...", "Saving...")
                      : tr("Profili Kaydet", "Save Profile")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {customProfiles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customProfiles.map(renderProfileCard)}
            </div>
          ) : (
            !editorOpen && (
              <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-dashed border-zinc-300 dark:border-zinc-700 p-10 text-center space-y-3">
                <div className="w-10 h-10 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 mx-auto flex items-center justify-center">
                  <Sliders className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {tr("Henüz özel profil oluşturmadınız", "No custom profiles yet")}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
                    {tr(
                      "İnternet sağlayıcınıza özel TTL, fragmentasyon veya fake paket parametreleriyle kendi profilinizi kaydedebilirsiniz.",
                      "Save your own profile with custom TTL, SNI fragmentation, or fake-packet flags tailored to your ISP."
                    )}
                  </p>
                </div>
                <button
                  onClick={openNewProfileForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr("İlk Özel Profili Oluştur", "Create Your First Profile")}
                </button>
              </div>
            )
          )}
        </div>
      )}

      {/* TAB 3: Domain List / Blacklist */}
      {subTab === "blacklist" && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Filter className="w-4 h-4 text-zinc-900 dark:text-white" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {tr(
                      "Domain Listesi / Blacklist (`--blacklist`)",
                      "Domain List / Blacklist (`--blacklist`)"
                    )}
                  </h3>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
                    {settings.blacklistDomains.length} {tr("domain", "domains")}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Etkinleştirildiğinde DPI atlatma yalnızca aşağıdaki alan adlarına uygulanır; banka, e-Devlet ve diğer siteler etkilenmez.",
                    "When enabled, DPI bypass applies strictly to the domains below; banking, government, and other websites remain untouched."
                  )}
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={settings.blacklistEnabled}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    blacklistEnabled: e.target.checked,
                  })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 peer-checked:bg-zinc-950 dark:peer-checked:bg-white transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white dark:after:bg-black peer-checked:after:bg-white dark:peer-checked:after:bg-black after:shadow-sm after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>

          {/* Ready-made Packs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-zinc-500">
              {tr("Hazır Paketler:", "Preset Packs:")}
            </span>
            {DOMAIN_PACKS.map((pack) => {
              const active = pack.domains.every((d) =>
                settings.blacklistDomains.includes(d)
              );
              const packLabel =
                pack.id === "media"
                  ? tr("Pastebin & Medya", "Pastebin & Media")
                  : pack.label;
              return (
                <button
                  key={pack.id}
                  onClick={() => handleTogglePack(pack.domains)}
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                      : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600"
                  }`}
                >
                  {active ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                  {packLabel} ({pack.domains.length})
                </button>
              );
            })}
            {settings.blacklistDomains.length > 0 && (
              <button
                onClick={() =>
                  onUpdateSettings({ ...settings, blacklistDomains: [] })
                }
                className="ml-auto text-[11px] text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                {tr("Listeyi Temizle", "Clear List")}
              </button>
            )}
          </div>

          {/* Add Custom Domain */}
          <div className="flex gap-2">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => {
                setDomainInput(e.target.value);
                if (domainError) setDomainError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddDomain();
                }
              }}
              placeholder={tr(
                "Domain ekle (ör. discord.com, roblox.com)",
                "Add domain (e.g. discord.com, roblox.com)"
              )}
              className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
            />
            <button
              onClick={handleAddDomain}
              disabled={!domainInput.trim()}
              className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              {tr("Ekle", "Add")}
            </button>
          </div>

          {domainError && (
            <p className="text-[11px] text-zinc-700 dark:text-zinc-300 font-medium">
              {domainError}
            </p>
          )}

          {/* Domain Filter & Chips */}
          {settings.blacklistDomains.length > 0 ? (
            <div className="space-y-2.5">
              {settings.blacklistDomains.length >= 6 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={domainSearch}
                    onChange={(e) => setDomainSearch(e.target.value)}
                    placeholder={tr(
                      `Domain ara... (${filteredBlacklistDomains.length}/${settings.blacklistDomains.length})`,
                      `Filter domains... (${filteredBlacklistDomains.length}/${settings.blacklistDomains.length})`
                    )}
                    className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl pl-8 pr-8 py-1.5 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                  {domainSearch && (
                    <button
                      type="button"
                      onClick={() => setDomainSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto pt-0.5">
                {filteredBlacklistDomains.map((d) => {
                  const probe = domainProbeMap[d];
                  const isTestingThis = testingDomain === d;
                  return (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                    >
                      <span>{d}</span>
                      {probe && (
                        <span
                          className={`text-[9px] font-semibold px-1 py-0.5 rounded ${
                            probe.ok
                              ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                              : "bg-zinc-300 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {probe.ok
                            ? probe.latencyMs !== null
                              ? `${probe.latencyMs}ms`
                              : "OK"
                            : tr("Hata", "Fail")}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleProbeSingleDomain(d)}
                        disabled={testingDomain !== null}
                        className="text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer disabled:opacity-40"
                        title={tr(`${d} erişimini test et`, `Test reachability of ${d}`)}
                      >
                        {isTestingThis ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Activity className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(d)}
                        className="text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                        aria-label={tr(`${d} kaldır`, `Remove ${d}`)}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
                {filteredBlacklistDomains.length === 0 && (
                  <p className="text-[11px] text-zinc-500">
                    {tr(
                      "Aramanızla eşleşen alan adı bulunamadı.",
                      "No domains match your search."
                    )}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">
              {tr(
                "Henüz domain eklenmedi. Yukarıdaki hazır paketlere tıklayarak hızlıca ekleyebilirsiniz.",
                "No domains added yet. Click any preset pack above to add domains quickly."
              )}
            </p>
          )}

          {/* .txt Import / Export & Remote HTTPS Sync */}
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-zinc-950 dark:text-white">
                  {tr(
                    ".txt İçe / Dışa Aktar & Uzak Liste Eşitleme",
                    ".txt Import / Export & Remote List Sync"
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "Yorum satırları (#, //) ve hosts IP ön ekleri otomatik temizlenir.",
                    "Comments (#, //) and hosts-file IP prefixes are stripped automatically."
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setBlacklistImportMode("merge")}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      blacklistImportMode === "merge"
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {tr("Birleştir", "Merge")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlacklistImportMode("replace")}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      blacklistImportMode === "replace"
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {tr("Değiştir", "Replace")}
                  </button>
                </div>

                <input
                  ref={blacklistFileRef}
                  type="file"
                  accept=".txt,.list,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) handleImportBlacklistTxt(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => blacklistFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {tr(".txt İçe Aktar", "Import .txt")}
                </button>
                <button
                  type="button"
                  onClick={handleExportBlacklistTxt}
                  disabled={settings.blacklistDomains.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  {tr(".txt Dışa Aktar", "Export .txt")}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={remoteUrlDraft}
                onChange={(e) => {
                  setRemoteUrlDraft(e.target.value);
                  if (domainError) setDomainError(null);
                }}
                placeholder="https://raw.githubusercontent.com/.../blacklist.txt"
                className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
              />
              <button
                type="button"
                onClick={handleSyncRemoteBlacklist}
                disabled={remoteSyncBusy || !remoteUrlDraft.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {remoteSyncBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudDownload className="w-3.5 h-3.5" />
                )}
                {tr("URL'den Eşitle", "Sync from URL")}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {tr("Otomatik Uzak Liste Yenileme:", "Auto-Refresh Remote List:")}
                </span>
                <select
                  value={settings.blacklistAutoSyncHours || 0}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      blacklistAutoSyncHours: Number(e.target.value) || 0,
                    })
                  }
                  className="bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-lg px-2 py-1 text-[11px] text-zinc-900 dark:text-zinc-100 cursor-pointer"
                >
                  <option value={0}>{tr("Kapalı", "Off")}</option>
                  <option value={24}>{tr("Günlük (24 saat)", "Daily (24h)")}</option>
                  <option value={168}>{tr("Haftalık (7 gün)", "Weekly (7d)")}</option>
                </select>
              </div>
              {settings.blacklistLastSyncedAt && (
                <span className="font-mono text-[10px]">
                  {tr("Son eşitleme:", "Last synced:")}{" "}
                  {new Date(settings.blacklistLastSyncedAt).toLocaleString()}
                </span>
              )}
            </div>

            {blacklistNotice && (
              <div className="text-[11px] text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2">
                {blacklistNotice}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Built-in DNS Redirect Selector */}
      {subTab === "dns" && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Globe2 className="w-4 h-4 text-zinc-900 dark:text-white" />
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("Dahili DNS Yönlendirme Seçici", "Built-in DNS Redirection Selector")}
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "DNS yönlendirmesi kullanan profillerde (`--dns-addr`) hangi DNS sunucusunun kullanılacağını seçin.",
                    "Choose which DNS resolver is used for profiles with internal DNS redirection (`--dns-addr`)."
                  )}
                </p>
              </div>
            </div>

            <select
              value={
                settings.forceDnsRedir === null
                  ? "auto"
                  : settings.forceDnsRedir
                  ? "on"
                  : "off"
              }
              onChange={(e) => {
                const v = e.target.value;
                onUpdateSettings({
                  ...settings,
                  forceDnsRedir: v === "auto" ? null : v === "on",
                });
              }}
              className="bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-zinc-950 dark:focus:border-white cursor-pointer"
            >
              <option value="auto" className="bg-white dark:bg-zinc-950">
                {tr("Profil Varsayılanı", "Profile Default")} (
                {selectedProfile?.usesDnsRedir
                  ? tr("Açık", "On")
                  : tr("Kapalı", "Off")}
                )
              </option>
              <option value="on" className="bg-white dark:bg-zinc-950">
                {tr("Tüm Profillerde Zorla Açık", "Force On For All Profiles")}
              </option>
              <option value="off" className="bg-white dark:bg-zinc-950">
                {tr("Dahili DNS Kapalı", "Built-in DNS Off")}
              </option>
            </select>
          </div>

          {/* DNS Preset Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {localizedDnsPresets.map((preset) => {
              const active = settings.dnsPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      dnsPresetId: preset.id,
                    })
                  }
                  className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer ${
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                      : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600"
                  }`}
                >
                  <div className="text-xs font-semibold truncate">
                    {preset.name.split(" (")[0]}
                  </div>
                  <div
                    className={`text-[10px] font-mono mt-0.5 truncate ${
                      active
                        ? "text-zinc-300 dark:text-zinc-600"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {preset.id === "custom"
                      ? `${settings.customDns.ipv4}:${settings.customDns.ipv4Port}`
                      : `${preset.ipv4}:${preset.ipv4Port}`}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDnsPreset && (
            <div className="flex items-start gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-black border border-zinc-200/70 dark:border-zinc-800/70 rounded-xl px-3 py-2">
              <Info className="w-3.5 h-3.5 text-zinc-800 dark:text-zinc-200 shrink-0 mt-0.5" />
              <span>{selectedDnsPreset.note}</span>
            </div>
          )}

          {/* Custom DNS Form */}
          {settings.dnsPresetId === "custom" && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  {tr("IPv4 Adresi", "IPv4 Address")}
                </label>
                <input
                  type="text"
                  value={settings.customDns.ipv4}
                  onChange={(e) =>
                    handleCustomDnsChange("ipv4", e.target.value)
                  }
                  placeholder="77.88.8.8"
                  className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  IPv4 Port
                </label>
                <input
                  type="number"
                  value={settings.customDns.ipv4Port}
                  onChange={(e) =>
                    handleCustomDnsChange("ipv4Port", e.target.value)
                  }
                  placeholder="1253"
                  className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  {tr("IPv6 Adresi (Opsiyonel)", "IPv6 Address (Optional)")}
                </label>
                <input
                  type="text"
                  value={settings.customDns.ipv6}
                  onChange={(e) =>
                    handleCustomDnsChange("ipv6", e.target.value)
                  }
                  placeholder="2a02:6b8::feed:0ff"
                  className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  IPv6 Port
                </label>
                <input
                  type="number"
                  value={settings.customDns.ipv6Port}
                  onChange={(e) =>
                    handleCustomDnsChange("ipv6Port", e.target.value)
                  }
                  placeholder="1253"
                  className="w-full bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Persistent Live Command Preview across all sub-tabs */}
      <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
          <span className="font-medium">
            {tr("Canlı Komut Önizlemesi", "Live Command Preview")}
          </span>
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" /> {tr("Kopyalandı", "Copied")}
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> {tr("Kopyala", "Copy")}
              </>
            )}
          </button>
        </div>
        <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 font-mono text-xs text-zinc-900 dark:text-zinc-200 break-all">
          {commandPreview}
        </div>
      </div>
    </div>
  );
}

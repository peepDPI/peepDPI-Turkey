import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eraser,
  Gauge,
  Globe,
  Info,
  Loader2,
  Lock,
  Network,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { useI18n } from "../i18n";
import SubTabs, { type SubTabItem } from "./SubTabs";
import type {
  DnsBenchmarkEntry,
  DohStatus,
  NetworkAdapterInfo,
} from "../types";

type AdapterDnsSubTab = "doh" | "standard" | "benchmark";

interface AdapterDnsViewProps {
  adapters: NetworkAdapterInfo[];
  dohStatus: DohStatus | null;
  loading: boolean;
  isAdmin: boolean;
  dnsBenchResults: DnsBenchmarkEntry[];
  dnsBenchLoading: boolean;
  onRefresh: () => void;
  onRunDnsBenchmark: () => Promise<void>;
  onSelectBuiltinDnsPreset: (presetId: string) => void;
  onApplyDns: (
    adapterName: string,
    primary: string,
    secondary?: string
  ) => Promise<void>;
  onResetDhcp: (adapterName: string) => Promise<void>;
  onFlushDns: () => Promise<void>;
  onApplyDoh: (
    adapterName: string,
    providerId: string,
    allowFallback: boolean
  ) => Promise<void>;
  onDisableDoh: (providerId?: string | null) => Promise<void>;
}

export function AdapterDnsView({
  adapters,
  dohStatus,
  loading,
  isAdmin,
  dnsBenchResults,
  dnsBenchLoading,
  onRefresh,
  onRunDnsBenchmark,
  onSelectBuiltinDnsPreset,
  onApplyDns,
  onResetDhcp,
  onFlushDns,
  onApplyDoh,
  onDisableDoh,
}: AdapterDnsViewProps) {
  const { tr } = useI18n();
  const [selectedAdapter, setSelectedAdapter] = useState<string>("");
  const [customPrimary, setCustomPrimary] = useState("1.1.1.1");
  const [customSecondary, setCustomSecondary] = useState("1.0.0.1");
  const [allowFallback, setAllowFallback] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  const ADAPTER_DNS_PRESETS = [
    {
      id: "cloudflare",
      name: "Cloudflare DNS",
      primary: "1.1.1.1",
      secondary: "1.0.0.1",
      tag: tr("En Hızlı", "Fastest"),
    },
    {
      id: "yandex",
      name: "Yandex DNS",
      primary: "77.88.8.8",
      secondary: "77.88.8.1",
      tag: tr("TR Önerilen", "Alt DNS"),
    },
    {
      id: "google",
      name: "Google DNS",
      primary: "8.8.8.8",
      secondary: "8.8.4.4",
      tag: tr("Standart", "Standard"),
    },
    {
      id: "adguard",
      name: "AdGuard DNS",
      primary: "94.140.14.14",
      secondary: "94.140.15.15",
      tag: tr("Reklam Engelli", "Ad Blocking"),
    },
  ];

  useEffect(() => {
    if (adapters.length > 0) {
      const stillExists = adapters.some((a) => a.name === selectedAdapter);
      if (!stillExists) {
        setSelectedAdapter(adapters[0].name);
      }
    }
  }, [adapters, selectedAdapter]);

  const activeAdapter = adapters.find((a) => a.name === selectedAdapter);
  const [subTab, setSubTab] = useState<AdapterDnsSubTab>("doh");
  const subTabs: Array<SubTabItem<AdapterDnsSubTab>> = [
    { id: "doh", label: tr("Şifreli DNS (DoH)", "Encrypted DNS (DoH)"), icon: Lock },
    { id: "standard", label: tr("Standart DNS", "Standard DNS"), icon: Globe },
    { id: "benchmark", label: tr("DNS Hız Testi", "DNS Benchmark"), icon: Gauge },
  ];

  const activeDohIps = useMemo(() => {
    const set = new Set<string>();
    for (const s of dohStatus?.configuredServers ?? []) {
      if (s.autoUpgrade) {
        set.add(s.serverAddress.trim());
      }
    }
    return set;
  }, [dohStatus]);

  const adapterHasDoh = (adapter: NetworkAdapterInfo) =>
    !adapter.isDhcpDns &&
    adapter.dnsServers.some((ip) => activeDohIps.has(ip.trim()));

  const runAction = async (fn: () => Promise<void>) => {
    setBusyAction(true);
    try {
      await fn();
    } finally {
      setBusyAction(false);
    }
  };

  const maxBenchMs = useMemo(() => {
    const valid = dnsBenchResults
      .map((r) => r.latencyMs ?? 0)
      .filter((v) => v > 0);
    return valid.length > 0 ? Math.max(...valid, 50) : 100;
  }, [dnsBenchResults]);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">
            {tr(
              "Windows Adaptör DNS, DoH & DNS Hız Testi",
              "Windows Adapter DNS, DoH & DNS Benchmark"
            )}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {tr(
              "DNS gecikmelerini ölçüp en hızlısını bulun, Windows 11'de Şifreli DNS (DoH) açın veya adaptör DNS'inizi DHCP'ye sıfırlayın.",
              "Benchmark DNS latency to find the fastest resolver, enable native Windows 11 DNS-over-HTTPS (DoH), or reset to DHCP."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => runAction(onFlushDns)}
            disabled={busyAction}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <Eraser className="w-3.5 h-3.5" />
            {tr("DNS Önbelleği Temizle", "Flush DNS Cache")}
          </button>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-[#0f0f11] dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            {tr("Yenile", "Refresh")}
          </button>
        </div>
      </div>

      {/* Info Box */}
      <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-zinc-900 dark:text-white shrink-0 mt-0.5" />
        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {tr(
            "Dahili DNS yönlendirmesi içermeyen profillerde (ör. Alternatif 1, 2 ve 6) bu ekrandan Cloudflare (1.1.1.1) veya Yandex (77.88.8.8) tanımlamanız önerilir. Windows 11 kullanıcıları aşağıdan Şifreli DNS (DoH) ile sorgularını HTTPS üzerinden koruyabilir.",
            "For profiles without internal DNS redirection, configure Cloudflare (1.1.1.1) or Google (8.8.8.8) here. Windows 11 users can enable native DNS-over-HTTPS (DoH) below to encrypt DNS queries."
          )}
        </p>
      </div>

      {/* Adapter List */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {tr("Aktif Ağ Adaptörleri", "Active Network Adapters")}
        </h3>
        {loading && adapters.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-8 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-900 dark:text-white" />
            {tr("Ağ adaptörleri taranıyor...", "Scanning network adapters...")}
          </div>
        ) : adapters.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-6 text-center text-xs text-zinc-500">
            {tr(
              "Aktif (bağlı) ağ adaptörü bulunamadı.",
              "No active network adapter found."
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {adapters.map((adapter) => {
              const selected = adapter.name === selectedAdapter;
              const isDohEncrypted = adapterHasDoh(adapter);
              return (
                <button
                  key={adapter.name}
                  onClick={() => setSelectedAdapter(adapter.name)}
                  className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    selected
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                      : "bg-white dark:bg-[#0f0f11] border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Network className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">
                          {adapter.name}
                        </div>
                        <div
                          className={`text-[11px] truncate ${
                            selected
                              ? "text-zinc-300 dark:text-zinc-600"
                              : "text-zinc-500 dark:text-zinc-400"
                          }`}
                        >
                          {adapter.interfaceDescription}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDohEncrypted && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                            selected
                              ? "bg-white text-black dark:bg-black dark:text-white"
                              : "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          }`}
                        >
                          <Lock className="w-2.5 h-2.5" />
                          DoH
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${
                          selected
                            ? "bg-white/15 text-white dark:bg-black/10 dark:text-black"
                            : "bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800"
                        }`}
                      >
                        {adapter.isDhcpDns
                          ? tr("Otomatik (DHCP)", "Automatic (DHCP)")
                          : tr("Özel DNS", "Custom DNS")}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10px] ${
                        selected
                          ? "text-zinc-300 dark:text-zinc-600"
                          : "text-zinc-500"
                      }`}
                    >
                      {tr("Mevcut DNS:", "Current DNS:")}
                    </span>
                    {adapter.dnsServers.length > 0 ? (
                      adapter.dnsServers.map((ip) => (
                        <span
                          key={ip}
                          className={`font-mono text-[11px] px-2 py-0.5 rounded ${
                            selected
                              ? "bg-white/15 text-white dark:bg-black/10 dark:text-black"
                              : "bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                          }`}
                        >
                          {ip}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] opacity-60">
                        {tr("Belirtilmemiş", "Not specified")}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Internal Sub-Tabs (all actions apply to the adapter selected above) */}
      <SubTabs
        tabs={subTabs}
        active={subTab}
        onChange={setSubTab}
        ariaLabel={tr("DNS bölümleri", "DNS sections")}
      />

      {/* v1.0.7 DNS Speed Benchmark Card */}
      {subTab === "benchmark" && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0">
                <Gauge className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tr("DNS Hız Testi (DNS Benchmark)", "DNS Speed Benchmark")}
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Cloudflare, Yandex (1253 & 53), Google, AdGuard ve Quad9 sunucularını paralel sorgulayıp en düşük gecikmeli DNS'i bulur.",
                    "Concurrently benchmarks Cloudflare, Yandex (1253 & 53), Google, AdGuard, and Quad9 resolvers to find the fastest DNS on your ISP."
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onRunDnsBenchmark}
              disabled={dnsBenchLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              {dnsBenchLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Gauge className="w-3.5 h-3.5" />
              )}
              {dnsBenchLoading
                ? tr("Ölçülüyor...", "Benchmarking...")
                : dnsBenchResults.length > 0
                ? tr("Tekrar Ölç", "Re-run Benchmark")
                : tr("DNS Hız Testini Başlat", "Run DNS Benchmark")}
            </button>
          </div>

          {dnsBenchResults.length > 0 && (
            <div className="space-y-2">
              {dnsBenchResults.map((entry, idx) => {
                const isFastest = idx === 0 && entry.reachable;
                const barPct =
                  entry.reachable && entry.latencyMs
                    ? Math.max(8, Math.min(100, Math.round((entry.latencyMs / maxBenchMs) * 100)))
                    : 0;

                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-3 ${
                      isFastest
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                        : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold">{entry.name}</span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                            isFastest
                              ? "bg-white/15 dark:bg-black/15"
                              : "bg-zinc-200/70 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          {entry.ip}:{entry.port}
                        </span>
                        {isFastest && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-black dark:bg-black dark:text-white">
                            {tr("En Hızlı", "Fastest")}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex-1 max-w-xs h-1.5 rounded-full overflow-hidden ${
                            isFastest
                              ? "bg-white/20 dark:bg-black/15"
                              : "bg-zinc-200 dark:bg-zinc-800"
                          }`}
                        >
                          <div
                            className={`h-full rounded-full transition-all ${
                              isFastest
                                ? "bg-white dark:bg-black"
                                : "bg-zinc-900 dark:bg-zinc-300"
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] font-semibold">
                          {entry.reachable && entry.latencyMs !== null
                            ? `${entry.latencyMs} ms`
                            : tr("Yanıt yok", "Timeout")}
                        </span>
                      </div>
                    </div>

                    {entry.reachable && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {dohStatus?.supported &&
                          entry.dohProviderId &&
                          activeAdapter && (
                            <button
                              type="button"
                              disabled={!isAdmin || busyAction}
                              onClick={() =>
                                runAction(() =>
                                  onApplyDoh(
                                    activeAdapter.name,
                                    entry.dohProviderId!,
                                    allowFallback
                                  )
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                                isFastest
                                  ? "bg-white text-black hover:bg-zinc-200 dark:bg-black dark:text-white dark:hover:bg-zinc-800"
                                  : "bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                              }`}
                            >
                              {tr("DoH Uygula", "Apply DoH")}
                            </button>
                          )}
                        {activeAdapter && entry.port === 53 && (
                          <button
                            type="button"
                            disabled={!isAdmin || busyAction}
                            onClick={() =>
                              runAction(() =>
                                onApplyDns(
                                  activeAdapter.name,
                                  entry.ip,
                                  entry.secondaryIp
                                )
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer disabled:opacity-40 border ${
                              isFastest
                                ? "border-white/25 hover:bg-white/15 dark:border-black/25 dark:hover:bg-black/10"
                                : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            }`}
                          >
                            {tr("Adaptöre Uygula", "Set Adapter")}
                          </button>
                        )}
                        {entry.builtinPresetId && (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectBuiltinDnsPreset(entry.builtinPresetId!)
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer border ${
                              isFastest
                                ? "border-white/25 hover:bg-white/15 dark:border-black/25 dark:hover:bg-black/10"
                                : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            }`}
                          >
                            {tr("Dahili DNS Yap", "Use Built-in DNS")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Windows 11 Encrypted DNS (DoH) Section */}
      {subTab === "doh" && activeAdapter && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {tr(
                      "Windows Şifreli DNS (DNS-over-HTTPS)",
                      "Windows Encrypted DNS (DNS-over-HTTPS)"
                    )}
                  </h3>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                      dohStatus?.supported
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800"
                    }`}
                  >
                    {dohStatus?.supported
                      ? `Windows 11 · ${tr("Derleme", "Build")} ${dohStatus.osBuild}`
                      : tr("Windows 11 Gerekli", "Windows 11 Required")}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {dohStatus?.note ||
                    tr(
                      "Windows DNS-over-HTTPS durumu denetleniyor...",
                      "Checking Windows DNS-over-HTTPS capability..."
                    )}
                </p>
              </div>
            </div>

            {dohStatus?.supported && activeDohIps.size > 0 && (
              <button
                onClick={() => runAction(() => onDisableDoh(null))}
                disabled={!isAdmin || busyAction}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Unlock className="w-3.5 h-3.5" />
                {tr("DoH Şifrelemesini Kapat", "Disable DoH Encryption")}
              </button>
            )}
          </div>

          {dohStatus?.supported && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {dohStatus.providers.map((provider) => {
                  const isCurrentAdapter =
                    !activeAdapter.isDhcpDns &&
                    activeAdapter.dnsServers[0] === provider.primary;
                  const isDohActive =
                    isCurrentAdapter && activeDohIps.has(provider.primary);

                  return (
                    <button
                      key={provider.id}
                      onClick={() =>
                        runAction(() =>
                          onApplyDoh(
                            activeAdapter.name,
                            provider.id,
                            allowFallback
                          )
                        )
                      }
                      disabled={!isAdmin || busyAction}
                      className={`rounded-xl p-3.5 text-left border transition-all cursor-pointer disabled:opacity-50 ${
                        isDohActive
                          ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                          : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">
                          {provider.name}
                        </span>
                        {isDohActive ? (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 opacity-50 shrink-0" />
                        )}
                      </div>
                      <div className="font-mono text-[11px] mt-1.5">
                        {provider.primary} · {provider.secondary}
                      </div>
                      <div
                        className={`font-mono text-[10px] truncate mt-1 ${
                          isDohActive
                            ? "text-zinc-300 dark:text-zinc-600"
                            : "text-zinc-500"
                        }`}
                        title={provider.dohTemplate}
                      >
                        {provider.dohTemplate.replace(/^https:\/\//, "")}
                      </div>
                      <span
                        className={`inline-block mt-2 text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          isDohActive
                            ? "bg-white/15 text-white dark:bg-black/10 dark:text-black"
                            : "bg-zinc-200/70 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {isDohActive ? tr("DoH Aktif", "DoH Active") : provider.tag}
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={allowFallback}
                  onChange={(e) => setAllowFallback(e.target.checked)}
                  className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-950 dark:accent-white"
                />
                <span>
                  {tr(
                    "DoH sunucusu geçici olarak yanıt vermezse standart UDP DNS yedeklemesine izin ver (bağlantı kesilmesini önler)",
                    "Allow fallback to standard UDP DNS if the DoH server is temporarily unreachable"
                  )}
                </span>
              </label>
            </>
          )}
        </div>
      )}

      {/* Standard IPv4 DNS Actions for Selected Adapter */}
      {subTab === "standard" && activeAdapter && (
        <div className="rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-zinc-900 dark:text-white" />
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                {tr(
                  `"${activeAdapter.name}" için Standart Hızlı DNS`,
                  `Quick IPv4 DNS for "${activeAdapter.name}"`
                )}
              </h3>
            </div>
            <button
              onClick={() => runAction(() => onResetDhcp(activeAdapter.name))}
              disabled={!isAdmin || busyAction}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {tr("Otomatiğe Sıfırla (DHCP)", "Reset to Automatic (DHCP)")}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {ADAPTER_DNS_PRESETS.map((preset) => {
              const isCurrent =
                !activeAdapter.isDhcpDns &&
                activeAdapter.dnsServers[0] === preset.primary;

              return (
                <button
                  key={preset.id}
                  onClick={() =>
                    runAction(() =>
                      onApplyDns(
                        activeAdapter.name,
                        preset.primary,
                        preset.secondary
                      )
                    )
                  }
                  disabled={!isAdmin || busyAction}
                  className={`rounded-xl p-3.5 text-left border transition-all cursor-pointer disabled:opacity-50 ${
                    isCurrent
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-black dark:border-white"
                      : "bg-zinc-50 dark:bg-black border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{preset.name}</span>
                    {isCurrent && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                  <div className="font-mono text-[11px] mt-2">
                    {preset.primary}
                  </div>
                  <div
                    className={`font-mono text-[11px] ${
                      isCurrent
                        ? "text-zinc-300 dark:text-zinc-600"
                        : "text-zinc-500"
                    }`}
                  >
                    {preset.secondary}
                  </div>
                  <span
                    className={`inline-block mt-2 text-[10px] px-1.5 py-0.5 rounded ${
                      isCurrent
                        ? "bg-white/15 text-white dark:bg-black/10 dark:text-black"
                        : "bg-zinc-200/70 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {preset.tag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom IPv4 Form */}
          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2.5">
              {tr("Özel IPv4 DNS Adresi", "Custom IPv4 DNS")}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={customPrimary}
                onChange={(e) => setCustomPrimary(e.target.value)}
                placeholder={tr("Birincil DNS (ör. 1.1.1.1)", "Primary DNS (e.g. 1.1.1.1)")}
                className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
              />
              <input
                type="text"
                value={customSecondary}
                onChange={(e) => setCustomSecondary(e.target.value)}
                placeholder={tr("İkincil DNS (opsiyonel)", "Secondary DNS (optional)")}
                className="flex-1 bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-950 dark:focus:border-white"
              />
              <button
                onClick={() =>
                  runAction(() =>
                    onApplyDns(
                      activeAdapter.name,
                      customPrimary,
                      customSecondary
                    )
                  )
                }
                disabled={!isAdmin || busyAction || !customPrimary.trim()}
                className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {busyAction
                  ? tr("Uygulanıyor...", "Applying...")
                  : tr("Özel DNS Uygula", "Apply Custom DNS")}
              </button>
            </div>
            {!isAdmin && (
              <p className="text-[11px] text-zinc-500 mt-2">
                {tr(
                  "Adaptör DNS veya DoH değiştirmek için Yönetici yetkisi gereklidir.",
                  "Administrator privileges are required to modify Adapter DNS or Windows 11 DoH."
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

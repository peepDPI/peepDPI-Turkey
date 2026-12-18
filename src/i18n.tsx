import { createContext, useContext, type ReactNode } from "react";
import { translateErrorToEnglish } from "./backendErrors";
import logTemplates from "./logTemplates.json";
import type {
  DefenderExclusionStatus,
  DiagnosticsReport,
  DnsPreset,
  DohStatus,
  EmergencyRecoveryReport,
  LanguageMode,
  LogEntry,
  Profile,
} from "./types";

export type ResolvedLang = "tr" | "en";

interface I18nContextValue {
  lang: ResolvedLang;
  isEn: boolean;
  tr: (turkish: string, english: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "tr",
  isEn: false,
  tr: (turkish) => turkish,
});

export function resolveLanguage(
  mode: LanguageMode | string | undefined,
  edition: "turkey" | "global" = "turkey"
): ResolvedLang {
  if (mode === "tr") return "tr";
  if (mode === "en") return "en";
  if (edition === "global") return "en";
  try {
    const nav = (navigator.language || "").toLowerCase();
    return nav.startsWith("tr") ? "tr" : "en";
  } catch {
    return "tr";
  }
}

export function LanguageProvider({
  lang,
  children,
}: {
  lang: ResolvedLang;
  children: ReactNode;
}) {
  const isEn = lang === "en";
  const tr = (turkish: string, english: string) => (isEn ? english : turkish);
  return (
    <I18nContext.Provider value={{ lang, isEn, tr }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

const TURKEY_PROFILE_EN: Record<
  string,
  { name: string; shortLabel: string; description: string; tags: string[] }
> = {
  turkey_default: {
    name: "Standard Turkey (Built-in DNS Redir)",
    shortLabel: "Standard TR",
    description:
      "Recommended default preset for most Turkish ISPs. Includes built-in DNS redirection (Yandex Port 1253), no manual Windows DNS change required.",
    tags: ["Recommended", "Built-in DNS", "TTL 5"],
  },
  superonline_alt1: {
    name: "Alternative 1 — Superonline (TTL 3)",
    shortLabel: "Alt. 1 (SO)",
    description:
      "First alternative using TTL 3 for Superonline Fiber. Does not redirect DNS internally; set custom DNS under Adapter DNS.",
    tags: ["Superonline", "Manual DNS", "TTL 3"],
  },
  superonline_alt2: {
    name: "Alternative 2 — Superonline (No TTL)",
    shortLabel: "Alt. 2 (SO)",
    description:
      "Recommended if TTL causes slowdowns on specific sites. Requires manual Windows DNS or Windows 11 DoH.",
    tags: ["Superonline", "Manual DNS", "No TTL"],
  },
  superonline_alt3: {
    name: "Alternative 3 — Superonline (TTL 3 + DNS)",
    shortLabel: "Alt. 3 (SO)",
    description:
      "Built-in DNS redirection edition of Alternative 1. No manual Windows DNS configuration needed.",
    tags: ["Superonline", "Built-in DNS", "TTL 3"],
  },
  superonline_alt4: {
    name: "Alternative 4 — Superonline (No TTL + DNS)",
    shortLabel: "Alt. 4 (SO)",
    description:
      "Avoids TTL-related site slowdowns while providing built-in DNS redirection. Balanced top pick for Superonline Fiber.",
    tags: ["Superonline", "Built-in DNS", "No TTL"],
  },
  superonline_alt5: {
    name: "Alternative 5 — Aggressive (-9 + DNS)",
    shortLabel: "Alt. 5 (-9)",
    description:
      "Combines aggressive DPI bypass (-9) with built-in DNS redirection. Try this if other profiles fail.",
    tags: ["Superonline", "Built-in DNS", "Aggressive -9"],
  },
  superonline_alt6: {
    name: "Alternative 6 — Aggressive (-9)",
    shortLabel: "Alt. 6 (-9)",
    description:
      "Aggressive DPI bypass (-9) without internal DNS redirection. Pair with Adapter DNS or Windows 11 DoH.",
    tags: ["Superonline", "Manual DNS", "Aggressive -9"],
  },
};

const GLOBAL_PROFILE_TR: Record<
  string,
  { name: string; shortLabel: string; description: string; tags: string[] }
> = {
  global_default: {
    name: "Global Standart (-9 + Dahili DNS)",
    shortLabel: "Global (-9)",
    description:
      "Dünya genelindeki çoğu İSS için önerilen evrensel DPI atlatma (-9) ve dahili DNS yönlendirme profili.",
    tags: ["Önerilen", "Dahili DNS", "Mod -9"],
  },
  global_nodns: {
    name: "Global Standart (-9, Sistem DNS)",
    shortLabel: "Global DNS'siz",
    description:
      "Dahili DNS yönlendirme olmadan evrensel -9 modu. Windows 11 Şifreli DNS (DoH) ile ideal uyum sağlar.",
    tags: ["Sistem DNS", "DoH Uyumlu", "Mod -9"],
  },
  global_balanced: {
    name: "Dengeli Mod (-5 + Dahili DNS)",
    shortLabel: "Dengeli (-5)",
    description:
      "Dengeli paket parçalama (-5) ve dahili DNS yönlendirmesi. -9 bazı sitelerde yavaşlık yaparsa deneyin.",
    tags: ["Dengeli", "Dahili DNS", "Mod -5"],
  },
  global_sni_frag: {
    name: "SNI Parçalama (-e 2 --native-frag + DNS)",
    shortLabel: "SNI Parçala",
    description:
      "Katı TLS/SNI incelemesi yapan İSS'ler için HTTPS ClientHello paketini 2. baytta yerel olarak böler.",
    tags: ["SNI Bölme", "Native Frag", "Dahili DNS"],
  },
  global_wrong_checksum: {
    name: "Sahte Paket / Yanlış Checksum (-9 --wrong-checksum)",
    shortLabel: "Checksum (-9)",
    description:
      "Standart parçalamayı aşan katı durumlu DPI cihazları için geçersiz TCP sağlama toplamlı sahte paketler gönderir.",
    tags: ["Agresif", "Wrong Checksum", "Dahili DNS"],
  },
  global_ttl5: {
    name: "TTL Sınırlandırma (-5 --set-ttl 5 + DNS)",
    shortLabel: "TTL 5 (-5)",
    description:
      "Sınırlı atlama sayılı sahte paket (TTL 5) ile -5 parçalamayı ve dahili DNS yönlendirmesini birleştirir.",
    tags: ["TTL 5", "Dahili DNS", "Mod -5"],
  },
  global_minimal: {
    name: "Güvenli Minimal (-1, Sistem DNS)",
    shortLabel: "Minimal (-1)",
    description:
      "Oyun ve banka sitelerine en az etki eden en hafif uyumluluk modu (-1).",
    tags: ["Minimal", "Sistem DNS", "Mod -1"],
  },
};

type ProfileText = { name: string; shortLabel: string; description: string; tags: string[] };

// Experimental zapret profiles exist in both editions; the backend sends the
// edition's language, so both languages are listed here.
const ZAPRET_PROFILE_TEXT: Record<string, Record<ResolvedLang, ProfileText>> = {
  zapret_autottl: {
    tr: {
      name: "zapret — Sahte Paket + Otomatik TTL (Deneysel)",
      shortLabel: "zapret TTL",
      description:
        "Sahte paketlerin yalnızca DPI cihazına ulaşması için TTL'yi otomatik ayarlar. İlk olarak bunu deneyin. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
      tags: ["Deneysel", "Dahili DNS", "Discord Ses"],
    },
    en: {
      name: "zapret — Fake + Auto TTL (Experimental)",
      shortLabel: "zapret TTL",
      description:
        "Sets the TTL automatically so fake packets only reach the DPI device. Try this one first. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
      tags: ["Experimental", "Built-in DNS", "Discord Voice"],
    },
  },
  zapret_ttl5: {
    tr: {
      name: "zapret — Sahte Paket + TTL 5 (Deneysel)",
      shortLabel: "zapret TTL5",
      description:
        "Sahte paketleri sabit TTL 5 ile gönderir. Otomatik TTL çalışmazsa deneyin. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
      tags: ["Deneysel", "Dahili DNS", "Discord Ses"],
    },
    en: {
      name: "zapret — Fake + TTL 5 (Experimental)",
      shortLabel: "zapret TTL5",
      description:
        "Sends fake packets with a fixed TTL of 5. Try it if Auto TTL does not work. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
      tags: ["Experimental", "Built-in DNS", "Discord Voice"],
    },
  },
  zapret2_autottl: {
    tr: {
      name: "zapret2 — Sahte Paket + Otomatik TTL (Deneysel)",
      shortLabel: "zapret2 TTL",
      description:
        "zapret'in yeni sürümüyle, TTL'si otomatik ayarlanan sahte paketler. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
      tags: ["Deneysel", "Dahili DNS", "Discord Ses"],
    },
    en: {
      name: "zapret2 — Fake + Auto TTL (Experimental)",
      shortLabel: "zapret2 TTL",
      description:
        "The newer zapret engine with automatically tuned TTL on fake packets. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
      tags: ["Experimental", "Built-in DNS", "Discord Voice"],
    },
  },
  zapret2_ttl5: {
    tr: {
      name: "zapret2 — Sahte Paket + TTL 5 (Deneysel)",
      shortLabel: "zapret2 TTL5",
      description:
        "zapret'in yeni sürümüyle, sabit TTL 5 ile sahte paketler. Discord sesli sohbet desteği içerir; DNS, GoodbyeDPI ile yönlendirilir.",
      tags: ["Deneysel", "Dahili DNS", "Discord Ses"],
    },
    en: {
      name: "zapret2 — Fake + TTL 5 (Experimental)",
      shortLabel: "zapret2 TTL5",
      description:
        "The newer zapret engine with fake packets at a fixed TTL of 5. Includes Discord voice chat support; DNS is redirected through GoodbyeDPI.",
      tags: ["Experimental", "Built-in DNS", "Discord Voice"],
    },
  },
};

export function localizeProfile(profile: Profile, lang: ResolvedLang): Profile {
  if (profile.isCustom) {
    const tagMapEn: Record<string, string> = {
      "Özel Profil": "Custom Profile",
      "Dahili DNS": "Built-in DNS",
      "Manuel DNS": "Manual DNS",
    };
    const tagMapTr: Record<string, string> = {
      "Custom Profile": "Özel Profil",
      "Built-in DNS": "Dahili DNS",
      "Manual DNS": "Manuel DNS",
    };
    const map = lang === "en" ? tagMapEn : tagMapTr;
    return {
      ...profile,
      tags: profile.tags.map((t) => map[t] ?? t),
    };
  }
  const zapretText = ZAPRET_PROFILE_TEXT[profile.id];
  if (zapretText) {
    return { ...profile, ...zapretText[lang] };
  }
  if (lang === "en" && TURKEY_PROFILE_EN[profile.id]) {
    return { ...profile, ...TURKEY_PROFILE_EN[profile.id] };
  }
  if (lang === "tr" && GLOBAL_PROFILE_TR[profile.id]) {
    return { ...profile, ...GLOBAL_PROFILE_TR[profile.id] };
  }
  return profile;
}

const DNS_PRESET_EN: Record<string, { name: string; note: string }> = {
  yandex: {
    name: "Yandex DNS (Default)",
    note: "Uses alternate port 1253 to bypass ISP port-53 DNS interception.",
  },
  cloudflare: {
    name: "Cloudflare DNS",
    note: "Low-latency global public DNS (1.1.1.1).",
  },
  google: {
    name: "Google DNS",
    note: "Standard Google Public DNS (8.8.8.8).",
  },
  adguard: {
    name: "AdGuard DNS",
    note: "DNS resolver with built-in ad and tracker blocking.",
  },
  custom: {
    name: "Custom DNS",
    note: "Enter your own custom IPv4/IPv6 DNS server address and port.",
  },
};

const DNS_PRESET_TR: Record<string, { name: string; note: string }> = {
  yandex: {
    name: "Yandex DNS (Varsayılan)",
    note: "Port 1253 ile İSS DNS engellerini aşmak için varsayılan önerilen sunucu.",
  },
  cloudflare: {
    name: "Cloudflare DNS",
    note: "Düşük gecikmeli küresel DNS (1.1.1.1).",
  },
  google: {
    name: "Google DNS",
    note: "Standart Google DNS (8.8.8.8).",
  },
  adguard: {
    name: "AdGuard DNS",
    note: "Reklam ve izleyici engellemeli DNS.",
  },
  custom: {
    name: "Özel DNS",
    note: "Kendi IPv4/IPv6 sunucu ve port bilginizi girebilirsiniz.",
  },
};

export function localizeDnsPreset(
  preset: DnsPreset,
  lang: ResolvedLang
): DnsPreset {
  const dict = lang === "en" ? DNS_PRESET_EN : DNS_PRESET_TR;
  const hit = dict[preset.id];
  return hit ? { ...preset, ...hit } : preset;
}

export function localizeServiceState(
  stateText: string | undefined,
  lang: ResolvedLang
): string {
  if (!stateText) return lang === "en" ? "Unknown" : "Bilinmiyor";
  if (lang === "tr") return stateText;
  const lower = stateText.toLowerCase();
  if (lower.includes("kurulu değil") || lower.includes("not installed")) {
    return "Not Installed";
  }
  if (lower.includes("çalışıyor") || lower.includes("running")) {
    return "Running";
  }
  if (lower.includes("durduruldu") || lower.includes("stopped")) {
    return "Stopped";
  }
  if (lower.includes("başlatılıyor") || lower.includes("starting")) {
    return "Starting";
  }
  if (lower.includes("durduruluyor") || lower.includes("stopping")) {
    return "Stopping";
  }
  return stateText;
}

export function localizeDohStatus(
  doh: DohStatus | null,
  lang: ResolvedLang
): DohStatus | null {
  if (!doh || lang === "tr") return doh;
  const tagMap: Record<string, string> = {
    "En Hızlı": "Fastest",
    "Kararlı": "Stable",
    "Güvenilir": "Reliable",
    "Reklam Engelli": "Ad-Blocking",
    "Güvenlik": "Security",
  };
  const note = doh.supported
    ? `Windows 11 native Encrypted DNS (DoH) supported (Build ${doh.osBuild}).`
    : `Windows 11 (Build 22000+) is required for native DoH (current build: ${doh.osBuild}).`;
  return {
    ...doh,
    note,
    providers: doh.providers.map((p) => ({
      ...p,
      tag: tagMap[p.tag] ?? p.tag,
    })),
  };
}

export function localizeDefenderStatus(
  def: DefenderExclusionStatus | null,
  lang: ResolvedLang
): DefenderExclusionStatus | null {
  if (!def || lang === "tr") return def;
  let detail = def.detail;
  if (!def.available) {
    detail =
      "Windows Defender PowerShell management is unavailable (a third-party antivirus may be active).";
  } else if (def.isExcluded) {
    detail =
      "peepDPI engine folder is registered in the Windows Defender exclusion list.";
  } else {
    detail =
      "peepDPI engine folder is not in the Windows Defender exclusion list.";
  }
  return { ...def, detail };
}

export function localizeDiagnostics(
  diag: DiagnosticsReport | null,
  lang: ResolvedLang
): DiagnosticsReport | null {
  if (!diag || lang === "tr") return diag;
  return {
    ...diag,
    checks: diag.checks.map((c) => {
      switch (c.id) {
        case "admin":
          return c.status === "ok"
            ? {
                ...c,
                title: "Administrator Privileges",
                summary: "Active (Admin)",
                detail:
                  "peepDPI has the permissions it needs to connect, use the Windows service and change DNS settings.",
              }
            : {
                ...c,
                title: "Administrator Privileges",
                summary: "Not running as administrator",
                detail:
                  "Run peepDPI as administrator so it can connect.",
              };
        case "binaries":
          return c.status === "ok"
            ? {
                ...c,
                title: "Core Files",
                summary: "All required files are in place",
                detail: c.detail.replace(/^Konum:/, "Location:"),
              }
            : {
                ...c,
                title: "Core Files",
                summary: "Some required files are missing",
                detail:
                  "Some required GoodbyeDPI or WinDivert files are missing or quarantined by antivirus. Add the application folder to antivirus exclusions.",
              };
        case "kaspersky":
        case "antivirus":
          return c.status === "ok"
            ? {
                ...c,
                title: "Antivirus & Kaspersky Compatibility",
                summary: "No Kaspersky conflicts detected",
                detail: c.detail
                  .replace(
                    "Kayıtlı üçüncü parti antivirüs tespit edilmedi",
                    "No registered third-party antivirus detected"
                  )
                  .replace(
                    "Tespit edilen güvenlik yazılımları:",
                    "Detected security software:"
                  )
                  .replace(
                    "Windows Defender false-positive uyarısı verirse uygulama klasörünü dışlamalara ekleyebilirsiniz.",
                    "If Windows Defender raises a false positive, add the engine folder to exclusions."
                  ),
              }
            : {
                ...c,
                title: "Antivirus & Kaspersky Compatibility",
                summary:
                  c.status === "error"
                    ? "Kaspersky Detected — may block GoodbyeDPI"
                    : "Third-Party Antivirus Detected",
                detail:
                  c.status === "error"
                    ? "Kaspersky can block WinDivert packet manipulation even when disabled or excluded. Consider uninstalling Kaspersky and using Windows Defender."
                    : "Ensure the peepDPI engine directory is excluded if connections fail.",
              };
        case "service":
        case "windivert": {
          const summary =
            c.status === "ok"
              ? c.summary.includes("servisi aktif")
                ? "GoodbyeDPI Windows Service is active"
                : c.summary.includes("peepDPI bağlı")
                ? "peepDPI is connected, no conflicts"
                : "No conflicting WinDivert drivers"
              : c.summary.includes("Birden fazla")
              ? c.summary.replace(
                  /Birden fazla DPI süreci aktif/,
                  "Multiple DPI processes active"
                )
              : "WinDivert driver is loaded in memory";
          const detail = c.detail
            .replace(/Çalışan süreçler:/g, "Running processes:")
            .replace(
              "Aynı anda birden fazla WinDivert uygulaması çalışması Discord ve tarayıcı bağlantılarını bozabilir.",
              "Running multiple WinDivert apps simultaneously can disrupt browser and app connections."
            )
            .replace(/Servis yolu:/g, "Service path:")
            .replace(/WinDivert sürücüsü:/g, "WinDivert driver:")
            .replace(/\bAktif\b/g, "Active")
            .replace(/\bBeklemede\b/g, "Standby")
            .replace(/\bBilinmiyor\b/g, "Unknown")
            .replace(
              "peepDPI bağlıyken bu normaldir. Bağlantı kapalıyken de yüklü kalıyorsa \"Takılı Sürücüyü Temizle\" düğmesini kullanın.",
              "This is normal while peepDPI is connected. If it stays loaded after disconnecting, use \"Clean Up Driver\"."
            )
            .replace(
              "Sistem temiz; anlık mod veya Windows servisi sorunsuz başlatılabilir.",
              "System is clean; Instant Mode or Windows Service can start cleanly."
            );
          return {
            ...c,
            title:
              c.id === "service"
                ? "Windows Service Status"
                : "WinDivert & Service Status",
            summary,
            detail,
          };
        }
        default:
          return c;
      }
    }),
  };
}

export function localizeRecoveryReport(
  report: EmergencyRecoveryReport | null,
  lang: ResolvedLang
): EmergencyRecoveryReport | null {
  if (!report || lang === "tr") return report;
  const titles: Record<string, string> = {
    instant: "Instant DPI Process",
    services: "Services & WinDivert Drivers",
    service: "Remove GoodbyeDPI Service",
    windivert: "Unload WinDivert Drivers",
    doh: "Encrypted DNS (DoH) Overrides",
    adapters: "Adapter DNS Settings (DHCP)",
    adapter_dns: "Reset Active Adapter DNS to DHCP",
    flush: "Windows DNS Cache",
    flush_dns: "Flush Windows DNS Cache",
  };
  return {
    ...report,
    steps: report.steps.map((s) => ({
      ...s,
      title: titles[s.id] ?? s.title,
      detail: s.ok
        ? s.id === "flush" || s.id === "flush_dns"
          ? "Windows DNS resolver cache flushed."
          : localizeLogMessage(s.detail, lang)
        : localizeLogMessage(s.detail, lang),
    })),
  };
}

export function localizeDetailText(
  detail: string | null | undefined,
  lang: ResolvedLang
): string {
  if (!detail) return "";
  if (lang === "tr") return detail;
  return detail
    .replace(/hedefe erişildi/g, "sites reached")
    .replace(/\(kısmi\)/g, "(partial)")
    .replace(/· ort\./g, "· avg")
    .replace(/hedefe ulaşılamadı \(DPI engeli veya zaman aşımı\)/g, "sites reached (DPI block or timeout)")
    .replace(/Zaman aşımı \(DPI engeli veya yanıt yok\)/g, "Timeout (DPI block or no response)")
    .replace(/Bağlantı reddedildi \/ TLS el sıkışması engellendi/g, "Connection refused / TLS handshake blocked")
    .replace(/HTTP istemcisi oluşturulamadı:/g, "Could not create the HTTP client:")
    .replace(/Sonuç alınamadı/g, "No result")
    .replace(/Erişim başarılı/g, "Reachable")
    .replace(/hedef başarılı/g, "targets reachable")
    .replace(/hedefe ulaşıldı \(manuel DNS gerekli\)/g, "targets reached (manual DNS required)")
    .replace(/hedefe ulaşıldı/g, "targets reached")
    .replace(/Ort\./g, "Avg")
    .replace(/Zaman aşımı/g, "Timeout")
    .replace(/Bağlantı reddedildi/g, "Connection refused")
    .replace(/Bağlantı hatası/g, "Connection error")
    .replace(/İptal edildi/g, "Cancelled")
    .replace(/Sırada bekliyor/g, "Queued")
    .replace(/Kullanıcı tarafından iptal edildi/g, "Cancelled by user")
    .replace(/Profil başlatılıyor ve (\d+) hedef paralel test ediliyor\.\.\./g, "Starting profile and testing $1 target(s) in parallel...")
    .replace(/Motor hemen kapandı \(kod: ([^)]+)\)/g, "Engine exited immediately (code: $1)")
    .replace(/^Başlatılamadı:/g, "Failed to start:");
}

const LOG_SOURCE_EN: Record<string, string> = {
  Sistem: "System",
  Motor: "Engine",
  Yetki: "Privilege",
  Servis: "Service",
  Watchdog: "Watchdog",
  GoodbyeDPI: "GoodbyeDPI",
  Kısayol: "Hotkey",
  Ayarlar: "Settings",
  Bildirim: "Notification",
  Profil: "Profile",
  Başlangıç: "Autostart",
  "Bağlantı Testi": "Probe",
  "Otomatik Test": "Auto Test",
  "Adaptör DNS": "Adapter DNS",
  DNS: "DNS",
  "Şifreli DNS (DoH)": "Encrypted DNS (DoH)",
  Defender: "Defender",
  "Acil Kurtarma": "Recovery",
  "DNS Testi": "DNS Bench",
  "İSS Algılama": "ISP Advisor",
  Güncelleme: "Updater",
  "Hata Bildir": "Bug Report",
  "Ağ İzleyici": "Net Monitor",
  Tepsi: "Tray",
  "Anlık Mod": "Instant Mode",
  "Domain Listesi": "Blacklist",
  "Ağ Kuralı": "Network Rule",
  Pencere: "Window",
  "Uygulama İzleyici": "App Watcher",
  "Discord Onarım": "Discord Repair",
  "Discord Ses (RTC)": "Discord Voice (RTC)",
  "Tarayıcı QUIC": "Browser QUIC",
  "Tepsi Testi": "Tray Test",
};

// [pattern, English] for each entry of logTemplates.json, which the backend also uses for
// bug reports. Every {} stands for one variable part.
const LOG_TEMPLATES = (logTemplates as [string, string][]).map(
  ([turkish, english]): [RegExp, string] => [
    new RegExp(
      `^${turkish
        .split("{}")
        .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("(.+?)")}$`,
      "s"
    ),
    english,
  ]
);

function translateListedLog(message: string, lang: ResolvedLang): string | null {
  for (const [pattern, english] of LOG_TEMPLATES) {
    const m = message.match(pattern);
    if (!m) continue;
    let i = 1;
    return english.replace(/\{\}/g, () => localizeBackendError(m[i++], lang));
  }
  return null;
}

const EXACT_LOG_EN: Record<string, string> = {
  "Bağlantı durduruldu.": "Connection stopped.",
  "Önceki oturumdan kalan bağlantı motorları kapatıldı.":
    "Connection engines left over from an earlier session were stopped.",
  "DNS yönlendirmesi (goodbyedpi.exe) beklenmedik şekilde kapandı. Siteler açılmazsa bağlantıyı yeniden başlatın.":
    "DNS redirection (goodbyedpi.exe) exited unexpectedly. Restart the connection if sites do not open.",
  "Anlık modu başlatmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to start Instant Mode.",
  "Çalışan GoodbyeDPI Windows servisi tespit edildi; çakışmayı önlemek için geçici olarak durduruluyor...":
    "Running GoodbyeDPI Windows Service detected; stopping temporarily to prevent conflicts...",
  "Global kısayol kapatıldı.": "Global hotkey disabled.",
  "Uygulama ayarları kaydedildi.": "Application settings saved.",
  "Test masaüstü bildirimi Windows bildirim merkezine gönderildi.":
    "Test desktop notification sent to Windows Notification Center.",
  "Test bildirimi gönderildi.": "Test notification sent.",
  "Tüm uygulama ayarları fabrika varsayılanlarına sıfırlandı.":
    "All application settings reset to factory defaults.",
  "Özel profil silindi.": "Custom profile deleted.",
  "Windows servisi kurmak için Yönetici yetkisi gereklidir.":
    "Administrator privileges are required to install the Windows Service.",
  "GoodbyeDPI Windows servisi başlatıldı (otomatik başlangıç aktif).":
    "GoodbyeDPI Windows Service started (automatic startup enabled).",
  "GoodbyeDPI servisi başlatıldı.": "GoodbyeDPI service started.",
  "GoodbyeDPI servisi yeniden başlatıldı.": "GoodbyeDPI service started again.",
  "GoodbyeDPI servisi durduruldu.": "GoodbyeDPI service stopped.",
  "Windows DNS önbelleği temizlendi (ipconfig /flushdns).":
    "Windows DNS cache flushed (ipconfig /flushdns).",
  "Çakışan arka plan GoodbyeDPI Windows servisi durduruldu.":
    "Stopped the conflicting GoodbyeDPI Windows service.",
  "Birden fazla çalışan/takılı kalmış DPI motoru süreçleri temizlendi.":
    "Ended extra or stuck DPI engine processes.",
  "Windows servisi durduruldu; peepDPI şimdi bu profille Anlık Mod'da çalışıyor.":
    "The Windows service was stopped; peepDPI now runs this profile in Instant Mode.",
  "GoodbyeDPI servisi zaten durdurulmuş.":
    "GoodbyeDPI service is already stopped.",
  "Windows başlangıcında tepside otomatik başlatma (UAC'siz) etkinleştirildi.":
    "Automatic tray startup at Windows logon (UAC-free) enabled.",
  "Windows başlangıcında otomatik başlatma kapatıldı.":
    "Automatic startup at Windows logon disabled.",
  "Test doğruluğu için aktif GoodbyeDPI servisi geçici olarak durduruluyor...":
    "Stopping active GoodbyeDPI service temporarily for benchmark accuracy...",
  "Otomatik profil testi tamamlandı.": "Auto profile benchmark completed.",
  "Test iptal ediliyor, mevcut adımın bitmesi bekleniyor...":
    "Cancelling benchmark, waiting for current step to finish...",
  "Windows DNS önbelleği temizlendi.": "Windows DNS cache flushed.",
  "Şifreli DNS (DoH) otomatik yükseltmesi kapatıldı.":
    "Encrypted DNS (DoH) auto-upgrade disabled.",
  "Tek tıkla Acil Ağ Kurtarma başlatıldı...":
    "One-click Emergency Network Recovery started...",
  "Acil Ağ Kurtarma tamamlandı: tüm servisler, WinDivert, adaptör DNS ve önbellek sıfırlandı.":
    "Emergency Network Recovery completed: services, WinDivert, adapter DNS, and DNS cache reset.",
  "Acil Ağ Kurtarma kısmen tamamlandı; ayrıntılar için kurtarma adımlarını inceleyin.":
    "Emergency Network Recovery partially completed; inspect recovery steps for details.",
  "Hiçbir DNS sunucusu UDP üzerinden yanıt vermedi.":
    "No DNS server responded over UDP.",
  "Kullanıcı isteğiyle İSS ve profil önerisi sorgulanıyor...":
    "Querying ISP detection and profile recommendation on user request...",
  "Hata raporu ön izleme için GitHub üzerinde açıldı (arka planda telemetri gönderilmedi).":
    "Bug report opened on GitHub for preview (zero background telemetry sent).",
  "Global kısayol ile Windows servisi durduruldu.":
    "Windows Service stopped via global hotkey.",
  "Global kısayol ile Windows servisi başlatıldı.":
    "Windows Service started via global hotkey.",
  "Global kısayol ile Anlık Mod durduruldu.":
    "Instant Mode stopped via global hotkey.",
  "Uygulama sistem tepsisine küçültüldü. Tamamen kapatmak için sağ tık > Durdur ve Çıkış.":
    "Application minimized to system tray. Right-click tray icon > Stop & Quit to exit completely.",
  "Çalışan DPI motoru süreci durduruldu.":
    "Running DPI engine process stopped.",
  "Çalışan anlık süreç yoktu.": "No active instant process was running.",
  "Servis ve WinDivert kayıtları temiz.":
    "Service and WinDivert entries are clean.",
  "Sıfırlanacak aktif ağ adaptörü bulunamadı.":
    "No active network adapters found to reset.",
  "Kısayol yalnızca bir ana tuş içerebilir.":
    "Shortcut can only contain one main key.",
};

export function localizeLogSource(source: string, lang: ResolvedLang): string {
  if (lang === "tr") return source;
  return LOG_SOURCE_EN[source] ?? source;
}

export function localizeLogMessage(
  message: string,
  lang: ResolvedLang
): string {
  if (lang === "tr") return message;
  const exact = EXACT_LOG_EN[message];
  if (exact) return exact;
  const listed = translateListedLog(message, lang);
  if (listed) return listed;

  let m: RegExpMatchArray | null;

  if (
    (m = message.match(
      /^peepDPI v(\S+) başlatıldı \(Mimari: ([^,]+), Yetki: (Yönetici|Standart Kullanıcı)\)\.$/
    ))
  ) {
    const perm = m[3] === "Yönetici" ? "Administrator" : "Standard User";
    return `peepDPI v${m[1]} started (Arch: ${m[2]}, Privileges: ${perm}).`;
  }
  if (
    (m = message.match(
      /^peepDPI v(\S+) güncellemesi tamamlandı ve uygulama otomatik olarak yeniden başlatıldı\.$/
    ))
  ) {
    return `peepDPI v${m[1]} update completed and application restarted automatically.`;
  }
  if (
    (m = message.match(
      /^(goodbyedpi\.exe|winws2?\.exe) süreci sonlandı \(çıkış kodu: (.+)\)\.$/
    ))
  ) {
    const code = m[2] === "bilinmiyor" ? "unknown" : m[2];
    return `${m[1]} process exited (exit code: ${code}).`;
  }
  if (
    (m = message.match(
      /^(goodbyedpi\.exe|winws2?\.exe) hemen kapandı \(kod: ([^)]+)\)\./
    ))
  ) {
    const code = m[2] === "bilinmiyor" ? "unknown" : m[2];
    return `${m[1]} exited immediately (code: ${code}). Possible WinDivert conflict, invalid arguments, or antivirus interference.`;
  }
  if (
    (m = message.match(
      /^(goodbyedpi\.exe|winws2?\.exe) veya WinDivert dosyaları bulunamadı\. Antivirüs karantinasını kontrol edin\.$/
    ))
  ) {
    return `${m[1]} or WinDivert files not found. Check your antivirus quarantine.`;
  }
  if ((m = message.match(/^(zapret2?) yalnızca 64-bit Windows'ta çalışır; bu sistem (\S+)\.$/))) {
    return `${m[1]} only runs on 64-bit Windows; this system is ${m[2]}.`;
  }
  if (
    (m = message.match(
      /^(zapret2?) profilleri şimdilik yalnızca Anlık Mod'da çalışır\. Windows servisi için bir GoodbyeDPI profili seçin\.$/
    ))
  ) {
    return `${m[1]} profiles run in Instant Mode only for now. Choose a GoodbyeDPI profile for the Windows service.`;
  }
  if ((m = message.match(/^DNS yönlendirmesi GoodbyeDPI ile etkin \((.+)\)\.$/))) {
    return `DNS redirection active through GoodbyeDPI (${m[1]}).`;
  }
  if (
    (m = message.match(
      /^DNS yönlendirmesi başlatılamadı \((.+)\)\. Siteler açılmazsa Şifreli DNS \(DoH\) kullanın\.$/
    ))
  ) {
    const reason = m[1].replace(/^kod: /, "code: ").replace("bilinmiyor", "unknown");
    return `DNS redirection could not start (${reason}). Use Encrypted DNS (DoH) if sites do not open.`;
  }
  if ((m = message.match(/^Başlatılıyor \[([^\]]+)\]: (.+)$/))) {
    return `Starting [${m[1]}]: ${m[2]}`;
  }
  if (
    (m = message.match(
      /^Bağlantı aktif — (.+) \(PID: ([^)]+)\)( \[Domain Listesi Aktif\])?$/
    ))
  ) {
    return `Connection active — ${m[1]} (PID: ${m[2]})${
      m[3] ? " [Domain List Active]" : ""
    }`;
  }
  if ((m = message.match(/^Global kısayol etkinleştirildi: (.+)$/))) {
    return `Global hotkey enabled: ${m[1]}`;
  }
  if ((m = message.match(/^Global kısayol aktif: (.+)$/))) {
    return `Global hotkey active: ${m[1]}`;
  }
  if (
    (m = message.match(
      /^Ayarlar yedekten geri yüklendi \((\d+) özel profil, (\d+) Blacklist kaydı\)\.$/
    ))
  ) {
    return `Settings restored from backup (${m[1]} custom profiles, ${m[2]} Blacklist entries).`;
  }
  if ((m = message.match(/^Özel profil kaydedildi: (.+)$/))) {
    return `Custom profile saved: ${m[1]}`;
  }
  if ((m = message.match(/^Aktif profil değiştirildi: (.+)$/))) {
    return `Active profile changed: ${m[1]}`;
  }
  if ((m = message.match(/^Hedef test ediliyor: (.+)$/))) {
    return `Testing target: ${m[1]}`;
  }
  if ((m = message.match(/^Windows servisi oluşturuldu: (.+)$/))) {
    return `Windows Service created: ${m[1]}`;
  }
  if ((m = message.match(/^(\S+) servisi durduruldu\.$/))) {
    return `${m[1]} service stopped.`;
  }
  if ((m = message.match(/^(\S+) servisi kaldırıldı\.$/))) {
    return `${m[1]} service removed.`;
  }
  if (
    (m = message.match(
      /^(\d+) profil, (\d+) hedef \((.+)\) üzerinden test ediliyor\.\.\.$/
    ))
  ) {
    return `Benchmarking ${m[1]} profiles across ${m[2]} targets (${m[3]})...`;
  }
  if (
    (m = message.match(
      /^'([^']+)' adaptörü için DNS \(([^)]+)\) ayarlandı ve önbellek temizlendi\.$/
    ))
  ) {
    return `DNS (${m[2]}) applied to adapter '${m[1]}' and cache flushed.`;
  }
  if (
    (m = message.match(
      /^'([^']+)' adaptörünün DNS ayarı Otomatik \(DHCP\) olarak sıfırlandı\.$/
    ))
  ) {
    return `Adapter '${m[1]}' DNS reset to Automatic (DHCP).`;
  }
  if (
    (m = message.match(
      /^'([^']+)' zaten Otomatik \(DHCP\) modunda\.$/
    ))
  ) {
    return `'${m[1]}' is already set to Automatic (DHCP).`;
  }
  if (
    (m = message.match(
      /^'([^']+)' DNS ayarı DHCP olarak sıfırlandı\.$/
    ))
  ) {
    return `'${m[1]}' DNS reset to DHCP.`;
  }
  if (
    (m = message.match(
      /^'([^']+)' adaptörü için (.+?) \(([^)]+)\) şifreli DNS \(DoH\) etkinleştirildi\.$/
    ))
  ) {
    return `Encrypted DNS (DoH) enabled for '${m[1]}': ${m[2]} (${m[3]}).`;
  }
  if (
    (m = message.match(
      /^Windows Defender dışlama listesine eklendi: (.+)$/
    ))
  ) {
    return `Added to Windows Defender exclusions: ${m[1]}`;
  }
  if (
    (m = message.match(
      /^Windows Defender dışlama listesinden kaldırıldı: (.+)$/
    ))
  ) {
    return `Removed from Windows Defender exclusions: ${m[1]}`;
  }
  if (
    (m = message.match(
      /^DNS sunucu gecikme kıyaslaması başlatıldı \(([^)]+)\)\.\.\.$/
    ))
  ) {
    return `DNS latency benchmark started (${m[1]})...`;
  }
  if ((m = message.match(/^En hızlı DNS: (.+) — (\d+) ms\.$/))) {
    return `Fastest DNS: ${m[1]} — ${m[2]} ms.`;
  }
  if (
    (m = message.match(/^Algılanan İSS: (.+) → Önerilen profil: (.+)$/))
  ) {
    return `Detected ISP: ${m[1]} → Recommended profile: ${m[2]}`;
  }
  if ((m = message.match(/^Yeni sürüm bulundu: (\S+) \(mevcut: (\S+)\)$/))) {
    return `New version available: ${m[1]} (current: ${m[2]})`;
  }
  if ((m = message.match(/^peepDPI güncel \((\S+)\)\.$/))) {
    return `peepDPI is up to date (${m[1]}).`;
  }
  if ((m = message.match(/^Güncelleme indiriliyor: (.+)$/))) {
    return `Downloading update: ${m[1]}`;
  }
  if (
    (m = message.match(
      /^SHA-256 doğrulaması başarılı \(([^)]+)\)\. Otomatik güncelleme başlatılıyor ve uygulama yeniden başlatılacak\.$/
    ))
  ) {
    return `SHA-256 verification passed (${m[1]}). Starting automatic update and restarting application.`;
  }
  if (
    (m = message.match(
      /^İndirme tamamlandı, otomatik güncelleme başlatılıyor: (.+)$/
    ))
  ) {
    return `Download complete, starting automatic update: ${m[1]}`;
  }
  if (
    (m = message.match(
      /^Motor (\d+) deneme sonunda kararlı kalamadı; otomatik yeniden başlatma durduruldu\.$/
    ))
  ) {
    return `Engine failed to stabilize after ${m[1]} attempts; automatic restart paused.`;
  }
  if (
    (m = message.match(
      /^Motor beklenmedik şekilde kapandı — yeniden başlatılıyor \((\d+\/\d+)\)\.\.\.$/
    ))
  ) {
    return `Engine exited unexpectedly — restarting (${m[1]})...`;
  }
  if (
    (m = message.match(
      /^Ağ değişikliği algılandı \((.+?) → (.+?)\) — DPI motoru otomatik yenileniyor\.\.\.$/
    ))
  ) {
    const from = m[1] === "çevrimdışı" ? "offline" : m[1];
    return `Network change detected (${from} → ${m[2]}) — refreshing DPI engine automatically...`;
  }
  if (
    (m = message.match(
      /^'([^']+)' başka bir uygulama tarafından kullanılıyor; farklı bir tuş seçin\.$/
    ))
  ) {
    return `'${m[1]}' is already in use by another app; choose a different shortcut.`;
  }
  if (
    (m = message.match(
      /^'([^']+)' kısayolu kaydedilemedi \(Windows hata kodu: (\d+)\)\.$/
    ))
  ) {
    return `Failed to register hotkey '${m[1]}' (Windows error code: ${m[2]}).`;
  }
  if (message.startsWith("Kısayol tuşu boş olamaz")) {
    return "Shortcut cannot be empty (e.g. Ctrl+Alt+P).";
  }
  if (message.startsWith("Global kısayol için en az bir yardımcı tuş")) {
    return "Global hotkey requires at least one modifier key (Ctrl, Alt, or Shift).";
  }
  if (message.startsWith("Kısayol bir ana tuş içermelidir")) {
    return "Shortcut must include a main key (e.g. Ctrl+Alt+P).";
  }
  if ((m = message.match(/^Desteklenmeyen tuş: '([^']+)'/))) {
    return `Unsupported key: '${m[1]}'. Use A-Z, 0-9, F1-F12, or Space.`;
  }
  if ((m = message.match(/^(.+?) -> (.+)$/))) {
    return `${m[1]} -> ${localizeDetailText(m[2], lang)}`;
  }
  if ((m = message.match(/^\[([^\]]+)\] (.+)$/))) {
    return `[${m[1]}] ${localizeDetailText(m[2], lang)}`;
  }

  // Handle multi-sentence combined recovery notes cleanly
  if (message.includes(" servisi ") || message.includes(" DHCP ")) {
    return message
      .replace(/(\S+) servisi durduruldu\./g, "$1 service stopped.")
      .replace(/(\S+) servisi kaldırıldı\./g, "$1 service removed.")
      .replace(/'([^']+)' zaten Otomatik \(DHCP\) modunda\./g, "'$1' is already Automatic (DHCP).")
      .replace(/'([^']+)' DNS ayarı DHCP olarak sıfırlandı\./g, "'$1' DNS reset to DHCP.");
  }

  return localizeDetailText(message, lang);
}

export function localizeLogEntry(entry: LogEntry, lang: ResolvedLang): LogEntry {
  if (lang === "tr") return entry;
  return {
    ...entry,
    source: localizeLogSource(entry.source, lang),
    message: localizeLogMessage(entry.message, lang),
  };
}

/**
 * Translates an error returned by the backend. Unlike localizeBackendMessage it never
 * guesses from keywords, so a failure can't turn into a success message.
 */
export function localizeBackendError(error: unknown, lang: ResolvedLang): string {
  const msg = String(error);
  if (lang === "tr") return msg;
  return translateErrorToEnglish(msg) ?? localizeLogMessage(msg, lang);
}

export function localizeBackendMessage(
  msg: string,
  lang: ResolvedLang
): string {
  if (lang === "tr") return msg;
  const translated = localizeLogMessage(msg, lang);
  if (translated !== msg) return translated;
  const lower = msg.toLowerCase();
  if (lower.includes("dns önbelleği temizlendi") || lower.includes("flushdns")) {
    return "Windows DNS cache flushed successfully.";
  }
  if (lower.includes("dhcp")) {
    return "Adapter DNS reset to Automatic (DHCP) cleanly.";
  }
  if (lower.includes("doh") && (lower.includes("kapatıldı") || lower.includes("kaldırıldı"))) {
    return "Windows 11 DoH encryption overrides disabled.";
  }
  if (lower.includes("doh")) {
    return "Windows 11 Encrypted DNS (DoH) applied successfully.";
  }
  if (lower.includes("dns") && (lower.includes("uygulandı") || lower.includes("ayarlandı"))) {
    return "Adapter DNS updated successfully.";
  }
  if (lower.includes("test bildirimi")) {
    return "Test notification sent to Windows Notification Center.";
  }
  return msg;
}

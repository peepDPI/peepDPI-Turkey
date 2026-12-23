# Security Policy: peepDPI Global

peepDPI works with your network connection and needs administrator permission, so we take security seriously. This page explains which versions get security fixes, how to report a problem privately, and how peepDPI protects you.

---

## Supported Versions

| Version | Security fixes |
| :--- | :--- |
| `1.1.x` (latest) | ✅ Supported |
| `1.0.x` | ❌ Please update to v1.1.0 or later |
| Older or unofficial builds | ❌ Not supported |

Always use the latest version from [GitHub Releases](https://github.com/peepDPI/peepDPI-Global/releases/latest).

---

## Reporting a Vulnerability

**Please don't report security problems in public issues.** Report them privately instead:

- **Private report on GitHub:** [Report a vulnerability](https://github.com/peepDPI/peepDPI-Global/security/advisories/new)
- **Email:** `info@peepdpi.com`

If you can, please include:
- the peepDPI Global version and your Windows version (`x64` / `x86`)
- step-by-step instructions to reproduce the problem
- what an attacker could do with it (for example: run commands, gain administrator rights, install a fake update)
- a suggested fix, if you have one

### What happens next
1. **Within 72 hours:** we confirm we've received your report.
2. **Review:** we reproduce the problem and decide how serious it is.
3. **Fix:** we publish a new version on [Releases](https://github.com/peepDPI/peepDPI-Global/releases) with `SHA256SUMS.txt`, then describe the issue publicly once the fix is out.

---

## How peepDPI Protects You

### Privacy
- **No tracking:** no analytics, usage data, device IDs or crash reports are collected or sent anywhere.
- **Your data stays on your PC:** settings, profiles and lists are stored only in `%APPDATA%\peepDPI`.

### When peepDPI connects to the internet
peepDPI only goes online for these reasons:
- **Update checks:** only to `api.github.com/repos/peepDPI/peepDPI-Global/releases`. You can turn automatic checks off in **Settings → Updates & About**.
- **Detect My ISP:** only when you click it. It looks up your provider at `ipwho.is` (or `ipapi.co` as a fallback). Your IP address is never saved.
- **DNS speed test:** only when you click it. It sends standard DNS queries for `example.com` to well-known public DNS services.
- **Connection and profile tests:** only to the test sites you choose.

### Updates
- Updates are downloaded only from `github.com/peepDPI/peepDPI-Global/releases/download/…`.
- Before installing, the downloaded file is compared with the official `SHA256SUMS.txt` published with the release. **Since v1.1.0**, if that file is missing, can't be read, or doesn't match, the update is cancelled and nothing is run.
- The app window can only load peepDPI's own built-in files and can't connect to outside websites (Content Security Policy).

### Safe handling of your input
- Custom profile settings, Blacklist domains and DNS addresses are checked against strict allow-lists before use.
- GoodbyeDPI is started directly, without a command shell. Windows settings changes (DNS, encrypted DNS, Defender exclusions) only ever receive values that have passed these checks.

### Changes to your system only when you ask
- The **Windows Defender Exclusion Helper** only adds peepDPI's own verified folder, and always asks first.
- **Encrypted DNS** and **Emergency Network Recovery** only run when you start them.

### Private bug reports
- **Report Bug** opens a pre-filled form in your browser; nothing is sent until you submit it.
- Logs and diagnostics are off by default, and your Windows username is hidden (`C:\Users\<USER>\…`).

---

## Antivirus Warnings & Verifying Downloads

peepDPI uses **WinDivert** (`WinDivert.dll`, `WinDivert64.sys`), a digitally signed open-source network driver. Because it works with network traffic, some antivirus programs flag it by mistake.

To check that your download is the official, unmodified file, run this in PowerShell and compare the result with `SHA256SUMS.txt` on the [release page](https://github.com/peepDPI/peepDPI-Global/releases/latest):

```powershell
Get-FileHash .\peepDPI-Global_1.3.1_x64-setup.exe -Algorithm SHA256
```

Only download peepDPI Global from [GitHub Releases](https://github.com/peepDPI/peepDPI-Global/releases) or [peepdpi.com/en](https://peepdpi.com/en). Bundled open-source components and their licenses are listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

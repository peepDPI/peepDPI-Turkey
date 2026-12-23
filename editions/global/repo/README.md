<div align="center">

<img src="src/assets/peeplogo.png" alt="peepDPI Global Logo" width="84" />

# peepDPI Global

**Open blocked websites and apps on Windows with one click: no VPN, no speed loss.**

[![Latest Release](https://img.shields.io/github/v/release/peepDPI/peepDPI-Global?style=flat-square&color=111111&labelColor=000000&label=Download)](https://github.com/peepDPI/peepDPI-Global/releases/latest)
[![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011%20(64--bit)-111111?style=flat-square&labelColor=000000)](https://github.com/peepDPI/peepDPI-Global/releases/latest)
[![Telemetry](https://img.shields.io/badge/Telemetry-None-111111?style=flat-square&labelColor=000000)](SECURITY.md)

**Website:** [peepdpi.com/en](https://peepdpi.com/en) · **In Turkey?** Use the [Turkey Edition](https://github.com/peepDPI/peepDPI-Turkey), which has profiles made for Turkish internet providers.

</div>

---

## What is peepDPI Global?

Some internet providers block or slow down websites and apps such as Discord, Roblox or certain news sites. They do this by inspecting your traffic (a technique called *DPI*). peepDPI changes how your connection looks to that filter, right on your own computer, so the blocked sites open again.

- **It is not a VPN.** Your traffic is not sent through anyone else's server, so your speed and game ping stay the same.
- **One click.** Press **Connect**. If something still doesn't open, the app can test its profiles and pick the one that works best on your connection.
- **No tracking.** peepDPI doesn't collect any usage data.

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="peepDPI Global, dark mode" width="49%" />
  <img src="docs/screenshots/dashboard-light.png" alt="peepDPI Global, light mode" width="49%" />
</p>

---

## Download & Install

1. Go to the **[latest release](https://github.com/peepDPI/peepDPI-Global/releases/latest)** and download **`peepDPI-Global_1.3.1_x64-setup.exe`**.
2. Run it and follow the setup wizard.
3. Open **peepDPI Global** and click **Yes** when Windows asks for administrator permission. peepDPI needs this to work with your network connection.
4. The 3-step welcome wizard checks your system and helps you pick a profile. Or just click **Connect**.

**Prefer not to install?** Download **`peepDPI-Global_1.3.1_x64_portable.zip`**, extract it to any folder and run `peepdpi.exe` as administrator.

> Only download peepDPI from this GitHub page or [peepdpi.com/en](https://peepdpi.com/en). Copies from other sites may be modified.

<details>
<summary><b>Optional: check that your download is genuine</b></summary>

Each release includes a `SHA256SUMS.txt` file. Open PowerShell in your Downloads folder and run:

```powershell
Get-FileHash .\peepDPI-Global_1.3.1_x64-setup.exe -Algorithm SHA256
```

The code it prints should match the line for that file in `SHA256SUMS.txt`.
</details>

---

## What You Can Do

**Connect easily**
- Connect or disconnect with one click, from the system tray, or from anywhere with **Ctrl+Alt+P** (you can change this shortcut).
- Use the small, always-on-top **Mini Window** if you don't want the full window open.
- Start automatically with Windows, quietly in the system tray.

**Find what works on your connection**
- **7 ready-made profiles** for providers around the world, plus your own custom profiles.
- **Experimental zapret profiles**: 4 profiles that run on the zapret and zapret2 engines next to GoodbyeDPI, with Discord voice chat support. Use them in Instant Mode or as a Windows service.
- **Auto Benchmark** tries each profile against the sites you choose and recommends the fastest one that works.
- **Detect My ISP** suggests a good starting profile. It only runs when you click it, and your IP address is never stored.

**Faster and more private DNS**
- **DNS speed test** measures popular DNS services (Cloudflare, Google, AdGuard, Quad9, Yandex) and applies the fastest one for you.
- **Encrypted DNS (DoH)** on Windows 11 with one click, so your provider can't see which sites you look up.

**Only apply it where you need it**
- **Blacklist mode** applies peepDPI only to the sites you choose, such as Discord or Roblox, so banking and local services are left alone. Ready-made lists are included, and you can import your own.

**It works in the background**
- **Windows service**: install the profile you chose as a service; it runs when your PC starts, without opening peepDPI, and restarts on its own if it closes.
- **Network rules** switch profiles, or turn peepDPI off, automatically depending on which Wi-Fi or network you're on.
- **App rules** start peepDPI when you open apps like Discord, and pause it while games with anti-cheat (such as VALORANT or FACEIT) are running.
- **Automatic recovery**: if the connection drops, peepDPI restarts itself, switches to a backup profile, and reconnects after sleep or a network change.

**Fix problems quickly**
- **Discord repair** fixes the common "Discord update failed" problem with one click.
- **Discord voice check** finds out why voice channels get stuck on "RTC Connecting".
- **Emergency network recovery** resets everything peepDPI changed in one step if your internet stops working.
- Back up all your settings to a file and restore them later.

**Updates you can trust**
- peepDPI tells you when a new version is out and can update itself. **From v1.1.0**, an update is installed only after the downloaded file has been checked against the official checksum. If the check fails, nothing is installed.

<details>
<summary><b>More screenshots</b></summary>

<p align="center">
  <img src="docs/screenshots/adapter-dns-dark.png" alt="DNS speed test and encrypted DNS" width="49%" />
  <img src="docs/screenshots/profiles-dark.png" alt="Profiles and Blacklist" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/autotest-dark.png" alt="Auto Benchmark" width="49%" />
  <img src="docs/screenshots/diagnostics-dark.png" alt="Diagnostics and emergency recovery" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/settings-dark.png" alt="Settings" width="49%" />
  <img src="docs/screenshots/changelog-dark.png" alt="Release notes and updates" width="49%" />
</p>
</details>

---

## Which Profile Should I Use?

Start with the default, **Global Standard**. If a site still doesn't open or feels slow, run **Auto Benchmark** and let the app choose. If you want to pick one yourself:

| Profile | Try it when… |
| :--- | :--- |
| **Global Standard** *(default)* | First choice for most providers |
| **Global Standard (System DNS)** | You already use encrypted DNS or your router's DNS |
| **Balanced Mode** | Global Standard makes some sites slow |
| **SNI Fragmentation** | Secure (HTTPS) sites are still blocked |
| **Fake Packet / Wrong Checksum** | The simpler profiles don't get through |
| **TTL Hop Limit** | None of the above work on your provider |
| **Safe Minimal** | You want the lightest setting, best for games and banking |
| **zapret — Fake + Auto TTL** *(experimental)* | Discord or Discord voice chat does not work with the other profiles |

---

## Common Questions

**My antivirus warns about peepDPI.**
peepDPI uses WinDivert, a well-known open-source network driver. Because it works with network traffic, some antivirus programs flag it by mistake. The **Diagnostics** screen can help you add peepDPI to the Windows Defender exclusions.

**Nothing changes when I connect while Kaspersky is installed.**
Kaspersky can block the network driver peepDPI uses, even when it's turned off. **Diagnostics** detects this and warns you.

**Some sites got slower.**
Switch to **Balanced Mode** or **Safe Minimal**, or run **Auto Benchmark**.

**My internet stopped working.**
Open **Diagnostics** and use **Emergency Network Recovery**. It undoes everything peepDPI changed.

**The update says it can't be verified.**
The update was cancelled for your safety and nothing was installed. Download the latest version manually from the [Releases page](https://github.com/peepDPI/peepDPI-Global/releases/latest).

For step-by-step guides, see the **[peepDPI Global Help (Wiki)](https://github.com/peepDPI/peepDPI-Global/wiki)**.

---

## Reporting a Problem

Please use **Report Bug** inside the app. It fills in the technical details for you and only attaches logs if you allow it (your Windows username is hidden automatically). Issues opened directly on GitHub are closed automatically.

Found a security problem? Please report it privately. See [SECURITY.md](SECURITY.md).

---

## License

**Copyright © 2026 Emir Can (`peepDPI` / `1emircanturan`). All Rights Reserved.**

peepDPI Global is free for **personal, non-commercial use** of the official downloads. The source code is published so anyone can check what the app does. Copying, redistributing, modifying or commercial use requires written permission. See [LICENSE](LICENSE) for the full terms.

peepDPI is built on the open-source projects [GoodbyeDPI](https://github.com/ValdikSS/GoodbyeDPI) (Apache-2.0) and [WinDivert](https://github.com/basil00/Divert) (LGPL-3.0). See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

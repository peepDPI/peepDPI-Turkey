# Üçüncü Parti Lisanslar / Third-Party Licenses

`peepDPI`'ın kendi kaynak kodu, arayüzü, logosu ve varlıkları [LICENSE](./LICENSE) altında **Tüm Hakları Saklıdır (Source-Available / All Rights Reserved)** olarak korunmaktadır.

Bununla birlikte `peepDPI`, ağ katmanında çalışabilmek için aşağıdaki açık kaynaklı üçüncü parti bileşenleri değiştirilmemiş şekilde paketler. Bu bileşenler **kendi orijinal lisanslarına** tabidir ve tam lisans metinleri `src-tauri/resources/licenses/` dizininde yer alır:

| Bileşen | Yazar / Proje | Lisans | Lisans Dosyası |
|---|---|---|---|
| **GoodbyeDPI** | ValdikSS (`ValdikSS/GoodbyeDPI`) | Apache License 2.0 | [LICENSE-goodbyedpi.txt](./src-tauri/resources/licenses/LICENSE-goodbyedpi.txt) |
| **GoodbyeDPI-Turkey** | cagritaskn (`cagritaskn/GoodbyeDPI-Turkey`) | Apache License 2.0 | [LICENSE-goodbyedpi.txt](./src-tauri/resources/licenses/LICENSE-goodbyedpi.txt) |
| **WinDivert** | basil00 (`basil00/Divert`) | GNU LGPL v3 / GPL v2 (Dual) | [LICENSE-windivert.txt](./src-tauri/resources/licenses/LICENSE-windivert.txt) |
| **zapret** (winws) | bol-van (`bol-van/zapret`) | MIT License | [LICENSE-zapret.txt](./src-tauri/resources/licenses/LICENSE-zapret.txt) |
| **zapret2** (winws2 + Lua betikleri) | bol-van (`bol-van/zapret2`) | MIT License | [LICENSE-zapret2.txt](./src-tauri/resources/licenses/LICENSE-zapret2.txt) |
| **Cygwin DLL** (`cygwin1.dll`) | Cygwin Authors | GNU LGPL v3 | [LICENSE-cygwin.txt](./src-tauri/resources/licenses/LICENSE-cygwin.txt) |
| **uthash** | Troy D. Hanson | Revised BSD License | [LICENSE-uthash.txt](./src-tauri/resources/licenses/LICENSE-uthash.txt) |
| **getline** | The NetBSD Foundation / Christos Zoulas | 2-Clause BSD License | [LICENSE-getline.txt](./src-tauri/resources/licenses/LICENSE-getline.txt) |

### WinDivert (LGPL v3) Bildirimi
`WinDivert.dll`, `WinDivert64.sys` ve `WinDivert32.sys` bileşenleri değiştirilmemiş olarak GNU Lesser General Public License v3 (LGPL-3.0) kapsamında dinamik olarak kullanılmaktadır. WinDivert'in orijinal kaynak kodlarına resmi deposundan ulaşabilirsiniz: https://github.com/basil00/Divert

### zapret ve Cygwin Bildirimi
Deneysel zapret profilleri, `zapret` v72.13 ve `zapret2` v1.0.9 sürümlerinin resmi Windows paketlerinden alınan değiştirilmemiş dosyaları kullanır (`src-tauri/resources/zapret*`). Bu paketler kendi WinDivert 2.2 derlemelerini (`WinDivert.dll`, `WinDivert64.sys`, LGPL v3) ve `cygwin1.dll` 3.4.10'u (LGPL v3) içerir. Kaynak kodlar: https://github.com/bol-van/zapret, https://github.com/bol-van/zapret2 ve https://cygwin.com/git/ (newlib-cygwin, `cygwin-3.4.10` etiketi).

### Arayüz & Çatı Kütüphaneleri
`peepDPI` ayrıca aşağıdaki açık kaynaklı geliştirme kütüphanelerini (MIT / Apache-2.0) kullanır:
- **Tauri v2** (MIT / Apache-2.0)
- **React & React DOM** (MIT)
- **Tailwind CSS** (MIT)
- **Lucide React** (ISC)
- **Tokio, Reqwest, Serde, Chrono, windows-sys** (MIT / Apache-2.0)

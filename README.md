<div align="center">
  <img src="./src/assets/peeplogo.png" alt="peepDPI Logo" width="112" height="112" />
  <h1>peepDPI</h1>
  <p>
    <strong>Erişim engeli olan siteleri ve uygulamaları Windows'ta tek tıkla açın. VPN yok, hız kaybı yok.</strong>
  </p>
  <p>
    <a href="https://github.com/peepDPI/peepDPI-Turkey/releases/latest">
      <img src="https://img.shields.io/github/v/release/peepDPI/peepDPI-Turkey?style=flat-square&color=000000&label=%C4%B0ndir" alt="Son sürümü indir" />
    </a>
    <img src="https://img.shields.io/badge/Windows-10%20%2F%2011%20(64--bit)-18181b?style=flat-square" alt="Windows 10 / 11" />
    <img src="https://img.shields.io/badge/Telemetri-Yok-18181b?style=flat-square" alt="Telemetri yok" />
  </p>
  <p>
    <a href="https://peepdpi.com">peepdpi.com</a> · Türkiye dışındaysanız <a href="https://github.com/peepDPI/peepDPI-Global"><strong>peepDPI Global</strong></a> sürümünü kullanın.
  </p>
  <br />
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dashboard-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/dashboard-light.png" />
    <img src="./docs/screenshots/dashboard-dark.png" alt="peepDPI Kontrol Paneli" width="880" />
  </picture>
</div>

---

## peepDPI Nedir?

Türkiye'deki internet servis sağlayıcıları Discord, Roblox, Pastebin gibi bazı siteleri ve uygulamaları engelliyor. Bunu trafiğinizi inceleyerek yapıyorlar (bu yönteme *DPI* deniyor). peepDPI, bağlantınızın bu filtreye nasıl göründüğünü doğrudan kendi bilgisayarınızda değiştirir ve engellenen siteler yeniden açılır.

- **VPN değildir.** Trafiğiniz başka birinin sunucusuna gitmez; internet hızınız ve oyunlardaki ping'iniz değişmez.
- **Tek tık yeter.** **Bağlan**'a basın. Bir site hâlâ açılmıyorsa uygulama profilleri sizin hattınızda deneyip en iyi çalışanı bulur.
- **Takip yok.** peepDPI hiçbir kullanım verisi toplamaz.

Türk Telekom, Turkcell Superonline, TurkNet, Vodafone ve Kablonet için hazır profillerle gelir.

---

## İndirme ve Kurulum

1. **[Son sürüm sayfasına](https://github.com/peepDPI/peepDPI-Turkey/releases/latest)** gidip **`peepDPI_1.3.1_x64-setup.exe`** dosyasını indirin.
2. Dosyayı çalıştırın ve kurulum sihirbazını takip edin.
3. **peepDPI**'ı açın. Windows yönetici izni isterse **Evet**'e tıklayın; peepDPI ağ bağlantınızla çalışabilmek için bu izne ihtiyaç duyar.
4. 3 adımlı karşılama sihirbazı sisteminizi kontrol eder ve size uygun profili seçmenize yardım eder. İsterseniz doğrudan **Bağlan**'a da basabilirsiniz.

**Kurulum yapmak istemiyor musunuz?** **`peepDPI_1.3.1_x64_portable.zip`** dosyasını indirin, bir klasöre çıkarın ve `peepdpi.exe`'yi yönetici olarak çalıştırın.

> peepDPI'ı yalnızca bu GitHub sayfasından veya [peepdpi.com](https://peepdpi.com) adresinden indirin. Başka sitelerdeki kopyalar değiştirilmiş olabilir.

<details>
<summary><b>İsteğe bağlı: İndirdiğiniz dosyanın orijinal olduğunu kontrol edin</b></summary>

Her sürümle birlikte bir `SHA256SUMS.txt` dosyası yayımlanır. İndirilenler klasöründe PowerShell açıp şunu çalıştırın:

```powershell
Get-FileHash .\peepDPI_1.3.1_x64-setup.exe -Algorithm SHA256
```

Çıkan kod, `SHA256SUMS.txt` içindeki ilgili satırla aynı olmalıdır.
</details>

---

## Neler Yapabilirsiniz?

**Kolayca bağlanın**
- Tek tıkla, sistem tepsisinden ya da her yerden **Ctrl+Alt+P** ile bağlanıp bağlantıyı kesin (kısayolu değiştirebilirsiniz).
- Tüm pencere açık kalmasın istiyorsanız her zaman üstte duran küçük **Mini Pencere**'yi kullanın.
- Windows açılırken sistem tepsisinde sessizce başlasın.

**Hattınızda çalışanı bulun**
- **7 hazır Türkiye ve Superonline profili** ve kendi oluşturacağınız özel profiller.
- **Deneysel zapret profilleri**: GoodbyeDPI'ın yanında zapret ve zapret2 motorlarıyla çalışan, Discord sesli sohbeti de destekleyen 4 profil. Anlık Mod'da ya da Windows servisi olarak kullanılabilir.
- **Otomatik Test**, profilleri seçtiğiniz sitelerde (Discord, Roblox, YouTube vb.) dener ve en hızlı çalışanı önerir.
- **İSS'mi Algıla**, internet sağlayıcınıza göre iyi bir başlangıç profili önerir. Yalnızca siz tıkladığınızda çalışır ve IP adresiniz kaydedilmez.

**Daha hızlı ve gizli DNS**
- **DNS hız testi**, popüler DNS servislerini (Yandex, Cloudflare, Google, AdGuard, Quad9) ölçer ve en hızlısını sizin için uygular.
- Windows 11'de tek tıkla **Şifreli DNS (DoH)**: sağlayıcınız hangi siteleri aradığınızı göremez.

**Yalnızca gereken yerde kullanın**
- **Site Listesi (Blacklist)** peepDPI'ı sadece seçtiğiniz sitelere (ör. Discord, Roblox) uygular; banka ve e-Devlet gibi siteler etkilenmez. Hazır listeler var, kendi listenizi de ekleyebilirsiniz.

**Arka planda kendi kendine çalışır**
- **Windows servisi**: Seçtiğiniz profili servis olarak kurun; bilgisayarınız açıldığında peepDPI'ı açmanıza gerek kalmadan çalışır ve kapanırsa kendiliğinden yeniden başlar.
- **Ağ kuralları**: Bağlandığınız Wi-Fi'a ya da ağa göre profili otomatik değiştirir veya peepDPI'ı kapatır.
- **Uygulama kuralları**: Discord gibi bir uygulamayı açtığınızda peepDPI'ı başlatır; VALORANT veya FACEIT gibi hile koruması olan oyunlar açıkken duraklatır.
- **Otomatik toparlanma**: Bağlantı koparsa kendini yeniden başlatır, yedek profile geçer; bilgisayar uykudan uyandığında veya ağ değiştiğinde yeniden bağlanır.

**Sorunları hızla çözün**
- **Discord onarımı**: Sık görülen "Discord update failed" hatasını tek tıkla düzeltir.
- **Discord ses kontrolü**: Ses kanalının neden "RTC Bağlanıyor"da takıldığını bulur.
- **Acil Ağ Kurtarma**: İnternetiniz çalışmazsa peepDPI'ın yaptığı tüm değişiklikleri tek adımda geri alır.
- Tüm ayarlarınızı bir dosyaya yedekleyip daha sonra geri yükleyebilirsiniz.

**Güvenle güncelleyin**
- Yeni sürüm çıktığında peepDPI size haber verir ve kendini güncelleyebilir. **v1.1.0'dan itibaren** güncelleme, indirilen dosya resmi doğrulama koduyla karşılaştırılmadan kurulmaz; kontrol başarısız olursa hiçbir şey kurulmaz.

<details>
<summary><b>Daha fazla ekran görüntüsü</b></summary>

| Profiller & DNS | Otomatik Test |
| :---: | :---: |
| ![Profiller ve DNS](./docs/screenshots/profiles-dark.png) | ![Otomatik Test](./docs/screenshots/autotest-dark.png) |

| Şifreli DNS (DoH) & DNS Hız Testi | Tanı & Acil Kurtarma |
| :---: | :---: |
| ![Şifreli DNS](./docs/screenshots/adapter-dns-dark.png) | ![Tanı ve Acil Kurtarma](./docs/screenshots/diagnostics-dark.png) |

| Ayarlar | Ayar Yedekleme |
| :---: | :---: |
| ![Ayarlar](./docs/screenshots/settings-dark.png) | ![Ayar Yedekleme](./docs/screenshots/settings-backup-dark.png) |

| Güncelleme Notları | Hata Bildir |
| :---: | :---: |
| ![Güncelleme Notları](./docs/screenshots/changelog-dark.png) | ![Hata Bildir](./docs/screenshots/bug-report-dark.png) |
</details>

---

## Hangi Profili Seçmeliyim?

Varsayılan **Standart Türkiye** profiliyle başlayın. Bir site hâlâ açılmıyorsa ya da yavaşsa **Otomatik Test**'i çalıştırın, uygulama sizin için seçsin. Kendiniz seçmek isterseniz:

| Profil | Ne zaman denemeli? |
| :--- | :--- |
| **Standart Türkiye** *(varsayılan)* | Çoğu sağlayıcı için ilk tercih |
| **Alternatif 1 / 3** (Superonline) | Superonline kullanıyorsanız ve Standart işe yaramıyorsa |
| **Alternatif 2 / 4** (Superonline, TTL yok) | Diğer profillerde bazı siteler yavaşlıyorsa |
| **Alternatif 5 / 6** (Agresif mod) | Diğer profiller engeli aşamıyorsa |
| **zapret — Sahte Paket + Otomatik TTL** *(deneysel)* | Discord veya Discord sesli sohbet diğer profillerle açılmıyorsa |

---

## Sık Sorulan Sorular

**Antivirüsüm peepDPI için uyarı veriyor.**
peepDPI, açık kaynaklı ve yaygın olarak kullanılan WinDivert ağ sürücüsünü kullanır. Ağ trafiğiyle çalıştığı için bazı antivirüsler onu yanlışlıkla işaretleyebilir. **Tanı & Loglar** ekranı, peepDPI'ı Windows Defender dışlamalarına eklemenize yardımcı olur.

**Kaspersky yüklüyken bağlansam da hiçbir şey değişmiyor.**
Kaspersky, kapalı olsa bile peepDPI'ın kullandığı ağ sürücüsünü engelleyebilir. **Tanı & Loglar** bunu otomatik olarak fark edip sizi uyarır.

**Bazı siteler yavaşladı.**
**Alternatif 2** veya **Alternatif 4** profiline geçin ya da **Otomatik Test**'i çalıştırın.

**İnternetim çalışmıyor.**
**Tanı & Loglar** ekranından **Acil Ağ Kurtarma**'yı kullanın. peepDPI'ın yaptığı her değişikliği geri alır.

**Güncelleme "doğrulanamadı" diyor.**
Güncelleme güvenliğiniz için iptal edildi ve hiçbir şey kurulmadı. Son sürümü [Releases sayfasından](https://github.com/peepDPI/peepDPI-Turkey/releases/latest) elle indirebilirsiniz.

Daha ayrıntılı rehberler için **[peepDPI Wiki](https://github.com/peepDPI/peepDPI-Turkey/wiki)** sayfasına bakabilirsiniz.

---

## Sorun Bildirme

Lütfen uygulama içindeki **Hata Bildir** menüsünü kullanın. Teknik bilgileri sizin yerinize doldurur ve logları yalnızca siz izin verirseniz ekler (Windows kullanıcı adınız otomatik gizlenir). GitHub'da doğrudan açılan kayıtlar otomatik olarak kapatılır.

Bir güvenlik açığı mı buldunuz? Lütfen gizli olarak bildirin: [SECURITY.md](./SECURITY.md).

---

## Lisans

**Copyright © 2026 Emir Can (`1emircanturan`). Tüm Hakları Saklıdır.**

Resmi indirme dosyalarını **kişisel ve ticari olmayan** amaçla ücretsiz kullanabilirsiniz. Kaynak kod, uygulamanın ne yaptığını herkes inceleyebilsin diye yayımlanmıştır. Kopyalamak, yeniden dağıtmak, değiştirip yayımlamak veya ticari amaçla kullanmak için yazılı izin gerekir. Ayrıntılar için [LICENSE](./LICENSE) dosyasına bakın.

peepDPI, açık kaynaklı [GoodbyeDPI](https://github.com/ValdikSS/GoodbyeDPI) (Apache-2.0) ve [WinDivert](https://github.com/basil00/Divert) (LGPL-3.0) projeleri üzerine kuruludur. Bkz. [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md).

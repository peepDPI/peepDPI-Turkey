# Güvenlik Politikası

## Desteklenen Sürümler

Aşağıdaki **peepDPI** sürümleri aktif güvenlik ve bütünlük güncellemeleri almaktadır:

| Sürüm | Güvenlik Desteği |
| --- | --- |
| `1.1.x` (En güncel sürüm) | :white_check_mark: Destekleniyor |
| `1.0.x` | :x: Lütfen v1.1.0 veya üstüne güncelleyin |
| `< 1.0.0` | :x: Desteklenmiyor |

Her zaman [GitHub Releases](https://github.com/peepDPI/peepDPI-Turkey/releases/latest) üzerinden en güncel sürümü kullanmanız önerilir.

---

## Güvenlik Açığı Bildirme

**Lütfen güvenlik açıklarını herkese açık GitHub Issues üzerinden bildirmeyin.**

Bir güvenlik açığı tespit ettiyseniz lütfen GitHub'ın **Özel Güvenlik Açığı Bildirimi** kanalını kullanın:

👉 **[Özel Güvenlik Bildirimi Oluştur](https://github.com/peepDPI/peepDPI-Turkey/security/advisories/new)**

Raporunuzda mümkünse şu bilgileri paylaşın:
- Etkilenen **peepDPI** sürümü ve Windows mimarisi (`x64` / `x86`)
- Açığın yeniden üretilebilmesi için adım adım yönergeler
- Beklenen etki alanı (yetki yükseltme, komut enjeksiyonu, dosya doğrulama atlatma vb.)
- Varsa önerdiğiniz çözüm veya yama fikri

### Yanıt ve Değerlendirme Süreci
- **İlk geri dönüş:** En geç **72 saat** içinde raporun alındığı teyit edilir.
- **Doğrulama ve önceliklendirme:** Açık doğrulanır ve etki seviyesi belirlenir.
- **Yama ve duyuru:** Düzeltme yeni bir sürüm ile [Releases](https://github.com/peepDPI/peepDPI-Turkey/releases) altında `SHA256SUMS.txt` doğrulama özetleriyle yayımlanır ve yama yayınlandıktan sonra güvenlik bülteni kamuya açılır.

---

## Güvenlik ve Gizlilik Mimarisi

**peepDPI**, şeffaflık ve en az veri ilkesiyle tasarlanmıştır:

- **Sıfır Telemetri:** Uygulama arka planda hiçbir kullanım verisi, analitik, IP adresi, cihaz kimliği veya otomatik çökme raporu toplamaz ve hiçbir üçüncü taraf sunucuya göndermez.
- **İsteğe Bağlı Hata Bildirimi:** Uygulama içi **Hata Bildir** menüsü hiçbir veriyi arka planda göndermez; yalnızca kullanıcının açık onayıyla, ön izlemeli olarak GitHub üzerinde açılır. Sistem tanısı ve hata logları varsayılan olarak kapalıdır ve Windows kullanıcı adı yolları (`C:\Users\<USER>`) otomatik olarak anonimleştirilir.
- **SHA-256 Doğrulamalı Güncellemeler:** Uygulama içi güncelleyici yalnızca resmi `https://github.com/peepDPI/peepDPI-Turkey/releases/download/` kaynağını kabul eder ve indirilen kurulum paketini `SHA256SUMS.txt` ile doğrulamadan çalıştırmaz. v1.1.0 itibarıyla `SHA256SUMS.txt` eksik, okunamaz veya kurulum dosyası için kayıt içermiyorsa güncelleme iptal edilir ve hiçbir dosya çalıştırılmaz.
- **Girdi Doğrulama ve Komut Güvenliği:** Özel profil parametreleri ve alan adı (`--blacklist`) girdileri komut enjeksiyonu ve tehlikeli karakterlere karşı sıkı biçimde doğrulanır; dış süreçler kabuk araya girmeden doğrudan çalıştırılır.
- **Onaylı Sistem Değişiklikleri:** Windows Defender dışlama yardımcısı yalnızca doğrulanmış `goodbyedpi.exe` / `WinDivert` çekirdek klasörü üzerinde ve açık kullanıcı onayıyla çalışır; Windows 11 Şifreli DNS (DoH) ve Acil Ağ Kurtarma işlemleri yalnızca kullanıcı tetiklediğinde uygulanır.
- **Açık Kaynaklı Çekirdek Bileşenler:** Paketle gelen `goodbyedpi.exe` (Apache-2.0) ve `WinDivert` (LGPL-3.0) ikilileri açık kaynaklıdır; lisans ayrıntıları [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) dosyasındadır.

---

## Antivirüs Uyarıları ve Bütünlük Doğrulama

`WinDivert.dll` ve `WinDivert64.sys` çekirdek seviyesinde ağ paketlerini incelediği için bazı antivirüs yazılımları yanlış alarm verebilir.

İndirdiğiniz dosyanın resmi ve değiştirilmemiş olduğunu doğrulamak için PowerShell üzerinde şu komutu çalıştırıp [Releases](https://github.com/peepDPI/peepDPI-Turkey/releases/latest) sayfasındaki `SHA256SUMS.txt` ile karşılaştırabilirsiniz:

```powershell
Get-FileHash .\peepDPI_x.x.x_x64-setup.exe -Algorithm SHA256
```

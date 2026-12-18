# Güvenlik Politikası: peepDPI

peepDPI ağ bağlantınızla çalışır ve yönetici izni gerektirir; bu yüzden güvenliği ciddiye alıyoruz. Bu sayfa hangi sürümlerin güvenlik düzeltmesi aldığını, bir sorunu nasıl gizli olarak bildirebileceğinizi ve peepDPI'ın sizi nasıl koruduğunu anlatır.

---

## Desteklenen Sürümler

| Sürüm | Güvenlik düzeltmeleri |
| :--- | :--- |
| `1.1.x` (en güncel) | ✅ Destekleniyor |
| `1.0.x` | ❌ Lütfen v1.1.0 veya üstüne güncelleyin |
| Eski veya resmi olmayan sürümler | ❌ Desteklenmiyor |

Her zaman [GitHub Releases](https://github.com/peepDPI/peepDPI-Turkey/releases/latest) sayfasındaki en güncel sürümü kullanın.

---

## Güvenlik Açığı Bildirme

**Lütfen güvenlik sorunlarını herkese açık Issue olarak bildirmeyin.** Bunun yerine gizli olarak bildirin:

- **GitHub üzerinden gizli bildirim:** [Güvenlik açığı bildir](https://github.com/peepDPI/peepDPI-Turkey/security/advisories/new)
- **E-posta:** `info@peepdpi.com`

Mümkünse şunları ekleyin:
- peepDPI sürümü ve Windows sürümünüz (`x64` / `x86`)
- sorunu tekrar oluşturmak için adım adım yönergeler
- bir saldırganın bununla neler yapabileceği (ör. komut çalıştırma, yönetici yetkisi elde etme, sahte güncelleme kurdurma)
- varsa önerdiğiniz çözüm

### Sonrasında ne olur?
1. **72 saat içinde:** raporunuzun alındığını teyit ederiz.
2. **İnceleme:** sorunu tekrar oluşturur ve ne kadar ciddi olduğuna karar veririz.
3. **Düzeltme:** [Releases](https://github.com/peepDPI/peepDPI-Turkey/releases) sayfasında `SHA256SUMS.txt` ile birlikte yeni bir sürüm yayımlarız; düzeltme çıktıktan sonra sorunu kamuya açıklarız.

---

## peepDPI Sizi Nasıl Korur?

### Gizlilik
- **Takip yok:** Hiçbir analitik, kullanım verisi, cihaz kimliği veya çökme raporu toplanmaz ve hiçbir yere gönderilmez.
- **Verileriniz bilgisayarınızda kalır:** Ayarlar, profiller ve listeler yalnızca `%APPDATA%\peepDPI` klasöründe saklanır.

### peepDPI internete ne zaman bağlanır?
peepDPI yalnızca şu durumlarda internete bağlanır:
- **Güncelleme kontrolü:** yalnızca `api.github.com/repos/peepDPI/peepDPI-Turkey/releases` adresine. Otomatik kontrolü **Ayarlar → Güncelleme & Hakkında** bölümünden kapatabilirsiniz.
- **İSS'mi Algıla:** yalnızca siz tıkladığınızda. Sağlayıcınızı `ipwho.is` (yedek olarak `ipapi.co`) üzerinden öğrenir. IP adresiniz kaydedilmez.
- **DNS hız testi:** yalnızca siz tıkladığınızda. Bilinen genel DNS servislerine `example.com` için standart DNS sorguları gönderir.
- **Bağlantı ve profil testleri:** yalnızca sizin seçtiğiniz test sitelerine.

### Güncellemeler
- Güncellemeler yalnızca `github.com/peepDPI/peepDPI-Turkey/releases/download/…` adresinden indirilir.
- Kurulumdan önce indirilen dosya, sürümle birlikte yayımlanan resmi `SHA256SUMS.txt` ile karşılaştırılır. **v1.1.0'dan itibaren** bu dosya eksikse, okunamıyorsa veya eşleşmiyorsa güncelleme iptal edilir ve hiçbir şey çalıştırılmaz.
- Uygulama penceresi yalnızca peepDPI'ın kendi dosyalarını yükleyebilir ve dış sitelere bağlanamaz (Content Security Policy).

### Girdilerinizin güvenli işlenmesi
- Özel profil parametreleri, Site Listesi'ndeki adresler ve DNS adresleri kullanılmadan önce sıkı izin listelerine göre kontrol edilir.
- GoodbyeDPI, komut kabuğu kullanılmadan doğrudan başlatılır. Windows ayar değişikliklerine (DNS, Şifreli DNS, Defender dışlamaları) yalnızca bu kontrollerden geçmiş değerler aktarılır.

### Sisteminizde yalnızca siz istediğinizde değişiklik
- **Windows Defender Dışlama Yardımcısı** yalnızca peepDPI'ın kendi doğrulanmış klasörünü ekler ve her zaman önce sorar.
- **Şifreli DNS** ve **Acil Ağ Kurtarma** yalnızca siz başlattığınızda çalışır.

### Gizli hata raporları
- **Hata Bildir**, tarayıcınızda önceden doldurulmuş bir form açar; siz göndermeden hiçbir şey gönderilmez.
- Loglar ve tanı bilgileri varsayılan olarak kapalıdır, Windows kullanıcı adınız gizlenir (`C:\Users\<USER>\…`).

---

## Antivirüs Uyarıları ve İndirilen Dosyayı Doğrulama

peepDPI, dijital olarak imzalı ve açık kaynaklı bir ağ sürücüsü olan **WinDivert**'i (`WinDivert.dll`, `WinDivert64.sys`) kullanır. Ağ trafiğiyle çalıştığı için bazı antivirüs programları onu yanlışlıkla işaretleyebilir.

İndirdiğiniz dosyanın resmi ve değiştirilmemiş olduğunu kontrol etmek için PowerShell'de şunu çalıştırıp sonucu [sürüm sayfasındaki](https://github.com/peepDPI/peepDPI-Turkey/releases/latest) `SHA256SUMS.txt` ile karşılaştırın:

```powershell
Get-FileHash .\peepDPI_1.2.4_x64-setup.exe -Algorithm SHA256
```

peepDPI'ı yalnızca [GitHub Releases](https://github.com/peepDPI/peepDPI-Turkey/releases) veya [peepdpi.com](https://peepdpi.com) adresinden indirin. Pakete dahil açık kaynak bileşenler ve lisansları [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) dosyasında listelenmiştir.

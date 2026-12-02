# Erarslan Poliçe Takip — Kalıcı Kurallar

Bu kurallar kullanıcı tarafından konmuştur. Her yeni sürümde ve her değişiklikte korunmalıdır. Bir istek bu kurallardan biriyle çelişiyorsa, değiştirmeden önce kullanıcıya sorun.

## Hangi uygulama kullanılıyor
- Kullanıcının asıl kullandığı uygulama Claude sayfasıdır: https://claude.ai/artifact/PdKeQA21sFc89mCVSg9qXa
  Değişiklikler doğrudan bu sayfaya yayınlanır. Sayfanın kodu bu depodaki `index.html` ile aynı değildir; birine yapılan değişiklik diğerine kendiliğinden geçmez.
- Netlify yayını (bu depodaki `index.html`) kredi gelene kadar beklemededir.
- Sayfanın adı **Erarslan Sigorta Takip**'tir ve claude.ai kenar çubuğuna sabitlenmiştir. Sayfayı başka bir oturum değiştirmişse o değişiklik korunur.

## PDF ve Drive
1. **Klasör:** PDF'ler `bayramaliekz20@gmail.com` Drive'ındaki **Erarslan Sigorta - Poliçe Evrakları** klasörünün altına, tanzim tarihinin yılına ve ayına göre konur: `ERARSLAN SİGORTA <yıl>` / `<AY>` (ör. `ERARSLAN SİGORTA 2026 / KASIM`). Klasör yoksa açılır. Tanzim tarihi boşsa bugünün ayı kullanılır.
2. **Dosya adı:** `Müşteri adı - Poliçe no - kullanıcının kendi dosya adı.pdf`
   - Poliçe no boşsa yerine branş yazılır, o da yoksa bu kısım atlanır.
   - Dosya adındaki `/ \ : * ? " < > |` işaretleri boşluğa çevrilir.
3. **Hesap:** Drive ve Sheets bağlantıları `bayramaliekz20@gmail.com` hesabıyla çalışır; `erarslansigorta@gmail.com` kullanılmaz.
4. **Hata görünür olur:** PDF doğru klasöre konamazsa ya da yüklenemezse sessiz kalınmaz; ekranda nedeni ve hata kodu gösterilir.

## Excel (Google E-Tablolar)
5. Uygulamadan yapılan kayıtlar Excel'e (`Poliçe Takip` sayfası) yazılırken PDF linki de yazılır. Excel formülleri bozulmaz.
6. Excel'deki **📎 Evrak** menüsü (dosyaya gömülü Apps Script, güncel kodu: `apps-script/Evrak.gs`) da 1, 2 ve 5. kurallara aynen uyar.

> Teknik not (2026-12-02): Claude platformu PDF'i dosya aktarımı (`$file`) ile artık kabul etmiyor. 700 KB'a kadar PDF'ler doğrudan base64 ile yüklenir; daha büyükleri uygulama `Poliçe Evrakları/_PDF_KUYRUK` klasörüne parça parça yazar, Evrak betiğinin `kuyrukIsle` zamanlayıcısı (her dakika) birleştirip yıl/ay klasörüne koyar ve linki Excel'e yazar. Uygulama, Excel'de dolu olan PDF linkini kendi tarafında link boşken silmez. Formdaki tanzim tarihi `GG.AA.YYYY` biçimindedir; klasör seçiminde ISO'ya çevrilmelidir.

## Uygulama davranışları
7. **Teklif eşlemesi:** Yenileme durumu "Teklif Verildi" ile Takip Hakkında "Teklif" iki yönlü bağlıdır ve Excel'e de öyle yazılır.
8. **Pencereler:** Pencerenin dışına tıklanınca kapanır. Kaydedilmemiş değişiklik varsa önce sorar ("Formda kal / Kaydetmeden çık").

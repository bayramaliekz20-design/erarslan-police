# Erarslan Poliçe Takip — Kalıcı Kurallar

Bu kurallar kullanıcı tarafından konmuştur. Her yeni sürümde ve her değişiklikte korunmalıdır. Bir istek bu kurallardan biriyle çelişiyorsa, değiştirmeden önce kullanıcıya sorun.

## Kısa adlar (kullanıcı yazışmada böyle der)
- **"erarslan uygulama"** = Claude sayfası "Erarslan Sigorta Takip" (aşağıdaki link).
- **"excel takip"** = Google E-Tablolar dosyası **"Erarslan Sigorta Takip"** (kimlik `12rdK2Evsex6VFGZgAb5tRgDW5VsFCjtjUEgjoMFzsK4`; eski adı "Erarslan Sigorta Poliçe Takip PDF"). Uygulama dosyayı adından değil kimliğinden bulur.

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
6a. **Süresi dolanlar:** Takip Durumu "Süresi Doldu" olan satırlar (M. Kaybı hariç) Excel'de **lavanta/mor** renkle gösterilir (koşullu biçim, satırın tamamı; T sütunu kendi kırmızısında kalır) ve sıralamada güncel poliçelerin altına, Satış/M. Kaybı bloğunun üstüne taşınır. Sıra: güncel poliçeler (bitişe göre) → süresi dolanlar → Satış/M. Kaybı. Uygulama bunu her kayıtta ve her eşitlemede yapar (`suresiDolanAlta`).
6b. **Otomatik sıralama:** Excel, Takip Hakkında ne olursa olsun (Teklif, boş, Poliçeleşti, Diğer) poliçe bitiş tarihine göre artan sıralanır. Uygulama yeni kayıtta, bitiş ya da takip değiştiğinde ve her eşitlemede sıra bozuksa (`siraBozuk`) sıralar.

> Teknik not (2026-12-02): Claude platformu PDF'i dosya aktarımı (`$file`) ile artık kabul etmiyor; doğrudan base64 gönderimi ~1 MB ile sınırlı. Bu yüzden uygulama 700 KB'a kadar PDF'leri yükler; daha büyük PDF'te kullanıcıyı Excel'deki **📎 Evrak → PDF Yükle**'ye yönlendirir. Kullanıcı kuyruk/parçalı yükleme istemedi (kaldırıldı). Uygulama, Excel'de dolu olan PDF linkini kendi tarafında link boşken silmez. Formdaki tanzim tarihi `GG.AA.YYYY` biçimindedir; klasör seçiminde ISO'ya çevrilmelidir.

6c. **Acente (eski adı "Yönlendiren", V sütunu, uygulamada `yon` alanı):** Uygulamada ve Excel'de seçmeli + serbest yazılır. Hazır seçenekler: MFC, ÖZGÜNKAYA. Uygulama listeye daha önce yazılmış acente adlarını da ekler. Excel'deki açılır liste `Listeler!E2:E100`'den gelir; oraya yeni ad eklenebilir. Liste dışı değer de kabul edilir.

## MFC raporu (aylık mutabakat)
6d. Acente'si **MFC** olan kayıtlar, excel takip'teki **tanzim tarihine** göre ay ay raporlanır. Tablo kullanıcının mutabakat şablonu düzenindedir: sağ üstte TARİH ("Aralık 26" = Aralık 2026, `[$-41F]mmmm yy`), sütunlar Müşteri Ad Soyad / Unvan, Sigorta Branşı, Poliçe No, Sigorta Şirketi, Brüt Prim; 50 satır; TOPLAM = `SUM(G6:G55)`; HAVALE / EFT = `G56-H58+H59` (eski formül boş H56'ya bakıyordu, düzeltildi). Komisyon (H58) ve önceki aydan devir (H59) kullanıcı tarafından **elle** yazılır.
- **excel takip → "MFC Paneli" sekmesi:** K2 Ay, K3 Yıl açılır listeleri (`Listeler!F`, `Listeler!G`); satırlar FILTER formülüyle canlı dolar.
- **"MFC Takip"** ayrı E-Tablolar dosyası (kimlik `1s-0hu6G0zK5_V8OruxDmMxy0jOn_QheeySng3rgmSb4`, Drive'ım): her ay ayrı sekme ("Aralık 2026"), "Şablon" sekmesinden çoğaltılır, **sabit değerlerle** yazılır (paylaşılabilir/kopyalanabilir kalsın diye formülle bağlanmaz).
- **erarslan uygulama → Raporlar → MFC Raporu:** ay seçilir; "MFC Takip'e yaz" o ayın sekmesini açar/günceller; "Excel indir" aynı düzende .xlsx indirir (ExcelJS 4.4.0, şablon sayfaya gömülü).

## Uygulama davranışları
7. **Teklif eşlemesi:** Yenileme durumu "Teklif Verildi" ile Takip Hakkında "Teklif" iki yönlü bağlıdır ve Excel'e de öyle yazılır.
8. **Pencereler:** Pencerenin dışına tıklanınca kapanır. Kaydedilmemiş değişiklik varsa önce sorar ("Formda kal / Kaydetmeden çık").

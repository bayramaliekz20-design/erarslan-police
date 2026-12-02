/**
 * Erarslan Sigorta - Poliçe Takip | PDF → Google Drive yükleme  (v8, TEK DOSYA)
 *
 * Kurulum : Uzantılar > Apps Script > buradaki her şeyi silip bu kodu yapıştırın > Kaydedin (Ctrl+S).
 * Test    : Sayfayı yenileyin > 📎 Evrak > Kurulum testi  (ilk seferde izin isteyecektir).
 * Kullanım: "Poliçe Takip" sayfasında müşterinin satırında HERHANGİ bir hücreye (PDF sütunu dahil)
 *           tıklayın > 📎 Evrak > PDF Yükle (seçili satır).
 *
 * v5      : PDF'ler müşteri klasörü yerine TANZİM TARİHİNE göre yıl/ay klasörüne yüklenir:
 *             <ana evrak klasörü> / ERARSLAN SİGORTA 2026 / KASIM / ...pdf
 *           Yıl ve ay klasörleri yoksa ilk PDF'te otomatik açılır. Tanzim tarihi boşsa bugünün ayı kullanılır.
 *           Drive linki her zaman doğrudan PDF dosyasına verilir.
 *           Daha önce açılmış müşteri klasörleri ve içindeki PDF'ler olduğu gibi kalır.
 *
 * v6      : 📎 Evrak > "Dağınık PDF'ler – Önizleme" ve "Dağınık PDF'ler – Klasörle".
 *           Drive'ım ana sayfasında, ana evrak klasöründe ve içindeki MÜŞTERİ klasörlerinde duran PDF'leri, dosya/klasör adındaki
 *           müşteri adı (+ plaka / poliçe no / branş) ile tablodaki satıra eşleştirir ve o satırın
 *           TANZİM tarihine göre yıl/ay klasörüne TAŞIR. Tanzim boşsa Poliçe Bitiş Tarihi - 1 yıl kullanılır.
 *           Eşleşmeyen veya birden fazla farklı aya uyan PDF'lere dokunulmaz, listede gösterilir.
 *           Önizleme hiçbir dosyayı değiştirmez.
 *
 * v7      : Dosya adı uygulamayla (Claude sayfası) aynı kurala göre verilir:
 *             "Müşteri adı - Poliçe no - sizin dosya adınız.pdf"
 *           Poliçe no boşsa yerine branş yazılır, o da yoksa bu kısım atlanır.
 *           Dosya adındaki / \ : * ? " < > | işaretleri boşluğa çevrilir.
 *
 * v8      : UYGULAMADAN BÜYÜK PDF KUYRUĞU. Claude platformu büyük PDF'leri doğrudan göndermiyor; uygulama onları
 *           parçalar halinde "<ana klasör>/_PDF_KUYRUK" klasörüne yazar. Bu betik her dakika kuyruğa bakar (kuyrukIsle),
 *           parçaları birleştirir, PDF'i TANZİM tarihine göre yıl/ay klasörüne koyar ve linki satıra yazar
 *           (satır "Uygulama No (silme)" sütunundaki numarayla bulunur). Kurulum: 📎 Evrak > "Uygulama PDF kuyruğunu kur (bir kez)".
 *
 * Sonuç   : PDF Drive'a yüklenir, Drive linki "PDF Linki (Drive)" sütununa DÜZ METİN olarak yazılır;
 *           yandaki "PDF" sütunundaki "📄 PDF Aç" formülü onu tıklanabilir yapar.
 */

var SHEET_NAME = 'Poliçe Takip';
// ANA KLASÖR: Drive'ım içindeki "Erarslan Sigorta - Poliçe Evrakları". Yıl/ay klasörleri bunun içinde açılır.
var ROOT_FOLDER_NAME = 'Erarslan Sigorta - Poliçe Evrakları';
var ANA_KLASOR_ID = '1253Ay2EsbOLpLvcbTtLNz3e21u_HKkOI';   // uygulama da aynı klasöre yükler
// Eski PDF klasörü "Erarslan Sigorta - Poliçe PDF": içindeki (yıl/ay ve müşteri klasörleri dahil) tüm PDF'ler
// "Dağınık PDF'ler – Klasörle" ile ana klasöre, tanzim tarihine göre taşınır.
var ESKI_KLASOR_ID = '1n6EfF91ZCwREBadfxsouAxP29nI-V174';
var YEAR_PREFIX = 'ERARSLAN SİGORTA ';  // yıl klasörü: "ERARSLAN SİGORTA 2026"
var AYLAR = ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK'];
var MAX_MB = 10;                       // tek PDF için üst sınır
var LINK_HEADER = 'PDF Linki (Drive)'; // sütun yoksa bu adla oluşturulur
var OPEN_HEADER = 'PDF';
var OPEN_LABEL = '📄 PDF Aç';

// Kabul edilen başlık adları. Büyük/küçük harf ve Türkçe karakter farkı (Ü/U, İ/I, Ş/S...) yok sayılır.
var COLS = {
  musteri: ['Müşteri Ad Soyad / Ünvan', 'Müşteri Ad Soyad / Unvan', 'Müşteri Adı Soyadı', 'Müşteri Adı', 'Müşteri'],
  kayit: ['Kayıt No'],
  police: ['Poliçe No'],
  brans: ['Sigorta Branşı', 'Branş'],
  tanzim: ['Tanzim Tarihi', 'Poliçe Tanzim Tarihi', 'Tanzim'],
  appId: ['Uygulama No (silme)', 'Uygulama No'],
  link: ['PDF Linki (Drive)', 'PDF / Evrak Linki', 'PDF Linki', 'Evrak Linki'],
  open: ['PDF', 'PDF Aç']
};
// Poliçe Takip sayfasını "Müşteri Listesi" gibi sayfalardan ayıran başlıklar
var POLICY_MARKERS = ['Poliçe Bitiş Tarihi', 'Takip Hakkında', 'Brüt Prim (TL)', 'Takip Durumu'];

/* ============================ MENÜ ============================ */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📎 Evrak')
    .addItem('PDF Yükle (seçili satır)', 'showUploadDialog')
    .addItem('Ana evrak klasörünü göster', 'showRootFolder')
    .addSeparator()
    .addItem('Uygulama PDF kuyruğunu kur (bir kez)', 'kuyrukKur')
    .addItem('Uygulama PDF kuyruğunu şimdi işle', 'kuyrukSimdi')
    .addSeparator()
    .addItem('Dağınık PDF\'ler – Önizleme', 'daginikOnizle')
    .addItem('Dağınık PDF\'ler – Klasörle', 'daginikKlasorle')
    .addSeparator()
    .addItem('Kurulum testi', 'kurulumTesti')
    .addToUi();
}

/** Hiçbir şeyi değiştirmeden her şeyi kontrol eder ve sonucu yazar (izin vermek için de kullanılır). */
function kurulumTesti() {
  var L = [];
  try {
    var ss = SpreadsheetApp.getActive();
    var names = ss.getSheets().map(function (s) { return s.getName(); });
    L.push('Sayfalar: ' + names.join(' | '));
    var found = findSheet_();
    if (!found) {
      L.push('✖ Poliçe Takip sayfası bulunamadı (müşteri adı başlığı olan ve poliçe başlıkları içeren sayfa).');
      L.push('  1. satırda “Müşteri Ad Soyad / Ünvan” başlığı olmalı.');
    } else {
      var sh = found.sheet, t = found.table, m = t.map;
      L.push('✔ Kullanılacak sayfa: ' + sh.getName() + ' (başlık satırı: ' + t.headerRow + ')');
      L.push('✔ Müşteri sütunu: ' + letter_(t.musteriCol));
      L.push(opt_('Kayıt No', findCol_(m, COLS.kayit)));
      L.push(opt_('Poliçe No', findCol_(m, COLS.police)));
      L.push(opt_('Sigorta Branşı', findCol_(m, COLS.brans)));
      var tc = findCol_(m, COLS.tanzim);
      L.push(tc ? '✔ Tanzim Tarihi sütunu: ' + letter_(tc) + ' (klasörleme buna göre)' : 'ℹ Tanzim Tarihi sütunu bulunamadı; PDF\'ler yükleme gününün ayına konur.');
      var lc = findCol_(m, COLS.link), oc = findCol_(m, COLS.open);
      L.push(lc ? '✔ Drive link sütunu: ' + letter_(lc) : 'ℹ Drive link sütunu yok; ilk yüklemede “' + LINK_HEADER + '” otomatik eklenecek.');
      L.push(oc ? '✔ “PDF” (PDF Aç) sütunu: ' + letter_(oc) : 'ℹ “PDF” sütunu yok; ilk yüklemede link sütununun yanına eklenecek.');
      var active = ss.getActiveSheet();
      L.push('Şu an açık sayfa: ' + active.getName() + (active.getSheetId() === sh.getSheetId() ? ' ✔' : ' ✖ (yüklemek için “' + sh.getName() + '” sayfasına geçin)'));
    }
    L.push('✔ Drive klasörü: ' + getRootFolder_().getName() + ' / ' + YEAR_PREFIX + '<yıl> / <AY>');
    L.push('');
    L.push(found ? 'Kurulum tamam.' : 'Sorunu düzeltip testi tekrar çalıştırın.');
  } catch (e) {
    L.push('✖ Hata: ' + e.message);
  }
  notify_(L.join('\n'));
}

function showUploadDialog() {
  var info = getRowInfo_();
  if (info.error) { SpreadsheetApp.getUi().alert(info.error); return; }
  var html = HtmlService.createHtmlOutput(dialogHtml_(info)).setWidth(430).setHeight(360);
  SpreadsheetApp.getUi().showModalDialog(html, 'PDF Yükle');
}

function showRootFolder() {
  var url = getRootFolder_().getUrl();
  var html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial;font-size:14px;padding:8px">' +
    '<a href="' + url + '" target="_blank">Evrak klasörünü Drive\'da aç</a></div>'
  ).setWidth(320).setHeight(90);
  SpreadsheetApp.getUi().showModalDialog(html, getRootFolder_().getName());
}

/* ===================== YÜKLEME (pop-up çağırır) ===================== */

function uploadPdf(row, musteri, fileName, base64) {
  var info = getRowInfo_(row);
  if (info.error) throw new Error(info.error);
  if (info.musteri !== musteri) {
    throw new Error('Satır bu arada değişmiş görünüyor. Pencereyi kapatıp satırı yeniden seçin.');
  }
  if (!fileName || !/\.pdf$/i.test(fileName)) throw new Error('Yalnızca PDF dosyası yüklenebilir.');
  if (!base64) throw new Error('Dosya içeriği boş geldi, tekrar deneyin.');

  var bytes = Utilities.base64Decode(base64);
  if (bytes.length > MAX_MB * 1024 * 1024) throw new Error('Dosya ' + MAX_MB + ' MB sınırını aşıyor.');

  // Ad kuralı (uygulamayla aynı): Müşteri - Poliçe no (yoksa branş, o da yoksa atlanır) - kendi dosya adınız
  var ref = info.police || info.brans || '';
  var baseName = clean_(fileName.replace(/\.pdf$/i, '')) || info.tarih;
  var finalName = clean_([info.musteri, ref, baseName].filter(function (x) { return x; }).join(' - ')) + '.pdf';
  var blob = Utilities.newBlob(bytes, 'application/pdf', finalName);

  var folder = getMonthFolder_(info.yil, info.ay);
  var file = folder.createFile(blob);
  var url = file.getUrl();

  var found = findSheet_();
  var sh = found.sheet, t = found.table;
  var linkCol = ensureLinkColumn_(sh, t);
  sh.getRange(row, linkCol).setValue(url);          // düz metin: "PDF Aç" formülü bunu kullanır
  ensureOpenFormula_(sh, t, linkCol, row);
  return { url: url, label: YEAR_PREFIX + info.yil + ' › ' + info.ay, tanzimOk: info.tanzimOk };
}

/* ============== UYGULAMA PDF KUYRUĞU (v8) ============== */

var KUYRUK_ADI = '_PDF_KUYRUK';

/** Her dakika çalışan zamanlayıcıyı kurar (öncekini silip yeniden). Bir kez çalıştırmak yeterli. */
function kuyrukKur() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'kuyrukIsle') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('kuyrukIsle').timeBased().everyMinutes(1).create();
  var n = kuyrukIsle();
  notify_('✔ Uygulama PDF kuyruğu kuruldu. Uygulamadan gönderilen büyük PDF\'ler her dakika işlenir.' + (n ? '\nŞimdi işlenen: ' + n : ''));
}

function kuyrukSimdi() {
  var n = kuyrukIsle();
  notify_(n ? '✔ İşlenen PDF: ' + n : 'Kuyrukta işlenecek PDF yok (ya da satırı henüz Excel\'de değil).');
}

/** Kuyruktaki tamamlanmış PDF'leri birleştirir, yıl/ay klasörüne koyar, linki satıra yazar. İşlenen sayısını döner. */
function kuyrukIsle() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 0;
  var islenen = 0;
  try {
    var kq = subFolder_(getRootFolder_(), KUYRUK_ADI);
    var dosyalar = [], ada = {}, it = kq.getFiles();
    while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) { dosyalar.push(f); ada[f.getName()] = f; } }
    var simdi = Date.now();
    dosyalar.filter(function (f) { return /\.json$/i.test(f.getName()); }).forEach(function (mf) {
      try {
        var uid = mf.getName().replace(/\.json$/i, ''), m = JSON.parse(mf.getBlob().getDataAsString());
        var n = +m.parcalar || 0, parcalar = [];
        for (var i = 1; i <= n; i++) { var pf = ada[uid + '.parca' + i + '-' + n + '.txt']; if (pf) parcalar.push(pf); }
        var yas = simdi - (+m.t || simdi);
        if (!n || parcalar.length < n) {               // parçalar henüz tamamlanmadı
          if (yas > 6 * 3600e3) { parcalar.concat([mf]).forEach(function (p) { p.setTrashed(true); }); }
          return;
        }
        var found = findSheet_(), row = 0;
        if (found) {
          var sh = found.sheet, t = found.table, idc = findCol_(t.map, COLS.appId);
          var last = sh.getLastRow();
          if (idc && last > t.headerRow) {
            var ids = sh.getRange(t.headerRow + 1, idc, last - t.headerRow, 1).getValues();
            for (var r = 0; r < ids.length; r++) { if (String(ids[r][0]).trim() === String(m.id)) { row = t.headerRow + 1 + r; break; } }
          }
        }
        if (!row && yas < 30 * 60e3) return;           // kayıt Excel'e henüz yazılmamış: biraz bekle
        var b64 = parcalar.map(function (p) { return p.getBlob().getDataAsString(); }).join('');
        var ad = clean_(String(m.ad || 'police').replace(/\.pdf$/i, '')) + '.pdf';
        var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', ad);
        var yil = String(m.yil || '').replace(/\D/g, ''), ay = AYLAR.indexOf(m.ay) >= 0 ? m.ay : '';
        if (!yil || !ay) { var bug = tanzimYer_(''); yil = yil || bug.yil; ay = ay || bug.ay; }
        var file = getMonthFolder_(yil, ay).createFile(blob);
        if (row) {
          var lc = ensureLinkColumn_(found.sheet, found.table);
          found.sheet.getRange(row, lc).setValue(file.getUrl());
          ensureOpenFormula_(found.sheet, found.table, lc, row);
        }
        parcalar.concat([mf]).forEach(function (p) { p.setTrashed(true); });
        islenen++;
      } catch (e) { Logger.log('Kuyruk hatası ' + mf.getName() + ': ' + (e && e.message || e)); }
    });
  } finally {
    lock.releaseLock();
  }
  return islenen;
}

/* ================= DAĞINIK PDF'LERİ KLASÖRLEME (v6) ================= */

var DAGINIK_LIMIT = 250;   // tek çalıştırmada en fazla bu kadar PDF taşınır (süre sınırı için)
var BRANSLAR = ['kasko', 'trafik', 'konut', 'dask', 'tss', 'saglik', 'seyahat', 'isyeri', 'ferdi', 'hayat', 'nakliyat', 'imm', 'yangin'];

function daginikOnizle() { daginikCalistir_(false); }

function daginikKlasorle() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('Dağınık PDF\'ler – Klasörle',
    'Eşleşen PDF\'ler tanzim tarihine göre yıl/ay klasörlerine TAŞINACAK. Eşleşmeyenlere dokunulmaz. Devam edilsin mi?',
    ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  daginikCalistir_(true);
}

/** Karşılaştırma için yalnız harf/rakam: "SERMET AKKUŞ - 20 AIF 880" -> "sermetakkus20aif880" */
function sk_(v) { return nk_(v).replace(/[^a-z0-9]/g, ''); }

/** Tanzim geçerliyse onu, değilse bitiş - 1 yılı kullanır. {yil, ay, kaynak} veya null */
function satirTarih_(tanzim, bitis) {
  var t = tanzimYer_(tanzim);
  if (t.ok) return { yil: t.yil, ay: t.ay, kaynak: 'tanzim ' + t.tarih };
  var b = tanzimYer_(bitis);
  if (b.ok) return { yil: String(+b.yil - 1), ay: b.ay, kaynak: 'bitiş ' + b.tarih + ' − 1 yıl' };
  return null;
}

function tabloSatirlari_() {
  var found = findSheet_();
  if (!found) throw new Error('Poliçe Takip sayfası bulunamadı.');
  var sh = found.sheet, t = found.table, m = t.map;
  var last = sh.getLastRow();
  if (last <= t.headerRow) return [];
  var vals = sh.getRange(t.headerRow + 1, 1, last - t.headerRow, sh.getLastColumn()).getValues();
  var col = function (names) { return findCol_(m, names); };
  var c = {
    mus: t.musteriCol,
    pla: col(['Plaka']),
    pol: col(COLS.police),
    bra: col(COLS.brans),
    tan: col(COLS.tanzim),
    bit: col(['Poliçe Bitiş Tarihi', 'Bitiş Tarihi'])
  };
  var g = function (row, k) { return c[k] ? row[c[k] - 1] : ''; };
  var out = [];
  vals.forEach(function (row) {
    var mus = norm_(g(row, 'mus'));
    var mk = sk_(mus);
    if (mk.length < 5) return;
    out.push({
      musteri: mus, mk: mk,
      plaka: sk_(g(row, 'pla')), pol: sk_(g(row, 'pol')), brans: sk_(g(row, 'bra')),
      tarih: satirTarih_(g(row, 'tan'), g(row, 'bit'))
    });
  });
  return out;
}

/** Dosya adını tablo satırlarıyla eşleştirir. {hedef:{yil,ay}, musteri, not} */
function eslestir_(ad, satirlar, ipucu) {
  var fk = sk_(ad.replace(/\.pdf$/i, ''));
  var ik = sk_(ipucu || '');
  // Önce dosya adında müşteri adı aranır; bulunamazsa müşteri klasörünün adı kullanılır
  var aday = satirlar.filter(function (s) { return fk.indexOf(s.mk) >= 0; });
  if (!aday.length && ik) aday = satirlar.filter(function (s) { return s.mk === ik || ik.indexOf(s.mk) >= 0; });
  if (!aday.length) return { not: 'Tabloda bu adla müşteri bulunamadı' };
  // Birden çok müşteri adı uyuyorsa en uzun (en belirgin) adı tut
  var enUzun = Math.max.apply(null, aday.map(function (s) { return s.mk.length; }));
  aday = aday.filter(function (s) { return s.mk.length === enUzun; });
  var musteri = aday[0].musteri;
  var dar = aday.filter(function (s) {
    return (s.plaka.length >= 5 && fk.indexOf(s.plaka) >= 0) || (s.pol.length >= 5 && fk.indexOf(s.pol) >= 0);
  });
  if (!dar.length) {
    var br = BRANSLAR.filter(function (b) { return fk.indexOf(b) >= 0; });
    if (br.length) dar = aday.filter(function (s) { return br.some(function (b) { return s.brans.indexOf(b) >= 0; }); });
  }
  if (dar.length) aday = dar;
  var tarihli = aday.filter(function (s) { return s.tarih; });
  if (!tarihli.length) return { musteri: musteri, not: 'Satırda tanzim ve bitiş tarihi boş' };
  var aylar = {};
  tarihli.forEach(function (s) { aylar[s.tarih.yil + ' › ' + s.tarih.ay] = s.tarih; });
  var anahtarlar = Object.keys(aylar);
  if (anahtarlar.length > 1) return { musteri: musteri, not: 'Birden fazla poliçeye uyuyor: ' + anahtarlar.join(', ') };
  return { musteri: musteri, hedef: aylar[anahtarlar[0]], not: tarihli[0].tarih.kaynak };
}

/** Bir klasörü ve TÜM alt klasörlerini (yıl/ay dahil) kaynak listesine ekler. */
function tumAltKlasorler_(klasor, yol, kaynaklar, gorKl) {
  if (gorKl[klasor.getId()]) return;
  gorKl[klasor.getId()] = true;
  kaynaklar.push({ ad: yol, klasor: klasor, ipucu: klasor.getName() });
  var it = klasor.getFolders();
  while (it.hasNext()) {
    var k = it.next();
    if (!k.isTrashed()) tumAltKlasorler_(k, yol + ' › ' + k.getName(), kaynaklar, gorKl);
  }
}

/**
 * Taranan yerler: Drive'ım ana sayfası; ana klasörün ("Poliçe Evrakları") en üstü ve içindeki MÜŞTERİ
 * klasörleri ("ERARSLAN SİGORTA yyyy" klasörleri atlanır); bir de eski "Erarslan Sigorta - Poliçe PDF"
 * klasörünün TAMAMI (yıl/ay ve müşteri alt klasörleri dahil) — oradaki PDF'ler ana klasöre taşınır.
 * Müşteri klasöründeki PDF'lerde klasör adı da müşteri ipucu olarak kullanılır.
 */
function daginikDosyalar_() {
  var ana = getRootFolder_();
  var kaynaklar = [{ ad: 'Drive\'ım (ana sayfa)', klasor: DriveApp.getRootFolder(), ipucu: '' }];
  var gorKl = {};
  try {
    var eski = DriveApp.getFolderById(ESKI_KLASOR_ID);
    if (!eski.isTrashed() && eski.getId() !== ana.getId()) tumAltKlasorler_(eski, eski.getName(), kaynaklar, gorKl);
  } catch (e) { /* eski klasöre erişim yok */ }
  [ana].forEach(function (ana) {
    if (gorKl[ana.getId()]) return;
    gorKl[ana.getId()] = true;
    kaynaklar.push({ ad: ana.getName(), klasor: ana, ipucu: '' });
    var alt = ana.getFolders();
    while (alt.hasNext()) {
      var k = alt.next();
      var kad = k.getName();
      if (k.isTrashed() || gorKl[k.getId()] || nk_(kad).indexOf(nk_(YEAR_PREFIX)) === 0) continue;
      gorKl[k.getId()] = true;
      kaynaklar.push({ ad: ana.getName() + ' › ' + kad, klasor: k, ipucu: kad });
    }
  });
  var liste = [], gorulen = {};
  kaynaklar.forEach(function (k) {
    var it = k.klasor.getFilesByType(MimeType.PDF);
    while (it.hasNext()) {
      var f = it.next();
      if (f.isTrashed() || gorulen[f.getId()]) continue;
      gorulen[f.getId()] = true;
      liste.push({ file: f, ad: f.getName(), kaynak: k.ad, ipucu: k.ipucu });
    }
  });
  return liste;
}

function daginikCalistir_(tasi) {
  var satirlar = tabloSatirlari_();
  var dosyalar = daginikDosyalar_();
  var klasorCache = {}, sonuc = [], tasinan = 0, atlanan = 0, hata = 0;
  dosyalar.forEach(function (d) {
    var e = eslestir_(d.ad, satirlar, d.ipucu);
    var satir = { ad: d.ad, kaynak: d.kaynak, musteri: e.musteri || '', hedef: '', not: e.not || '', durum: '' };
    if (e.hedef) {
      satir.hedef = YEAR_PREFIX + e.hedef.yil + ' › ' + e.hedef.ay;
      if (!tasi) satir.durum = 'Taşınacak';
      else if (tasinan >= DAGINIK_LIMIT) satir.durum = 'Sıradaki çalıştırmada';
      else {
        try {
          var key = e.hedef.yil + '/' + e.hedef.ay;
          var hedefKlasor = klasorCache[key] || (klasorCache[key] = getMonthFolder_(e.hedef.yil, e.hedef.ay));
          d.file.moveTo(hedefKlasor);
          satir.durum = 'Taşındı';
          tasinan++;
        } catch (err) {
          satir.durum = 'Hata';
          satir.not = String(err && err.message || err);
          hata++;
        }
      }
    } else {
      satir.durum = 'Dokunulmadı';
      atlanan++;
    }
    sonuc.push(satir);
  });
  var hedefli = sonuc.filter(function (s) { return s.hedef; }).length;
  var ozet = tasi
    ? 'Taşınan: ' + tasinan + ' · Dokunulmayan: ' + atlanan + (hata ? ' · Hata: ' + hata : '')
    : 'Toplam PDF: ' + sonuc.length + ' · Taşınacak: ' + hedefli + ' · Dokunulmayacak: ' + atlanan + ' (hiçbir dosya değiştirilmedi)';
  raporGoster_(tasi ? 'Dağınık PDF\'ler – Sonuç' : 'Dağınık PDF\'ler – Önizleme', ozet, sonuc);
}

function esc_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function raporGoster_(baslik, ozet, sonuc) {
  sonuc.sort(function (a, b) { return (a.hedef ? 0 : 1) - (b.hedef ? 0 : 1) || a.hedef.localeCompare(b.hedef) || a.ad.localeCompare(b.ad); });
  var satirlar = sonuc.map(function (s) {
    var renk = s.durum === 'Hata' ? '#b3261e' : (s.hedef ? '#1b5e20' : '#8a6d00');
    return '<tr><td>' + esc_(s.ad) + '<div class="k">' + esc_(s.kaynak) + '</div></td><td>' + esc_(s.musteri) +
      '</td><td>' + esc_(s.hedef || '—') + '</td><td style="color:' + renk + '">' + esc_(s.durum) +
      '<div class="k">' + esc_(s.not) + '</div></td></tr>';
  }).join('');
  var html = '<div style="font-family:Arial;font-size:13px">' +
    '<style>table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:5px;text-align:left;vertical-align:top}' +
    'th{background:#f3f3f3;position:sticky;top:0}.k{color:#777;font-size:11px}</style>' +
    '<p><b>' + esc_(ozet) + '</b></p>' +
    (sonuc.length ? '<table><tr><th>Dosya</th><th>Müşteri</th><th>Hedef klasör</th><th>Durum</th></tr>' + satirlar + '</table>'
                  : '<p>Drive\'ım ana sayfasında, evrak klasöründe ve müşteri klasörlerinde PDF bulunamadı.</p>') +
    '</div>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(900).setHeight(560), baslik);
}

/* ======================== YARDIMCI FONKSİYONLAR ======================== */

function notify_(text) {
  Logger.log(text);
  try { SpreadsheetApp.getUi().alert(text); } catch (e) { /* arayüz yoksa günlüğe yazıldı */ }
}

function norm_(v) {
  var s = String(v === null || v === undefined ? '' : v);
  if (s.normalize) s = s.normalize('NFC');
  return s.replace(/\s+/g, ' ').trim();
}

/** Karşılaştırma anahtarı: Türkçe karakter ve büyük/küçük harf farkını yok sayar. */
function nk_(v) {
  var map = { 'ç': 'c', 'Ç': 'c', 'ğ': 'g', 'Ğ': 'g', 'ı': 'i', 'İ': 'i', 'I': 'i',
              'ö': 'o', 'Ö': 'o', 'ş': 's', 'Ş': 's', 'ü': 'u', 'Ü': 'u' };
  var s = norm_(v), out = '';
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    out += map[ch] || ch.toLowerCase();
  }
  return out.replace(/̇/g, '');
}

function letter_(col) {
  var s = '';
  while (col > 0) { var r = (col - 1) % 26; s = String.fromCharCode(65 + r) + s; col = Math.floor((col - 1) / 26); }
  return s;
}

function opt_(name, col) {
  return col ? '✔ ' + name + ' sütunu: ' + letter_(col) : 'ℹ ' + name + ' başlığı yok (zorunlu değil).';
}

function findCol_(map, names) {
  for (var i = 0; i < names.length; i++) {
    var c = map[nk_(names[i])];
    if (c) return c;
  }
  return 0;
}

function findPrefix_(map, prefix) {
  var best = 0;
  for (var k in map) { if (k.indexOf(prefix) === 0 && (!best || map[k] < best)) best = map[k]; }
  return best;
}

/** İlk 5 satırda müşteri başlığını arar; {headerRow, map, musteriCol} döner. */
function getTable_(sh) {
  var lastCol = sh.getLastColumn(), lastRow = sh.getLastRow();
  if (lastCol < 1 || lastRow < 1) return null;
  var vals = sh.getRange(1, 1, Math.min(5, lastRow), lastCol).getValues();
  for (var r = 0; r < vals.length; r++) {
    var map = {};
    for (var c = 0; c < vals[r].length; c++) {
      var key = nk_(vals[r][c]);
      if (key && !map[key]) map[key] = c + 1;
    }
    var mc = findCol_(map, COLS.musteri) || findPrefix_(map, 'musteri');
    if (mc) return { headerRow: r + 1, map: map, musteriCol: mc };
  }
  return null;
}

function hasMarkers_(map) {
  for (var i = 0; i < POLICY_MARKERS.length; i++) if (map[nk_(POLICY_MARKERS[i])]) return true;
  return false;
}

/**
 * Poliçe Takip sayfasını bulur. Önce adına göre; olmazsa poliçe başlıkları (Poliçe Bitiş Tarihi,
 * Takip Hakkında...) olan sayfaya göre. "Müşteri Listesi" gibi sayfalar bu başlıklara sahip olmadığı için seçilmez.
 */
function findSheet_() {
  var ss = SpreadsheetApp.getActive();
  var all = ss.getSheets(), active = ss.getActiveSheet(), want = nk_(SHEET_NAME);
  var byMarker = null;
  for (var i = 0; i < all.length; i++) {
    var t = getTable_(all[i]);
    if (!t) continue;
    if (nk_(all[i].getName()) === want) return { sheet: all[i], table: t };
    if (hasMarkers_(t.map) && (!byMarker || all[i].getSheetId() === active.getSheetId())) {
      byMarker = { sheet: all[i], table: t };
    }
  }
  return byMarker;
}

/**
 * Tanzim hücresini {yil:"2026", ay:"KASIM", tarih:"2026-11-20", ok:true} yapar.
 * Tarih hücresi, "20.11.2026", "20/11/2026" ve "2026-11-20" biçimleri okunur; okunamazsa bugün kullanılır (ok:false).
 */
function tanzimYer_(v) {
  var y = 0, mo = 0, d = 0, m;
  if (v instanceof Date && !isNaN(v.getTime())) {
    var s = Utilities.formatDate(v, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd').split('-');
    y = +s[0]; mo = +s[1]; d = +s[2];
  } else {
    var t = norm_(v);
    if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = t.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})/))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  }
  var ok = y > 1990 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
  if (!ok) {
    var n = Utilities.formatDate(new Date(), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd').split('-');
    y = +n[0]; mo = +n[1]; d = +n[2];
  }
  var p = function (x) { return (x < 10 ? '0' : '') + x; };
  return { yil: String(y), ay: AYLAR[mo - 1], tarih: y + '-' + p(mo) + '-' + p(d), ok: ok };
}

function getRowInfo_(row) {
  var ss = SpreadsheetApp.getActive();
  var found = findSheet_();
  if (!found) {
    var names = ss.getSheets().map(function (s) { return s.getName(); }).join(', ');
    return { error: 'Poliçe Takip sayfası bulunamadı (1. satırda “Müşteri Ad Soyad / Ünvan” ve “Poliçe Bitiş Tarihi” gibi başlıklar olmalı). Sayfalar: ' + names };
  }
  var sh = found.sheet, t = found.table;
  if (!row) {
    var active = ss.getActiveSheet();
    if (active.getSheetId() !== sh.getSheetId()) {
      return { error: 'Şu an “' + active.getName() + '” sayfasındasınız. PDF yüklemek için “' + sh.getName() +
        '” sayfasına geçip müşterinin satırında herhangi bir hücreyi (PDF sütunu dahil) seçin.' };
    }
    var rng = ss.getActiveRange();
    if (!rng) return { error: 'Önce müşterinin satırında bir hücre seçin.' };
    row = rng.getRow();
  }
  if (row <= t.headerRow) return { error: 'Başlık satırı yerine bir müşteri satırı seçin.' };

  var m = t.map;
  var musteri = norm_(sh.getRange(row, t.musteriCol).getValue());
  if (!musteri) return { error: 'Seçili satırda (' + row + ') müşteri adı boş. Önce müşteri adını girin veya müşterinin dolu olduğu satırı seçin.' };
  var kc = findCol_(m, COLS.kayit), pc = findCol_(m, COLS.police), bc = findCol_(m, COLS.brans), tc = findCol_(m, COLS.tanzim);
  var yer = tanzimYer_(tc ? sh.getRange(row, tc).getValue() : '');
  return {
    row: row,
    musteri: musteri,
    kayit: kc ? norm_(sh.getRange(row, kc).getDisplayValue()) : '',
    police: pc ? norm_(sh.getRange(row, pc).getDisplayValue()) : '',
    brans: bc ? norm_(sh.getRange(row, bc).getDisplayValue()) : '',
    yil: yer.yil,
    ay: yer.ay,
    tarih: yer.tarih,
    tanzimOk: yer.ok
  };
}

/** Drive link sütununu bulur; yoksa başlık satırının sonuna ekler. */
function ensureLinkColumn_(sh, t) {
  var c = findCol_(t.map, COLS.link);
  if (c) return c;
  return addHeader_(sh, t, LINK_HEADER, 0);
}

/** "PDF Aç" sütununda bu satır için formül yoksa ekler (varsa dokunmaz). */
function ensureOpenFormula_(sh, t, linkCol, row) {
  var oc = findCol_(t.map, COLS.open);
  if (!oc) {
    var nextHeader = norm_(sh.getRange(t.headerRow, linkCol + 1).getValue());
    if (nextHeader) return;                           // yanındaki sütun başka bir şey: karışma
    oc = addHeader_(sh, t, OPEN_HEADER, linkCol);     // link sütununun hemen yanına
  }
  var cell = sh.getRange(row, oc);
  if (cell.getFormula() || norm_(cell.getValue()) !== '') return;
  var a1 = sh.getRange(row, linkCol).getA1Notation();
  // Türkçe (tr_TR) gibi ondalık virgüllü dillerde formül ayırıcısı ";" olmalı; yoksa hücre #ERROR! verir
  var loc = String(SpreadsheetApp.getActive().getSpreadsheetLocale() || '');
  var sep = /^(en|ja|zh|ko|th|he|iw|ms|fil)/i.test(loc) ? ',' : ';';
  cell.setFormula('=IF(TRIM(' + a1 + ')=""' + sep + '""' + sep + 'HYPERLINK(TRIM(' + a1 + ')' + sep + '"' + OPEN_LABEL + '"))');
}

function addHeader_(sh, t, title, afterCol) {
  var last = 0;
  for (var k in t.map) { if (t.map[k] > last) last = t.map[k]; }
  var col = afterCol ? afterCol + 1 : last + 1;
  if (col > sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
  if (col > 1) {
    sh.getRange(t.headerRow, col - 1).copyTo(sh.getRange(t.headerRow, col), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  }
  sh.getRange(t.headerRow, col).setValue(title);
  t.map[nk_(title)] = col;
  return col;
}

function getRootFolder_() {
  var props = PropertiesService.getDocumentProperties();
  try {
    var sabit = DriveApp.getFolderById(ANA_KLASOR_ID);
    if (!sabit.isTrashed()) return sabit;
  } catch (e) { /* bulunamazsa ada göre aranır */ }
  var id = props.getProperty('ROOT_FOLDER_ID');
  if (id === ESKI_KLASOR_ID) id = null;   // önceki sürüm eski klasörü kaydetmiş olabilir: yok say
  if (id) {
    try {
      var f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) { /* silinmiş olabilir; aşağıda yeniden bulunur/oluşturulur */ }
  }
  var folder = null, it = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  while (it.hasNext()) {
    var c = it.next();
    if (!c.isTrashed()) { folder = c; break; }
  }
  if (!folder) folder = DriveApp.createFolder(ROOT_FOLDER_NAME);
  props.setProperty('ROOT_FOLDER_ID', folder.getId());
  return folder;
}

/** parent içinde adı tutan (çöpte olmayan) klasörü döner; yoksa açar. */
function subFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) return f;
  }
  return parent.createFolder(name);
}

/** <ana klasör> / ERARSLAN SİGORTA <yıl> / <AY> ; aynı anda iki yükleme çift klasör açmasın diye kilitli. */
function getMonthFolder_(yil, ay) {
  var lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    return subFolder_(subFolder_(getRootFolder_(), YEAR_PREFIX + yil), ay);
  } finally {
    lock.releaseLock();
  }
}

/** Drive'ın sorun çıkarabileceği / \ : * ? " < > | işaretleri boşluğa çevrilir (uygulamayla aynı kural). */
function clean_(s) {
  return String(s).replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 150);
}

/* ============================ POP-UP HTML ============================ */

function dialogHtml_(info) {
  var json = JSON.stringify(info)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return DIALOG_HTML_
    .replace('/*__INFO__*/null', function () { return json; })
    .replace(/__MAXMB__/g, String(MAX_MB));
}

var DIALOG_HTML_ = [
'<!DOCTYPE html>',
'<html><head><base target="_top"><meta charset="utf-8">',
'<style>',
'body{font-family:Arial,sans-serif;font-size:14px;color:#1f2937;margin:0;padding:16px}',
'.box{background:#f1f5f9;border-left:4px solid #17365d;padding:10px 12px;border-radius:4px;margin-bottom:14px}',
'.box b{display:block;font-size:15px}',
'.box span{color:#64748b;font-size:12px;display:block}',
'.box span.warn{color:#b45309}',
'input[type=file]{width:100%;margin-bottom:8px}',
'.hint{color:#64748b;font-size:12px;margin-bottom:12px}',
'button{padding:9px 18px;border:0;border-radius:4px;font-size:14px;cursor:pointer;background:#17365d;color:#fff}',
'button:disabled{background:#9aa8ba;cursor:default}',
'button.sec{background:#e2e8f0;color:#1f2937;margin-left:6px}',
'#msg{margin:10px 0;min-height:20px;font-size:13px}',
'.ok{color:#15803d}.err{color:#b91c1c}',
'</style></head><body>',
'<div class="box"><b id="who"></b><span id="sub"></span><span id="dir"></span></div>',
'<input type="file" id="f" accept="application/pdf,.pdf">',
'<div class="hint">Yalnızca PDF, en fazla __MAXMB__ MB.</div>',
'<div id="msg"></div>',
'<button id="go" disabled>Drive\'a Yükle</button>',
'<button class="sec" id="close">Kapat</button>',
'<script>',
'var INFO = /*__INFO__*/null;',
'var MAX = __MAXMB__ * 1024 * 1024;',
'var f = document.getElementById("f");',
'var go = document.getElementById("go");',
'var msg = document.getElementById("msg");',
'document.getElementById("who").textContent = INFO.musteri;',
'document.getElementById("sub").textContent = "Satır " + INFO.row + (INFO.kayit ? " • " + INFO.kayit : "") + (INFO.police ? " • Poliçe No: " + INFO.police : (INFO.brans ? " • " + INFO.brans : ""));',
'var dir = document.getElementById("dir");',
'dir.textContent = "Klasör: ERARSLAN SİGORTA " + INFO.yil + " › " + INFO.ay + (INFO.tanzimOk ? "" : " (tanzim tarihi boş, bugünün ayı)");',
'if (!INFO.tanzimOk) dir.className = "warn";',
'document.getElementById("close").onclick = function () { google.script.host.close(); };',
'function show(t, c) { msg.textContent = t; msg.className = c || ""; }',
'function isPdf(n) { return String(n).toLowerCase().slice(-4) === ".pdf"; }',
'f.onchange = function () {',
'  var file = f.files[0];',
'  go.disabled = true;',
'  if (!file) { show(""); return; }',
'  if (!isPdf(file.name)) { show("Lütfen bir PDF dosyası seçin.", "err"); return; }',
'  if (file.size > MAX) { show("Dosya __MAXMB__ MB sınırını aşıyor.", "err"); return; }',
'  show(file.name + " (" + (file.size / 1048576).toFixed(2) + " MB)");',
'  go.disabled = false;',
'};',
'go.onclick = function () {',
'  var file = f.files[0];',
'  if (!file) return;',
'  go.disabled = true; f.disabled = true;',
'  show("Yükleniyor… lütfen bekleyin.");',
'  var reader = new FileReader();',
'  reader.onerror = function () { fail({ message: "Dosya okunamadı." }); };',
'  reader.onload = function () {',
'    var b64 = String(reader.result).split(",")[1];',
'    google.script.run.withSuccessHandler(done).withFailureHandler(fail).uploadPdf(INFO.row, INFO.musteri, file.name, b64);',
'  };',
'  reader.readAsDataURL(file);',
'};',
'function done(res) {',
'  show("✔ Yüklendi: " + res.label + ". Link satıra yazıldı.", "ok");',
'  setTimeout(function () { google.script.host.close(); }, 1800);',
'}',
'function fail(err) {',
'  show("Hata: " + (err && err.message ? err.message : err), "err");',
'  go.disabled = false; f.disabled = false;',
'}',
'</script></body></html>'
].join('\n');

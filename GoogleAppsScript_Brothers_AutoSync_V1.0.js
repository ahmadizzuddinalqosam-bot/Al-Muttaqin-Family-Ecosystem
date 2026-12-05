/**
 * ============================================================================
 * GOOGLE APPS SCRIPT — AL MUTTAQIN BROTHERS AUTO-SYNC V1.0
 * ============================================================================
 * Induk: Majelis Ta'lim Al Muttaqin (Pilar 02 — Al Muttaqin Brothers)
 * Spreadsheet: CMS_Master_Al_Muttaqin_Brothers_V1
 * Sheet ID: 1cp9tgLXyhuHk_L3p82vC_0m0Zdg072BgcRnQbOOPOts
 * Folder Root Drive: 1pNyAlZBbo8-oV3TlypCVU0AW5tNdZ86J
 * Folder Buku Drive: 1elo582j4_Ni3akEAVRW--av39Vbkjn9g
 *
 * Fitur:
 * 1. Web App JSON/JSONP API untuk seluruh 8 tab CMS Brothers.
 * 2. Auto-Sync Google Drive (PDF & Cover MAM-BRO-* + Galeri) dengan
 *    perisai Anti-Mismatch (menolak aset Sisters/Mothers/Fathers/Kids).
 * 3. Otomatis mengatur izin publik (ANYONE_WITH_LINK / VIEW) untuk file
 *    yang tersinkronisasi agar langsung tampil di portal web.
 * ============================================================================
 */

var BROTHERS_CONFIG = {
  ROOT_FOLDER_ID: '1pNyAlZBbo8-oV3TlypCVU0AW5tNdZ86J',
  BOOKS_FOLDER_ID: '1elo582j4_Ni3akEAVRW--av39Vbkjn9g',
  EXCLUDE_KEYWORDS: ['sisters', 'mam-sis', 'mothers', 'ummahat', 'mam-umm', 'fathers', 'rijalul', 'mam-rm', 'kids', 'mam-i-']
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⚡ Auto-Sync Brothers')
    .addItem('🔄 Sinkronisasi Drive Sekarang (PDF & Gambar)', 'sinkronOtomatisDriveBrothers')
    .addItem('⏰ Pasang Trigger Otomatis Tiap 1 Jam', 'pasangTriggerOtomatisBrothers')
    .addItem('🧪 Tes Output JSON API', 'tesOutputJsonBrothers')
    .addToUi();
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var payload = {
    status: 'ok',
    portal: 'Al Muttaqin Brothers',
    version: 'v1.0',
    updatedAt: new Date().toISOString(),
    profil: bacaProfilKeyValue_(ss.getSheetByName('PROFIL_BROTHERS')),
    program: bacaSheetObjek_(ss.getSheetByName('PROGRAM_5')),
    jadwal: bacaSheetObjek_(ss.getSheetByName('JADWAL_KEGIATAN')),
    buku: bacaSheetObjek_(ss.getSheetByName('KATALOG_BUKU')),
    merch: bacaSheetObjek_(ss.getSheetByName('MERCH_BROTHERS')),
    galeri: bacaSheetObjek_(ss.getSheetByName('GALERI_POSTER')),
    tier: bacaSheetObjek_(ss.getSheetByName('TIER_PERSONA')),
    tracker: bacaSheetObjek_(ss.getSheetByName('TRACKER_BROTHERS')).filter(function (row) {
      return String(row.KODE || '').toUpperCase() !== 'TOTAL';
    })
  };

  var jsonText = JSON.stringify(payload);
  var callback = e && e.parameter && e.parameter.callback ? String(e.parameter.callback).replace(/[^a-zA-Z0-9_$.]/g, '') : '';
  if (callback) {
    return ContentService.createTextOutput(callback + '(' + jsonText + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonText)
    .setMimeType(ContentService.MimeType.JSON);
}

function bacaProfilKeyValue_(sheet) {
  var obj = {};
  if (!sheet) return obj;
  var vals = sheet.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    var k = String(vals[i][0] || '').trim();
    var v = String(vals[i][1] || '').trim();
    if (k) obj[k] = v;
  }
  return obj;
}

function bacaSheetObjek_(sheet) {
  if (!sheet) return [];
  var vals = sheet.getDataRange().getValues();
  if (vals.length < 2) return [];
  var headers = vals[0].map(function (h) { return String(h || '').trim(); });
  var rows = [];
  for (var r = 1; r < vals.length; r++) {
    var rowObj = {};
    var hasAny = false;
    for (var c = 0; c < headers.length; c++) {
      var key = headers[c];
      if (!key) continue;
      var val = vals[r][c];
      if (val !== '' && val !== null && val !== undefined) hasAny = true;
      rowObj[key] = val instanceof Date ? Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd') : String(val || '').trim();
    }
    if (hasAny) rows.push(rowObj);
  }
  return rows;
}

function sinkronOtomatisDriveBrothers() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetBuku = ss.getSheetByName('KATALOG_BUKU');
  if (!sheetBuku) return;

  var allFiles = [];
  kumpulkanFileRekursif_(BROTHERS_CONFIG.ROOT_FOLDER_ID, allFiles);

  var data = sheetBuku.getDataRange().getValues();
  var headers = data[0].map(function (h) { return String(h || '').trim(); });
  var idxKode = headers.indexOf('KODE_SERI');
  var idxStatus = headers.indexOf('STATUS');
  var idxPdf = headers.indexOf('LINK_PDF_DRIVE');
  var idxCover = headers.indexOf('LINK_COVER_DRIVE');
  if (idxKode === -1) return;

  var updatedCount = 0;
  for (var r = 1; r < data.length; r++) {
    var kode = String(data[r][idxKode] || '').trim().toLowerCase();
    if (!kode) continue;

    var bestPdf = null;
    var bestCover = null;
    for (var i = 0; i < allFiles.length; i++) {
      var f = allFiles[i];
      var nameLower = f.name.toLowerCase();
      if (adalahMismatch_(nameLower)) continue;
      if (nameLower.indexOf(kode) === -1) continue;

      if (f.mime === 'application/pdf' || nameLower.endsWith('.pdf')) {
        if (!bestPdf || f.updated > bestPdf.updated) bestPdf = f;
      } else if (f.mime.indexOf('image/') === 0) {
        if (!bestCover || f.updated > bestCover.updated) bestCover = f;
      }
    }

    if (bestPdf && idxPdf !== -1 && !String(data[r][idxPdf] || '').trim()) {
      pastikanPublik_(bestPdf.file);
      sheetBuku.getRange(r + 1, idxPdf + 1).setValue(bestPdf.url);
      if (idxStatus !== -1 && String(data[r][idxStatus] || '').toUpperCase() === 'ROADMAP') {
        sheetBuku.getRange(r + 1, idxStatus + 1).setValue('SELESAI');
      }
      updatedCount++;
    }
    if (bestCover && idxCover !== -1 && !String(data[r][idxCover] || '').trim()) {
      pastikanPublik_(bestCover.file);
      sheetBuku.getRange(r + 1, idxCover + 1).setValue(bestCover.url);
      updatedCount++;
    }
  }

  Logger.log('Auto-Sync Brothers selesai. Total pembaruan sel: ' + updatedCount);
}

function adalahMismatch_(nameLower) {
  for (var i = 0; i < BROTHERS_CONFIG.EXCLUDE_KEYWORDS.length; i++) {
    if (nameLower.indexOf(BROTHERS_CONFIG.EXCLUDE_KEYWORDS[i]) !== -1) return true;
  }
  return false;
}

function kumpulkanFileRekursif_(folderId, outArr) {
  try {
    var folder = DriveApp.getFolderById(folderId);
    var files = folder.getFiles();
    while (files.hasNext()) {
      var f = files.next();
      outArr.push({
        file: f,
        id: f.getId(),
        name: f.getName(),
        mime: f.getMimeType(),
        url: 'https://drive.google.com/file/d/' + f.getId() + '/view?usp=drivesdk',
        updated: f.getLastUpdated().getTime()
      });
    }
    var subs = folder.getFolders();
    while (subs.hasNext()) {
      kumpulkanFileRekursif_(subs.next().getId(), outArr);
    }
  } catch (err) {
    Logger.log('Skip folder ' + folderId + ': ' + err);
  }
}

function pastikanPublik_(file) {
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    Logger.log('Gagal set sharing publik: ' + e);
  }
}

function pasangTriggerOtomatisBrothers() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'sinkronOtomatisDriveBrothers') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('sinkronOtomatisDriveBrothers').timeBased().everyHours(1).create();
  SpreadsheetApp.getUi().alert('Trigger Auto-Sync Al Muttaqin Brothers (tiap 1 jam) berhasil dipasang!');
}

function tesOutputJsonBrothers() {
  var res = doGet({});
  Logger.log(res.getContent().substring(0, 1500));
  SpreadsheetApp.getUi().alert('Tes JSON API berhasil! Lihat log untuk detail payload.');
}

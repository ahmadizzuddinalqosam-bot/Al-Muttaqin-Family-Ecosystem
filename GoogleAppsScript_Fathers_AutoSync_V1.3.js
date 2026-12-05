/**
 * ============================================================================
 * AL MUTTAQIN FATHERS (RIJALUL MUTTAQIN) — AUTO-SYNC ENGINE V1.1
 * ============================================================================
 * Pembaruan V1.1:
 *   - Mendukung 8 tab CMS: PROFIL_FATHERS, PROGRAM_5, JADWAL_SIKLUS,
 *     JADWAL_IMAM, KATALOG_BUKU (+LINK_PDF), MERCH_QAWWAM, GALERI_POSTER,
 *     dan TRACKER_QAWWAM.
 *   - Regex pemindai folder diperluas menangkap "Al Muttaqin Father's Poster"
 *     (dengan apostrof) & tidak memblokir file poster resmi.
 *   - Otomatis membuka izin publik (Anyone with link - Viewer) untuk semua
 *     tautan gambar & PDF buku A5 yang terdaftar di tab CMS.
 */

const MASTER_PETA_DEFAULT_QUERY = "Master Peta Google Drive";
const MASTER_PETA_TAB_HINT      = "MASTER PETA DRIVE";
const MAX_AUDIT_LOG_ROWS        = 400;

const BANNED_FILENAME_REGEX = /(arsip_|_arsip|trash|sampah|^img_\d|^wa0|screenshot|screen_shot|booklet_cetak|booklet_sidu|isi_buku|backcover|punggung|acuan_bentang|bentang|simulasi_|kolase|collage)/i;
const PDF_EXT_REGEX         = /\.pdf$/i;
const BANNED_PATH_REGEX     = /(arsip|trash|sampah|mentahan_gagal)/i;
const IMAGE_EXT_REGEX       = /\.(webp|png|jpg|jpeg|jfif)$/i;
const FATHERS_MATCH_REGEX   = /(father'?s|rijalul|mam[\s_-]*fth|mam[\s_-]*rm)/i;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Al Muttaqin Fathers Sync v1.3")
    .addItem("1. Sinkronisasi Fathers dari Master Peta Sekarang", "analyzeAndSyncFathersFromMasterPeta")
    .addItem("2. Aktifkan Auto-Sync Otomatis (Tiap 1 Jam)", "setupHourlyFathersTrigger")
    .addItem("3. Hentikan Jadwal Otomatis", "removeAllFathersTriggers")
    .addSeparator()
    .addItem("4. Atur / Ganti URL Master Peta Drive", "promptSetMasterPetaUrl")
    .addItem("5. Cek Status & Diagnosa Koneksi", "showSyncDiagnostics")
    .addToUi();
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const props = PropertiesService.getScriptProperties();
    const payload = {
      ok: true,
      version: "2.3-fathers",
      updatedAt: new Date().toISOString(),
      syncMeta: {
        lastDriveSync: props.getProperty("LAST_FTH_SYNC_ISO") || "",
        lastDriveSummary: props.getProperty("LAST_FTH_SYNC_SUMMARY") || "",
        masterPetaConnected: !!props.getProperty("MASTER_PETA_ID")
      },
      profil:     readTabAsObjects_(ss, "PROFIL_FATHERS"),
      program:    readTabAsObjects_(ss, "PROGRAM_5"),
      jadwal:     readTabAsObjects_(ss, "JADWAL_SIKLUS"),
      jadwalImam: readTabAsObjects_(ss, "JADWAL_IMAM"),
      buku:       readTabAsObjects_(ss, "KATALOG_BUKU"),
      merch:      readTabAsObjects_(ss, "MERCH_QAWWAM"),
      galeri:     readTabAsObjects_(ss, "GALERI_POSTER"),
      tracker:    readTabAsObjects_(ss, "TRACKER_QAWWAM")
    };
    return ContentService
      .createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, version: "2.3-fathers", error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function readTabAsObjects_(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const headers = values[0].map(h => String(h).trim());
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(cell => String(cell).trim() === "")) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = String(row[idx] || "").trim();
    });
    if (obj.AKTIF && ["TIDAK", "FALSE", "0", "NO"].indexOf(obj.AKTIF.toUpperCase()) !== -1) {
      continue;
    }
    rows.push(obj);
  }
  return rows;
}

function analyzeAndSyncFathersFromMasterPeta() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();

  const masterId = resolveMasterPetaId_(props);
  if (!masterId) {
    const msg = "File 'Master Peta Google Drive' belum ditemukan otomatis. Klik menu 'Al Muttaqin Fathers Sync v1.3' -> '4. Atur / Ganti URL Master Peta Drive'.";
    safeAlert_(msg);
    throw new Error(msg);
  }

  const masterSs = SpreadsheetApp.openById(masterId);
  const masterSheet = findMasterPetaTab_(masterSs);
  if (!masterSheet) throw new Error("Tab 'MASTER PETA DRIVE' tidak ditemukan.");

  const range = masterSheet.getDataRange();
  const rawValues  = range.getValues();
  const dispValues = range.getDisplayValues();
  const richValues = range.getRichTextValues();
  if (dispValues.length < 2) return;

  const col = detectMasterPetaColumns_(dispValues[0]);
  if (col.name === -1) throw new Error("Kolom nama file tidak ditemukan di Master Peta.");

  const fthImages = [];
  const pdfPool = [];
  for (let r = 1; r < dispValues.length; r++) {
    const rowDisp = dispValues[r];
    const rowRaw  = rawValues[r];
    const rowRich = richValues[r];

    const pilarRaw = col.pilar  !== -1 ? String(rowDisp[col.pilar]  || "").trim() : "";
    const tipe     = col.tipe   !== -1 ? String(rowDisp[col.tipe]   || "").trim() : "";
    const name     = String(rowDisp[col.name] || "").trim();
    const path     = col.path   !== -1 ? String(rowDisp[col.path]   || "").trim() : "";
    const status   = col.status !== -1 ? String(rowDisp[col.status] || "").trim() : "Aktif";

    if (!name) continue;
    if (status && /arsip|trash|sampah|hapus|nonaktif/i.test(status)) continue;

    const isImage = /gambar|image|foto|png|jpg|webp|jfif/i.test(tipe) || IMAGE_EXT_REGEX.test(name);
    const isPdf   = /pdf/i.test(tipe) || PDF_EXT_REGEX.test(name);
    if (!isImage && !isPdf) continue;
    if (BANNED_PATH_REGEX.test(path)) continue;
    if (isImage && BANNED_FILENAME_REGEX.test(name)) continue;
    if (isPdf && /(arsip_|_arsip|trash|sampah|booklet_cetak|booklet_sidu|poster_)/i.test(name)) continue;
    if (!FATHERS_MATCH_REGEX.test(pilarRaw + " " + path + " " + name)) continue;

    const url = extractRowUrl_(rowDisp, rowRich, col);
    const fileId = extractDriveFileId_(url);
    if (!fileId) continue;

    const modDateObj = col.updated !== -1 ? parseFlexibleDate_(rowRaw[col.updated], rowDisp[col.updated]) : new Date(0);
    const entryObj = {
      name: name,
      path: path,
      fileId: fileId,
      driveUrl: "https://drive.google.com/file/d/" + fileId + "/view",
      modMs: modDateObj ? modDateObj.getTime() : 0,
      modDisp: col.updated !== -1 ? String(rowDisp[col.updated] || "") : ""
    };
    if (isPdf) pdfPool.push(entryObj);
    else fthImages.push(entryObj);
  }

  fthImages.sort((a, b) => b.modMs - a.modMs);
  pdfPool.sort((a, b) => b.modMs - a.modMs);

  ensurePublicLinksInTabs_(ss, ["KATALOG_BUKU", "MERCH_QAWWAM", "GALERI_POSTER"]);

  const auditLogs = [];
  const s1 = syncTabImagesByKeyword_(ss, "KATALOG_BUKU",  fthImages, auditLogs);
  const s2 = syncTabImagesByKeyword_(ss, "MERCH_QAWWAM",  fthImages, auditLogs);
  const s3 = syncTabImagesByKeyword_(ss, "GALERI_POSTER", fthImages, auditLogs);
  const sPdf = syncTabPdfsByKeyword_(ss, "KATALOG_BUKU", pdfPool, auditLogs);

  if (auditLogs.length > 0) writeAuditLogs_(ss, auditLogs);

  const totalUpd = s1.updated + s2.updated + s3.updated;
  const totalLck = s1.locked + s2.locked + s3.locked;
  const summary =
    "Scan " + fthImages.length + " gambar Fathers | Diperbarui: " + totalUpd +
    " (Buku:" + s1.updated + ", PDF:" + sPdf.updated + ", Merch:" + s2.updated + ", Galeri:" + s3.updated +
    " | Terkunci:" + totalLck + ").";

  props.setProperty("LAST_FTH_SYNC_ISO", new Date().toISOString());
  props.setProperty("LAST_FTH_SYNC_SUMMARY", summary);
  Logger.log(summary);

  safeAlert_("Sinkronisasi Al Muttaqin Fathers v1.2 Selesai!\n\n" + summary + "\n\nSemua link gambar & PDF di Google Drive telah dibuka akses publiknya.");
}

function syncTabImagesByKeyword_(ss, tabName, pool, auditLogs) {
  const sheet = ss.getSheetByName(tabName);
  const stats = { updated: 0, locked: 0 };
  if (!sheet || !pool.length) return stats;

  const data = sheet.getDataRange().getDisplayValues();
  if (data.length < 2) return stats;
  const headers = data[0].map(h => String(h).trim());
  const idx = {};
  headers.forEach((h, i) => { idx[h] = i; });
  if (idx["GAMBAR_URL"] === undefined || idx["KATA_KUNCI_SYNC"] === undefined) return stats;

  for (let r = 1; r < data.length; r++) {
    const lock = idx["KUNCI_MANUAL"] !== undefined ? String(data[r][idx["KUNCI_MANUAL"]] || "").trim() : "";
    if (/^(YA|TRUE|1|YES)$/i.test(lock)) { stats.locked++; continue; }

    const kw = String(data[r][idx["KATA_KUNCI_SYNC"]] || "").trim().toLowerCase();
    if (!kw) continue;

    const isMerchTab = /^MERCH_/i.test(tabName);
    const match = pool.find(item => {
      const hay = (item.name + " " + item.path).toLowerCase();
      if (isMerchTab && /(blueprint|template_poster|template_buku|cover_buku|poster_buku|poster_perilisan|anak_3d|simulasi_|katalog_merchandise)/i.test(hay)) return false;
      return hay.indexOf(kw) !== -1;
    });
    if (!match) continue;

    const curId = extractDriveFileId_(data[r][idx["GAMBAR_URL"]]);
    if (curId && curId === match.fileId) {
      ensurePublicViewerAccess_(match.fileId);
      continue;
    }

    const perm = ensurePublicViewerAccess_(match.fileId);
    sheet.getRange(r + 1, idx["GAMBAR_URL"] + 1).setValue(match.driveUrl);
    if (idx["STATUS_VISUAL"] !== undefined && !/(blueprint|template)/i.test(match.name)) {
      sheet.getRange(r + 1, idx["STATUS_VISUAL"] + 1).setValue("FINAL");
    }
    stats.updated++;
    auditLogs.push([new Date(), tabName, kw, match.name, match.modDisp, "DIPERBARUI", perm, match.driveUrl]);
  }
  return stats;
}


function syncTabPdfsByKeyword_(ss, tabName, pdfPool, auditLogs) {
  const sheet = ss.getSheetByName(tabName);
  const stats = { updated: 0, locked: 0 };
  if (!sheet || !pdfPool.length) return stats;

  const data = sheet.getDataRange().getDisplayValues();
  if (data.length < 2) return stats;
  const headers = data[0].map(h => String(h).trim());
  const idx = {};
  headers.forEach((h, i) => { idx[h] = i; });
  if (idx["LINK_PDF"] === undefined || idx["KATA_KUNCI_SYNC"] === undefined) return stats;

  for (let r = 1; r < data.length; r++) {
    const lock = idx["KUNCI_MANUAL"] !== undefined ? String(data[r][idx["KUNCI_MANUAL"]] || "").trim() : "";
    if (/^(YA|TRUE|1|YES)$/i.test(lock)) { stats.locked++; continue; }

    const kw = String(data[r][idx["KATA_KUNCI_SYNC"]] || "").trim().toLowerCase();
    const kode = idx["KODE"] !== undefined ? String(data[r][idx["KODE"]] || "").trim().toLowerCase() : "";
    if (!kw && !kode) continue;

    const kwNorm = kw.replace(/[\s_-]+/g, "");
    const kodeNorm = kode.replace(/[\s_-]+/g, "");
    const match = pdfPool.find(item => {
      const hay = (item.name + " " + item.path).toLowerCase();
      const hayNorm = hay.replace(/[\s_-]+/g, "");
      return (kw && (hay.indexOf(kw) !== -1 || hayNorm.indexOf(kwNorm) !== -1)) ||
             (kode && (hay.indexOf(kode) !== -1 || hayNorm.indexOf(kodeNorm) !== -1));
    });
    if (!match) continue;

    const curId = extractDriveFileId_(data[r][idx["LINK_PDF"]]);
    if (curId && curId === match.fileId) {
      ensurePublicViewerAccess_(match.fileId);
      continue;
    }

    const perm = ensurePublicViewerAccess_(match.fileId);
    sheet.getRange(r + 1, idx["LINK_PDF"] + 1).setValue(match.driveUrl);
    stats.updated++;
    auditLogs.push([new Date(), tabName + "_PDF", kw || kode, match.name, match.modDisp, "PDF_DIPERBARUI", perm, match.driveUrl]);
  }
  return stats;
}

function ensurePublicLinksInTabs_(ss, tabNames) {
  (tabNames || []).forEach(tabName => {
    const sh = ss.getSheetByName(tabName);
    if (!sh) return;
    const vals = sh.getDataRange().getDisplayValues();
    for (let r = 1; r < vals.length; r++) {
      for (let c = 0; c < vals[r].length; c++) {
        const cellVal = String(vals[r][c] || "").trim();
        if (/drive\.google\.com/i.test(cellVal)) {
          const fid = extractDriveFileId_(cellVal);
          if (fid) ensurePublicViewerAccess_(fid);
        }
      }
    }
  });
}

function resolveMasterPetaId_(props) {
  const saved = props.getProperty("MASTER_PETA_ID");
  if (saved) {
    try { SpreadsheetApp.openById(saved); return saved; } catch (e) {}
  }
  const queries = [
    "title contains '" + MASTER_PETA_DEFAULT_QUERY + "' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false",
    "title contains 'Master Peta' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false"
  ];
  for (let i = 0; i < queries.length; i++) {
    const it = DriveApp.searchFiles(queries[i]);
    if (it.hasNext()) {
      const f = it.next();
      props.setProperty("MASTER_PETA_ID", f.getId());
      return f.getId();
    }
  }
  return null;
}

function findMasterPetaTab_(masterSs) {
  const exact = masterSs.getSheetByName(MASTER_PETA_TAB_HINT);
  if (exact) return exact;
  const sheets = masterSs.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (/master\s*peta/i.test(sheets[i].getName())) return sheets[i];
  }
  return sheets.length > 0 ? sheets[0] : null;
}

function detectMasterPetaColumns_(headerRow) {
  const col = { pilar: -1, tipe: -1, name: -1, path: -1, status: -1, updated: -1, url: -1 };
  headerRow.forEach((h, i) => {
    const s = String(h || "").trim();
    if (col.pilar === -1 && /pilar/i.test(s)) col.pilar = i;
    else if (col.tipe === -1 && /^(tipe|jenis)/i.test(s)) col.tipe = i;
    else if (col.name === -1 && /nama\s*folder|nama\s*dokumen|nama\s*file|^nama$/i.test(s)) col.name = i;
    else if (col.path === -1 && /jalur|path|lokasi/i.test(s)) col.path = i;
    else if (col.status === -1 && /status/i.test(s)) col.status = i;
    else if (col.updated === -1 && /terakhir\s*diubah|diubah|updated|modified|tanggal/i.test(s)) col.updated = i;
    else if (col.url === -1 && /url\s*asli|^url$|link/i.test(s)) col.url = i;
  });
  return col;
}

function extractRowUrl_(rowDisp, rowRich, col) {
  if (col.url !== -1) {
    const rt = rowRich[col.url];
    if (rt && rt.getLinkUrl && rt.getLinkUrl()) return rt.getLinkUrl();
    const txt = String(rowDisp[col.url] || "").trim();
    if (/^https?:\/\//i.test(txt)) return txt;
  }
  if (col.name !== -1) {
    const rtName = rowRich[col.name];
    if (rtName && rtName.getLinkUrl && rtName.getLinkUrl()) return rtName.getLinkUrl();
  }
  for (let i = 0; i < rowDisp.length; i++) {
    const rt = rowRich[i];
    if (rt && rt.getLinkUrl && /drive\.google\.com/i.test(rt.getLinkUrl())) return rt.getLinkUrl();
    if (/drive\.google\.com/i.test(String(rowDisp[i] || ""))) return String(rowDisp[i]).trim();
  }
  return "";
}

function extractDriveFileId_(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  let m = s.match(/\/file\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m) return m[1];
  m = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m) return m[1];
  m = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  return m ? m[1] : "";
}

function ensurePublicViewerAccess_(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    const access = file.getSharingAccess();
    if (access === DriveApp.Access.ANYONE_WITH_LINK || access === DriveApp.Access.ANYONE) return "SUDAH_PUBLIK";
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return "DIBUKA_PUBLIK";
  } catch (err) {
    return "PERLU_CEK_IZIN";
  }
}

function writeAuditLogs_(ss, newRows) {
  let logSheet = ss.getSheetByName("LOG_AUDIT");
  if (!logSheet) {
    logSheet = ss.insertSheet("LOG_AUDIT");
    const hdr = ["WAKTU_AUDIT", "TAB_CMS", "KATA_KUNCI", "NAMA_FILE_TERPILIH", "TGL_FILE_DRIVE", "STATUS_AKSI", "IZIN_PUBLIK", "URL_DRIVE"];
    logSheet.appendRow(hdr);
    logSheet.getRange(1, 1, 1, hdr.length).setBackground("#125A3E").setFontColor("#FFFFFF").setFontWeight("bold");
    logSheet.setFrozenRows(1);
  }
  logSheet.insertRowsBefore(2, newRows.length);
  logSheet.getRange(2, 1, newRows.length, newRows[0].length).setValues(newRows);
  const totalRows = logSheet.getLastRow();
  if (totalRows > MAX_AUDIT_LOG_ROWS + 1) {
    logSheet.deleteRows(MAX_AUDIT_LOG_ROWS + 2, totalRows - (MAX_AUDIT_LOG_ROWS + 1));
  }
}

function parseFlexibleDate_(rawVal, dispVal) {
  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) return rawVal;
  const s = String(dispVal || rawVal || "").trim();
  if (!s) return new Date(0);
  const dmy = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]), Number(dmy[4] || 0), Number(dmy[5] || 0));
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? new Date(0) : parsed;
}

function promptSetMasterPetaUrl() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt("Atur Sumber Master Peta Google Drive", "Tempel URL lengkap (atau ID) spreadsheet 'Master Peta Google Drive':", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const input = res.getResponseText().trim();
  const id = extractDriveFileId_(input) || input;
  try {
    const testSs = SpreadsheetApp.openById(id);
    PropertiesService.getScriptProperties().setProperty("MASTER_PETA_ID", id);
    ui.alert("Berhasil terhubung ke:\n" + testSs.getName());
  } catch (err) {
    ui.alert("Gagal membuka spreadsheet tersebut: " + err);
  }
}

function showSyncDiagnostics() {
  const props = PropertiesService.getScriptProperties();
  const lastIso = props.getProperty("LAST_FTH_SYNC_ISO") || "Belum pernah dijalankan";
  const summary = props.getProperty("LAST_FTH_SYNC_SUMMARY") || "-";
  const triggers = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "analyzeAndSyncFathersFromMasterPeta").length;
  safeAlert_(
    "STATUS AUTO-SYNC AL MUTTAQIN FATHERS V1.1\n\n" +
    "- Jadwal Otomatis Tiap 1 Jam: " + (triggers > 0 ? "AKTIF" : "NONAKTIF") + "\n" +
    "- Sinkronisasi Terakhir: " + lastIso + "\n" +
    "- Ringkasan:\n" + summary
  );
}

function setupHourlyFathersTrigger() {
  removeAllFathersTriggers(true);
  ScriptApp.newTrigger("analyzeAndSyncFathersFromMasterPeta").timeBased().everyHours(1).create();
  safeAlert_("Auto-Sync Al Muttaqin Fathers v1.2 AKTIF setiap 1 jam!");
}

function removeAllFathersTriggers(silent) {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "analyzeAndSyncFathersFromMasterPeta") ScriptApp.deleteTrigger(t);
  });
  if (!silent) safeAlert_("Jadwal otomatis dihentikan.");
}

function safeAlert_(text) {
  try { SpreadsheetApp.getUi().alert(text); } catch (e) { Logger.log(text); }
}

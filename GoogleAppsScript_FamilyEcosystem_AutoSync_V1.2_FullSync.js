/**
 * ============================================================================
 * AL MUTTAQIN FAMILY ECOSYSTEM — SUPER-ADAPTIVE AUTO-SYNC ENGINE V1.2 (FULL SYNC 5 PILAR)
 * ============================================================================
 * Pembaruan V1.1 (Full Otomatis & Super Adaptive):
 *   1. Deteksi 5 Pilar pintar (mendukung apostrof seperti "Father's", "Mother's",
 *      kode buku MAM-RM/MAM-FTH/MAM-UMM/MAM-BRO/MAM-SIS/MAM-I, & nama kolaborasi).
 *   2. Perisai Anti-Salah-Match: memblokir file blueprint, template poster, cover
 *      buku, atau simulasi katalog lintas pilar agar tidak pernah tertukar ke
 *      baris PRODUK/MERCH.
 *   3. Sinkronisasi otomatis untuk GALERI_VISUAL & RILISAN_TERBARU (menghormati
 *      KUNCI_MANUAL = YA) serta membuka izin publik (Anyone with link - Viewer)
 *      untuk seluruh link Google Drive di seluruh tab CMS Induk.
 */

const MASTER_PETA_DEFAULT_QUERY = "Master Peta Google Drive";
const MASTER_PETA_TAB_HINT      = "MASTER PETA DRIVE";
const MAX_AUDIT_LOG_ROWS        = 400;

const BANNED_FILENAME_REGEX = /(arsip_|_arsip|trash|sampah|^img_\d|^wa0|screenshot|screen_shot|booklet_cetak|booklet_sidu|isi_buku|backcover|punggung|acuan_bentang|bentang|simulasi_|kolase|collage)/i;
const BANNED_PATH_REGEX     = /(arsip|trash|sampah|mentahan_gagal)/i;
const IMAGE_EXT_REGEX       = /\.(webp|png|jpg|jpeg|jfif)$/i;
const NON_PRODUCT_REGEX     = /(blueprint|template_poster|template_buku|cover_buku|poster_buku|poster_perilisan|simulasi_|katalog_merchandise)/i;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Al Muttaqin Ecosystem Sync v1.2")
    .addItem("1. Sinkronisasi 5 Pilar dari Master Peta Sekarang", "analyzeAndSyncAllPillarsFromMasterPeta")
    .addItem("2. Aktifkan Auto-Sync Otomatis (Tiap 1 Jam)", "setupHourlyEcosystemTrigger")
    .addItem("3. Hentikan Jadwal Otomatis", "removeAllEcosystemTriggers")
    .addSeparator()
    .addItem("4. Atur / Ganti URL Master Peta Drive", "promptSetMasterPetaUrl")
    .addItem("5. Cek Status & Diagnosa Koneksi", "showSyncDiagnostics")
    .addToUi();
}

// ============================================================================
// BAGIAN A: WEB APP JSON API (doGet) — 7 TAB FULL DYNAMIC CMS INDUK
// ============================================================================
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const props = PropertiesService.getScriptProperties();
    const payload = {
      ok: true,
      version: "2.5-ecosystem",
      updatedAt: new Date().toISOString(),
      syncMeta: {
        lastDriveSync: props.getProperty("LAST_ECO_SYNC_ISO") || "",
        lastDriveSummary: props.getProperty("LAST_ECO_SYNC_SUMMARY") || "",
        masterPetaConnected: !!props.getProperty("MASTER_PETA_ID")
      },
      profil:   readTabAsObjects_(ss, "PROFIL_INDUK"),
      pilar:    readTabAsObjects_(ss, "PILAR_5"),
      rilisan:  readTabAsObjects_(ss, "RILISAN_TERBARU"),
      galeri:   readTabAsObjects_(ss, "GALERI_VISUAL"),
      sonic:    readTabAsObjects_(ss, "SONIC_AUDIO"),
      asatidz:  readTabAsObjects_(ss, "DEWAN_ASATIDZ"),
      keuangan: readTabAsObjects_(ss, "KEUANGAN_INDUK")
    };
    return ContentService
      .createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, version: "2.5-ecosystem", error: String(err) }))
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

// ============================================================================
// BAGIAN B: SUPER-ADAPTIVE AUTO-SYNC 5 PILAR DARI MASTER PETA GOOGLE DRIVE
// ============================================================================
function analyzeAndSyncAllPillarsFromMasterPeta() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();

  const masterId = resolveMasterPetaId_(props);
  if (!masterId) {
    const msg = "File 'Master Peta Google Drive' belum ditemukan otomatis. Klik menu 'Al Muttaqin Ecosystem Sync v1.2' -> '4. Atur / Ganti URL Master Peta Drive'.";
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

  const pillarImages = { KIDS: [], BROTHERS: [], SISTERS: [], MOTHERS: [], FATHERS: [], INDUK: [] };
  let totalScanned = 0;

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
    if (!isImage) continue;
    if (BANNED_FILENAME_REGEX.test(name) || BANNED_PATH_REGEX.test(path)) continue;

    const pKey = detectPillarKey_(pilarRaw, path, name);
    if (!pKey) continue;

    const url = extractRowUrl_(rowDisp, rowRich, col);
    const fileId = extractDriveFileId_(url);
    if (!fileId) continue;

    const modDateObj = col.updated !== -1 ? parseFlexibleDate_(rowRaw[col.updated], rowDisp[col.updated]) : new Date(0);
    totalScanned++;
    pillarImages[pKey].push({
      pilar: pKey,
      name: name,
      path: path,
      fileId: fileId,
      driveUrl: "https://drive.google.com/file/d/" + fileId + "/view",
      modMs: modDateObj ? modDateObj.getTime() : 0,
      modDisp: col.updated !== -1 ? String(rowDisp[col.updated] || "") : ""
    });
  }

  Object.keys(pillarImages).forEach(k => {
    pillarImages[k].sort((a, b) => b.modMs - a.modMs);
  });

  // 1. Buka izin publik untuk semua tautan Drive di tab CMS Induk
  ensurePublicLinksInTabs_(ss, ["PROFIL_INDUK", "PILAR_5", "RILISAN_TERBARU", "GALERI_VISUAL", "SONIC_AUDIO"]);

  // 2. Sinkronisasi GALERI_VISUAL & RILISAN_TERBARU dengan perisai anti-salah-match
  const auditLogs = [];
  const galStats = syncGaleriFromPillars_(ss, pillarImages, auditLogs);
  const rilStats = syncRilisanFromPillars_(ss, pillarImages, auditLogs);

  if (auditLogs.length > 0) writeAuditLogs_(ss, auditLogs);

  const summary =
    "Scan " + totalScanned + " gambar 5 Pilar (Kids:" + pillarImages.KIDS.length +
    ", Bro:" + pillarImages.BROTHERS.length +
    ", Sis:" + pillarImages.SISTERS.length +
    ", Mom:" + pillarImages.MOTHERS.length +
    ", Fth:" + pillarImages.FATHERS.length +
    ") | Galeri: " + galStats.updated + " (kunci:" + galStats.locked + ") | Rilisan: " + rilStats.updated + " (kunci:" + rilStats.locked + ").";

  props.setProperty("LAST_ECO_SYNC_ISO", new Date().toISOString());
  props.setProperty("LAST_ECO_SYNC_SUMMARY", summary);
  Logger.log(summary);

  safeAlert_(
    "Sinkronisasi Super-Adaptive 5 Pilar Selesai!\n\n" +
    summary +
    "\n\nSeluruh link Google Drive pada tab CMS Induk telah dibuka akses publiknya."
  );
}

function detectPillarKey_(pilarRaw, path, name) {
  const hay = (pilarRaw + " " + path + " " + name).toLowerCase();
  if (/father'?s|rijalul|mam[\s_-]*fth|mam[\s_-]*rm/i.test(hay)) return "FATHERS";
  if (/mother'?s|ummahat|muslimat|mam[\s_-]*umm|banjari|firqotun|simtudduror/i.test(hay)) return "MOTHERS";
  if (/brother'?s|mam[\s_-]*bro/i.test(hay)) return "BROTHERS";
  if (/sister'?s|mam[\s_-]*sis/i.test(hay)) return "SISTERS";
  if (/kids|mam[\s_-]*i[\s_-]|kisah[\s_-]*al[\s_-]*muttaqin/i.test(hay)) return "KIDS";
  if (/family[\s_-]*ecosystem|portal[\s_-]*induk/i.test(hay)) return "INDUK";
  return "";
}

function syncGaleriFromPillars_(ss, pillarImages, auditLogs) {
  const sheet = ss.getSheetByName("GALERI_VISUAL");
  const stats = { updated: 0, locked: 0 };
  if (!sheet) return stats;

  const data = sheet.getDataRange().getDisplayValues();
  if (data.length < 2) return stats;
  const headers = data[0].map(h => String(h).trim());
  const idx = {};
  headers.forEach((h, i) => { idx[h] = i; });
  if (idx["PILAR"] === undefined || idx["GAMBAR_URL"] === undefined) return stats;

  for (let r = 1; r < data.length; r++) {
    const pKey = String(data[r][idx["PILAR"]] || "").trim().toUpperCase();
    const kat  = idx["KATEGORI"] !== undefined ? String(data[r][idx["KATEGORI"]] || "").trim().toUpperCase() : "";
    const lock = idx["KUNCI_MANUAL"] !== undefined ? String(data[r][idx["KUNCI_MANUAL"]] || "").trim() : "";
    if (/^(YA|TRUE|1|YES)$/i.test(lock)) { stats.locked++; continue; }

    const kw = idx["KATA_KUNCI_SYNC"] !== undefined ? String(data[r][idx["KATA_KUNCI_SYNC"]] || "").trim().toLowerCase() : "";
    const pool = pillarImages[pKey] || [];
    if (!kw || !pool.length) continue;

    const match = pool.find(item => {
      const hay = (item.name + " " + item.path).toLowerCase();
      if (kat === "PRODUK" && NON_PRODUCT_REGEX.test(hay)) return false;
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
    stats.updated++;
    auditLogs.push([new Date(), pKey, kw, match.name, match.modDisp, "GALERI_DIPERBARUI", perm, match.driveUrl]);
  }
  return stats;
}


function syncRilisanFromPillars_(ss, pillarImages, auditLogs) {
  const sheet = ss.getSheetByName("RILISAN_TERBARU");
  const stats = { updated: 0, locked: 0 };
  if (!sheet) return stats;

  const data = sheet.getDataRange().getDisplayValues();
  if (data.length < 2) return stats;
  const headers = data[0].map(h => String(h).trim());
  const idx = {};
  headers.forEach((h, i) => { idx[h] = i; });
  if (idx["GAMBAR_URL"] === undefined) return stats;

  for (let r = 1; r < data.length; r++) {
    const lock = idx["KUNCI_MANUAL"] !== undefined ? String(data[r][idx["KUNCI_MANUAL"]] || "").trim() : "";
    if (/^(YA|TRUE|1|YES)$/i.test(lock)) { stats.locked++; continue; }

    const pilarLbl = idx["PILAR_LABEL"] !== undefined ? String(data[r][idx["PILAR_LABEL"]] || "").trim() : "";
    const judul    = idx["JUDUL"] !== undefined ? String(data[r][idx["JUDUL"]] || "").trim() : "";
    const kwRaw    = idx["KATA_KUNCI_SYNC"] !== undefined ? String(data[r][idx["KATA_KUNCI_SYNC"]] || "").trim().toLowerCase() : "";
    const pKey     = detectPillarKey_(pilarLbl, "", judul);
    const pool     = (pKey && pillarImages[pKey]) ? pillarImages[pKey] : [];
    if (!pool.length) continue;

    // Auto-extract code keyword (e.g. mam-umm-10, mam-rm-07) if KATA_KUNCI_SYNC column not filled
    let kw = kwRaw;
    if (!kw) {
      const m = judul.match(/mam[\s_-]*(?:umm|rm|fth|bro|sis|i)[\s_-]*\d+/i);
      if (m) kw = m[0].toLowerCase().replace(/[\s_]+/g, "-");
    }
    if (!kw) continue;

    const kwNorm = kw.replace(/[\s_-]+/g, "");
    const match = pool.find(item => {
      const hay = (item.name + " " + item.path).toLowerCase();
      const hayNorm = hay.replace(/[\s_-]+/g, "");
      if (NON_PRODUCT_REGEX.test(hay) && /merch|produk|starter/i.test(judul)) return false;
      return hay.indexOf(kw) !== -1 || hayNorm.indexOf(kwNorm) !== -1;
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
    auditLogs.push([new Date(), "RILISAN_TERBARU", pKey + ":" + kw, match.name, match.modDisp, "DIPERBARUI", perm, match.driveUrl]);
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
    const hdr = ["WAKTU_AUDIT", "PILAR", "KATA_KUNCI", "NAMA_FILE_TERPILIH", "TGL_FILE_DRIVE", "STATUS_AKSI", "IZIN_PUBLIK", "URL_DRIVE"];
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
  const lastIso = props.getProperty("LAST_ECO_SYNC_ISO") || "Belum pernah dijalankan";
  const summary = props.getProperty("LAST_ECO_SYNC_SUMMARY") || "-";
  const triggers = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "analyzeAndSyncAllPillarsFromMasterPeta").length;
  safeAlert_(
    "STATUS AUTO-SYNC FAMILY ECOSYSTEM V1.1 (SUPER-ADAPTIVE)\n\n" +
    "- Jadwal Otomatis Tiap 1 Jam: " + (triggers > 0 ? "AKTIF" : "NONAKTIF") + "\n" +
    "- Sinkronisasi Terakhir: " + lastIso + "\n" +
    "- Ringkasan:\n" + summary
  );
}

function setupHourlyEcosystemTrigger() {
  removeAllEcosystemTriggers(true);
  ScriptApp.newTrigger("analyzeAndSyncAllPillarsFromMasterPeta").timeBased().everyHours(1).create();
  safeAlert_("Auto-Sync Super-Adaptive 5 Pilar AKTIF setiap 1 jam!");
}

function removeAllEcosystemTriggers(silent) {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "analyzeAndSyncAllPillarsFromMasterPeta") ScriptApp.deleteTrigger(t);
  });
  if (!silent) safeAlert_("Jadwal otomatis dihentikan.");
}

function safeAlert_(text) {
  try { SpreadsheetApp.getUi().alert(text); } catch (e) { Logger.log(text); }
}

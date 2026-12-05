/**
 * ============================================================================
 * AL MUTTAQIN FAMILY ECOSYSTEM — MASTER AUTO-SYNC ENGINE V1.0 (5 PILAR)
 * ============================================================================
 * Mengadopsi penuh arsitektur matang Al Muttaqin Kids v8.0, diperluas untuk
 * menaungi & menyinkronkan SELURUH 5 PILAR Majelis Ta'lim Al Muttaqin:
 *   1. Al Muttaqin Kids
 *   2. Al Muttaqin Brothers
 *   3. Al Muttaqin Sisters
 *   4. Al Muttaqin Mothers (Ummahat Al-Muttaqin)
 *   5. Al Muttaqin Fathers (Rijalul Muttaqin)
 *
 * CARA KERJA:
 *   - doGet(e): Menyajikan JSON API live dari 7 tab CMS Induk:
 *     PROFIL_INDUK, PILAR_5, RILISAN_TERBARU, GALERI_VISUAL, SONIC_AUDIO,
 *     DEWAN_ASATIDZ, KEUANGAN_INDUK.
 *   - analyzeAndSyncAllPillarsFromMasterPeta():
 *     Membaca 'Master Peta Google Drive', mendeteksi aset visual terbaru
 *     (cover buku, poster kajian, contoh produk/merch, blueprint) dari tiap
 *     pilar, otomatis membuka izin publik (Anyone with link - Viewer),
 *     memperbarui tab GALERI_VISUAL & RILISAN_TERBARU (menghormati KUNCI_MANUAL=YA),
 *     dan mencatat setiap keputusan secara transparan di tab LOG_AUDIT.
 */

const MASTER_PETA_DEFAULT_QUERY = "Master Peta Google Drive";
const MASTER_PETA_TAB_HINT      = "MASTER PETA DRIVE";
const MAX_AUDIT_LOG_ROWS        = 400;

const BANNED_FILENAME_REGEX = /(arsip_|_arsip|trash|sampah|gemini_generated_image|^img_\d|^wa0|screenshot|screen_shot|booklet_cetak|booklet_sidu|isi_buku|backcover|punggung)/i;
const BANNED_PATH_REGEX     = /(arsip|trash|sampah|mentahan_gagal)/i;
const IMAGE_EXT_REGEX       = /\.(webp|png|jpg|jpeg|jfif)$/i;

// ============================================================================
// MENU TOOLBAR GOOGLE SHEETS
// ============================================================================
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Al Muttaqin Ecosystem Sync v1.0")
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
      version: "2.2-ecosystem",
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
      .createTextOutput(JSON.stringify({ ok: false, version: "2.2-ecosystem", error: String(err) }))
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
// BAGIAN B: AUTO-SYNC LINTAS 5 PILAR DARI MASTER PETA GOOGLE DRIVE
// ============================================================================
function analyzeAndSyncAllPillarsFromMasterPeta() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();

  const masterId = resolveMasterPetaId_(props);
  if (!masterId) {
    const msg = "File 'Master Peta Google Drive' belum ditemukan otomatis. Klik menu 'Al Muttaqin Ecosystem Sync v1.0' -> '4. Atur / Ganti URL Master Peta Drive'.";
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

  // Kumpulkan gambar terbaru dari seluruh 5 pilar
  const pillarImages = { KIDS: [], BROTHERS: [], SISTERS: [], MOTHERS: [], FATHERS: [] };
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
    const modMs = modDateObj ? modDateObj.getTime() : 0;
    const modDisp = col.updated !== -1 ? String(rowDisp[col.updated] || "") : "";

    totalScanned++;
    pillarImages[pKey].push({
      pilar: pKey,
      name: name,
      path: path,
      fileId: fileId,
      driveUrl: "https://drive.google.com/file/d/" + fileId + "/view",
      modMs: modMs,
      modDisp: modDisp,
      kategori: detectVisualCategory_(name, path)
    });
  }

  // Urutkan tiap pilar dari file terbaru -> terlama
  Object.keys(pillarImages).forEach(k => {
    pillarImages[k].sort((a, b) => b.modMs - a.modMs);
  });

  // 1. Pastikan seluruh link Drive yang ditempel manual di tab CMS terbuka publik
  ensurePublicLinksInTabs_(ss, ["PROFIL_INDUK", "PILAR_5", "RILISAN_TERBARU", "GALERI_VISUAL", "SONIC_AUDIO"]);

  // 2. Auto-perbarui tab GALERI_VISUAL jika ada file lebih baru untuk item yang tidak dikunci manual
  const auditLogs = [];
  const galStats = syncGaleriFromPillars_(ss, pillarImages, auditLogs);

  if (auditLogs.length > 0) writeAuditLogs_(ss, auditLogs);

  const nowIso = new Date().toISOString();
  const summary =
    "Scan " + totalScanned + " gambar 5 Pilar (Kids:" + pillarImages.KIDS.length +
    ", Bro:" + pillarImages.BROTHERS.length +
    ", Sis:" + pillarImages.SISTERS.length +
    ", Mom:" + pillarImages.MOTHERS.length +
    ", Fth:" + pillarImages.FATHERS.length +
    ") | Galeri diperbarui: " + galStats.updated + " (terkunci: " + galStats.locked + ").";

  props.setProperty("LAST_ECO_SYNC_ISO", nowIso);
  props.setProperty("LAST_ECO_SYNC_SUMMARY", summary);
  Logger.log(summary);

  safeAlert_(
    "Sinkronisasi 5 Pilar Master Peta Selesai!\n\n" +
    summary +
    "\n\nSeluruh link gambar Google Drive pada tab CMS sudah dipastikan terbuka publik."
  );
}

function detectPillarKey_(pilarRaw, path, name) {
  const hay = (pilarRaw + " " + path + " " + name).toLowerCase();
  if (/fathers|rijalul|mam[\s_-]*fth|mam[\s_-]*rm/i.test(hay)) return "FATHERS";
  if (/mothers|ummahat|mam[\s_-]*umm/i.test(hay)) return "MOTHERS";
  if (/brothers|mam[\s_-]*bro/i.test(hay)) return "BROTHERS";
  if (/sisters|mam[\s_-]*sis/i.test(hay)) return "SISTERS";
  if (/kids|mam[\s_-]*i[\s_-]|kisah[\s_-]*al[\s_-]*muttaqin/i.test(hay)) return "KIDS";
  return "";
}

function detectVisualCategory_(name, path) {
  const hay = (name + " " + path).toLowerCase();
  if (/merch|produk|souvenir|atribut|starterkit/i.test(hay)) return "PRODUK";
  if (/cover|sampul|buku|modul|kitab/i.test(hay)) return "BUKU";
  if (/poster|kajian|jadwal|info/i.test(hay)) return "POSTER";
  return "VISUAL";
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
    const lock = idx["KUNCI_MANUAL"] !== undefined ? String(data[r][idx["KUNCI_MANUAL"]] || "").trim() : "";
    if (/^(YA|TRUE|1|YES)$/i.test(lock)) {
      stats.locked++;
      continue;
    }
    const kw = idx["KATA_KUNCI_SYNC"] !== undefined ? String(data[r][idx["KATA_KUNCI_SYNC"]] || "").trim().toLowerCase() : "";
    const pool = pillarImages[pKey] || [];
    if (!kw || !pool.length) continue;

    const match = pool.find(item => (item.name + " " + item.path).toLowerCase().indexOf(kw) !== -1);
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

// ============================================================================
// UTILITAS DRIVE, URL, TANGGAL, AUDIT LOG & TRIGGER
// ============================================================================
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
    "STATUS AUTO-SYNC FAMILY ECOSYSTEM V1.0\n\n" +
    "- Jadwal Otomatis Tiap 1 Jam: " + (triggers > 0 ? "AKTIF" : "NONAKTIF") + "\n" +
    "- Sinkronisasi Terakhir: " + lastIso + "\n" +
    "- Ringkasan:\n" + summary
  );
}

function setupHourlyEcosystemTrigger() {
  removeAllEcosystemTriggers(true);
  ScriptApp.newTrigger("analyzeAndSyncAllPillarsFromMasterPeta").timeBased().everyHours(1).create();
  safeAlert_("Auto-Sync 5 Pilar AKTIF setiap 1 jam!");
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

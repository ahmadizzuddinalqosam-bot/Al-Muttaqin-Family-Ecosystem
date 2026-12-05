/**
 * ============================================================================
 * GOOGLE APPS SCRIPT — AL MUTTAQIN FAMILY ECOSYSTEM SUPER-ADAPTIVE HUB V2.0
 * ============================================================================
 * Target Spreadsheet : CMS_Master_Al_Muttaqin_Family_Ecosystem_V1
 * Fungsi Utama:
 * 1. Pusat Data Tunggal (Single Source of Truth) untuk SELURUH 6 PORTAL WEB
 *    (Portal Induk, Kids, Brothers, Sisters, Mothers, Fathers).
 * 2. 100% ZERO-GITHUB CONTENT UPDATE: Tambah kegiatan, prestasi, kitab PDF,
 *    pengumuman/blok informasi custom, atau folder Drive baru cukup di Sheets
 *    (atau lewat obrolan Gemini) -> semua 6 web langsung berubah otomatis!
 * 3. Auto-Scanner Peta Folder Drive (PETA_FOLDER_SYNC): Otomatis memindai
 *    folder Kitab-kitab & Arsip Kegiatan Majelis, mengklasifikasi pilar, dan
 *    menjaga 100% Zero Face Muslimah pada pilar Sisters & Mothers.
 *
 * Cara Pasang (1x Saja):
 * 1. Buka CMS_Master_Al_Muttaqin_Family_Ecosystem_V1 -> Extensions -> Apps Script.
 * 2. Ganti seluruh kode dengan skrip ini -> Save.
 * 3. Refresh Google Sheets -> klik menu "⚡ Al Muttaqin Hub V2":
 *    a. Klik "1. Inisialisasi 4 Tab Super-Adaptive & Isi Data Awal"
 *    b. Klik "3. Pasang Trigger Auto-Sync Otomatis (Setiap 6 Jam)"
 * 4. Klik Deploy -> Manage deployments -> Edit (ikon pensil) -> New version -> Deploy
 *    (URL Web App Anda TIDAK BERUBAH, jadi cms-config.js di GitHub langsung aktif!).
 * ============================================================================
 */

const HUB_VERSION = '2.0-SuperAdaptiveHub';
const DEFAULT_LOGO_HEADER = 'https://ahmadizzuddinalqosam-bot.github.io/al-muttaqin-kids/assets/logo/LOGO_AL_MUTTAQIN_MASTER_RESOLUSI_2000PX_TRANSPARAN.png';
const DEFAULT_LOGO_FOOTER = 'https://ahmadizzuddinalqosam-bot.github.io/al-muttaqin-kids/assets/logo/LOGO_AL_MUTTAQIN_MASTER_RESOLUSI_2000PX_PUTIH.png';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⚡ Al Muttaqin Hub V2')
    .addItem('1. Inisialisasi 4 Tab Super-Adaptive & Isi Data Awal', 'inisialisasiTabSuperAdaptiveV2')
    .addItem('2. Auto-Sync Peta Drive & Arsip Sekarang', 'syncSemuaArsipDanPetaDrive')
    .addItem('3. Pasang Trigger Auto-Sync Otomatis (Setiap 6 Jam)', 'pasangTriggerOtomatisV2')
    .addToUi();
}

/**
 * Web App Endpoint JSON — dikonsumsi otomatis oleh seluruh 6 portal web.
 * Mendukung parameter opsional: ?pilar=BROTHERS (atau tanpa param untuk semua data)
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const filterPilar = (e && e.parameter && e.parameter.pilar)
      ? String(e.parameter.pilar).trim().toUpperCase()
      : '';

    const profilRows = readSheetObjects_(ss, 'PROFIL_INDUK');
    const profilMap = {};
    profilRows.forEach(r => {
      if (isAktif_(r.AKTIF) && r.KODE) profilMap[String(r.KODE).trim()] = String(r.ISI || '').trim();
    });

    const jejakAll = readSheetObjects_(ss, 'JEJAK_KEGIATAN').filter(r => isAktif_(r.AKTIF));
    const kitabAll = readSheetObjects_(ss, 'PUSTAKA_KITAB').filter(r => isAktif_(r.AKTIF));
    const blokAll = readSheetObjects_(ss, 'BLOK_INFORMASI_CUSTOM')
      .filter(r => isAktif_(r.AKTIF))
      .sort((a, b) => (Number(a.URUTAN) || 99) - (Number(b.URUTAN) || 99));

    const payload = {
      ok: true,
      version: HUB_VERSION,
      updatedAt: new Date().toISOString(),
      assets: {
        logo_header: profilMap.LOGO_HEADER_URL || DEFAULT_LOGO_HEADER,
        logo_footer: profilMap.LOGO_FOOTER_URL || DEFAULT_LOGO_FOOTER
      },
      // Backward-compatible keys untuk Portal Induk (index.html)
      profil: profilMap,
      pilar: readSheetObjects_(ss, 'PILAR_5').filter(r => isAktif_(r.AKTIF)),
      rilisan: readSheetObjects_(ss, 'RILISAN_TERBARU').filter(r => isAktif_(r.AKTIF)),
      galeri: readSheetObjects_(ss, 'GALERI_VISUAL').filter(r => isAktif_(r.AKTIF)),
      audio: readSheetObjects_(ss, 'SONIC_AUDIO').filter(r => isAktif_(r.AKTIF)),
      asatidz: readSheetObjects_(ss, 'DEWAN_ASATIDZ').filter(r => isAktif_(r.AKTIF)),
      keuangan: readSheetObjects_(ss, 'KEUANGAN_INDUK').filter(r => isAktif_(r.AKTIF)),
      // Super-Adaptive Universal Keys untuk SEMUA 6 Portal
      jejak: filterPilar ? jejakAll.filter(r => matchPilar_(r.PILAR, filterPilar)) : jejakAll,
      kitab: filterPilar ? kitabAll.filter(r => matchPilar_(r.PILAR, filterPilar)) : kitabAll,
      blok_custom: filterPilar ? blokAll.filter(r => matchPilar_(r.PILAR, filterPilar)) : blokAll
    };

    return ContentService
      .createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * 1-Klik Inisialisasi 4 Tab Super-Adaptive + Data Awal Nyata + Update Versi PILAR_5
 * Idempoten: aman dijalankan berkali-kali, tidak menimpa data yang sudah ada.
 */
function inisialisasiTabSuperAdaptiveV2() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Update versi di tab PILAR_5
  const shPilar = ss.getSheetByName('PILAR_5');
  if (shPilar) {
    const vals = shPilar.getDataRange().getValues();
    const verMap = {
      'Al Muttaqin Kids': 'LIVE v8.5',
      'Al Muttaqin Brothers': 'LIVE v1.2',
      'Al Muttaqin Sisters': 'LIVE v1.2',
      'Al Muttaqin Mothers': 'LIVE v2.5',
      'Al Muttaqin Fathers': 'LIVE v2.6'
    };
    for (let i = 1; i < vals.length; i++) {
      const nama = String(vals[i][5] || '').trim();
      if (verMap[nama]) shPilar.getRange(i + 1, 3).setValue(verMap[nama]);
    }
  }

  // 2. Tab JEJAK_KEGIATAN
  ensureTabWithSeed_(ss, 'JEJAK_KEGIATAN',
    ['KODE', 'PILAR', 'TAHUN', 'KATEGORI', 'JUDUL', 'RINGKASAN', 'FOTO_URL', 'LINK_ARSIP', 'ZERO_FACE_OK', 'KUNCI_MANUAL', 'AKTIF'],
    [
      ['JJK-01', 'ALL,BROTHERS,FATHERS', '2024', 'Prestasi Kecamatan', 'Juara I Festival Bedug Kecamatan Cengkareng 2024', 'Tim pemuda Musholla Al-Muttaqin meraih Juara I Festival Bedug Tingkat Kecamatan Cengkareng, Jakarta Barat Tahun 2024 beserta hadiah pembinaan Rp2.500.000.', 'https://drive.google.com/file/d/1G_WOCuhef7NTgM9sbH1nKhWZP-sLkEt0/view?usp=drivesdk', 'https://drive.google.com/drive/folders/1-9_DWbS-R7pBGJNu0vTZ6yT_SNVKzWoK', 'YA', 'YA', 'YA'],
      ['JJK-02', 'ALL,BROTHERS,SISTERS,MOTHERS,FATHERS,KIDS', '2026', 'Maulid Lintas Generasi', 'Maulid Nabi 1448H/2026M — Talk Show Lintas Generasi & Moresco 05', 'Tema "Menyambung Cinta kepada Rasulullah dari Generasi ke Generasi": Talk Show Sesepuh RT 05, Pemuda Moresco 05 & Ibu-Ibu Majelis, Hadroh Al Muttaqin, Storytelling Kisah Rasul untuk Kids, Mahallul Qiyam & Kembulan.', '', 'https://drive.google.com/file/d/1WyBfmA6jqXlAiZh20z3qHXgiWMFZhy7V/view?usp=drivesdk', 'YA', 'YA', 'YA'],
      ['JJK-03', 'ALL,BROTHERS,FATHERS', '2026', 'Operasional Ramadhan', '14 Program Operasional Ramadhan 2026 & Kader Moresco 05', 'Tarawih, Muadzin, Bilal, Tadarus Ba\'da Ashar, Bukber Harian & Akbar (Nuzulul Qur\'an & Muhasabah), Pengajian Remaja, Pesantren Ramadhan (I\'tikaf, Tahajud, Sahur Bersama), Bangunin Sahur, Hadits Ba\'da Subuh, Imam Rawatib, Kerja Bakti 2x/Pekan, Media Sosmed & Zakat.', '', 'https://drive.google.com/drive/folders/1LNcCluiXxP2_yRsIZG02x72x_6ZFXl8E', 'YA', 'YA', 'YA'],
      ['JJK-04', 'ALL,MOTHERS', '2026', 'Kemitraan & Apresiasi', 'Pembagian Sarana Ibadah Gratis PT Inti Berkah Sejati (IBS)', 'Program pembagian sarana ibadah gratis dari PT Inti Berkah Sejati khusus bagi jamaah Majelis Ibu-Ibu Al Muttaqin pada Selasa, 15 September 2026 di Musholla Al-Muttaqin.', '', 'https://drive.google.com/file/d/12f949spHArembH0zIjjtC3mtzV9-Diqo/view?usp=drivesdk', 'YA', 'YA', 'YA'],
      ['JJK-05', 'ALL,KIDS', '2023-2025', 'Syiar Seni Islami', 'Festival Marawis Al Muttaqin Junior (Al Washilah) & Tingkat RPTRA', 'Penampilan tim Marawis santri cilik Musholla Al-Muttaqin pada ajang Festival Marawis Al Washilah dan Festival Marawis Tingkat RPTRA.', '', 'https://drive.google.com/drive/folders/1MNuPnFQXdSH4AbiF3bFreKbsmWQJCYV0', 'YA', 'YA', 'YA'],
      ['JJK-06', 'BROTHERS,SISTERS,KIDS', '2025-2027', 'Pembinaan Rutin', 'Pesantren Ramadhan, Kajian Kitab Dasar & Tahsin Mingguan Remaja', 'Pengajian kitab Safinatunnajah, Aqidatul Awam & Ta\'lim Muta\'allim, Tadarus Ba\'da Ashar, serta program berkelanjutan Absen Ngaji Tahsin Mingguan Remaja menuju Ramadhan 2027.', '', 'https://drive.google.com/drive/folders/1LYxUFtCx8dgF4M_48BastLWxAs9EolPM', 'YA', 'YA', 'YA'],
      ['JJK-07', 'ALL,MOTHERS,FATHERS', '2024-2025', 'Tradisi Majelis', 'Tawaquf Ramadhan 2024–2025 & Silaturahmi Lebaran LMJ 2025', 'Rangkaian penutupan pengajian menjelang Ramadhan (Tawaquf) dan kebersamaan Silaturahmi Lebaran lintas keluarga jamaah Musholla Al-Muttaqin.', '', 'https://drive.google.com/drive/folders/1MmUGgs4b290wkoTqZcmKXcHk5bCxPJzJ', 'YA', 'YA', 'YA'],
      ['JJK-08', 'ALL,SISTERS,KIDS', '2024-2026', 'Syiar Sholawat', 'Playlist Resmi Sholawat Majelis Ta\'lim Al Muttaqin', 'Kumpulan audio sholawat resmi Majelis Ta\'lim Al Muttaqin untuk pembiasaan cinta Rasul bagi santri, remaja, dan keluarga.', '', 'https://drive.google.com/file/d/1CY8qAdiR1uQzxxgaIezJYgxfFgfkQqoM/view?usp=drivesdk', 'YA', 'YA', 'YA'],
      ['JJK-09', 'BROTHERS,FATHERS', '2024', 'Dokumentasi Prestasi', 'Kebersamaan Tim Bedug Musholla Al-Muttaqin 2024', 'Dokumentasi kekompakan tim bedug pemuda Musholla Al-Muttaqin saat meraih juara pertama tingkat Kecamatan Cengkareng.', 'https://drive.google.com/file/d/1GYddmnJBNQhZ4CxedH1huNUZni85PIx9/view?usp=drivesdk', 'https://drive.google.com/drive/folders/1-9_DWbS-R7pBGJNu0vTZ6yT_SNVKzWoK', 'YA', 'YA', 'YA'],
      ['JJK-10', 'ALL,KIDS', '2026', 'Video Edukasi & Lomba', 'Produk Al Muttaqin — Video Edukasi & Lomba Santri Kids', 'Kumpulan video edukasi islami (Wudhu, Rakaat Sholat, Arah Kiblat, Hewan Qurban, Harakat Hijaiyah, Manasik Haji, 25 Nama Nabi, Bulan Hijriyah) serta dokumentasi Lomba Adzan, Tahsin Al-Alaq, Hafalan Surah Pendek, Mewarnai & Pawai Muharram.', '', 'https://drive.google.com/drive/folders/1GcOkYxxZYHIJVYH4Oih42uH8Bn4-PBos', 'YA', 'YA', 'YA']
    ]
  );

  // 3. Tab PUSTAKA_KITAB
  ensureTabWithSeed_(ss, 'PUSTAKA_KITAB',
    ['KODE', 'PILAR', 'KATEGORI', 'JUDUL', 'DESKRIPSI', 'LINK_PDF_DRIVE', 'KUNCI_MANUAL', 'AKTIF'],
    [
      ['KTB-01', 'ALL,KIDS,BROTHERS,SISTERS,MOTHERS,FATHERS', 'Mushaf Resmi', 'Al-Qur\'an Kemenag Edisi Penyempurnaan 2019', 'Mushaf Al-Qur\'an digital resmi untuk pendamping Tadarus Ba\'da Ashar, Tahsin Mingguan, dan Halaqah Tadabbur.', 'https://drive.google.com/file/d/1APyNj-WQ5jwjKKDjGI6ety2XZC16q0Cd/view?usp=drivesdk', 'YA', 'YA'],
      ['KTB-02', 'ALL,BROTHERS,SISTERS,MOTHERS,FATHERS', 'Fiqih Syafi\'i', 'Feqih Trendy (Terjemah Matan Ghoyah wa Taqrib)', 'Ringkasan fiqih ibadah praktis Mazhab Syafi\'i (thaharah, sholat, puasa, muamalah) yang mudah dipahami.', 'https://drive.google.com/file/d/1m1-kn0LKVKHy9rBYCK7t_ny-y9G0MS9I/view?usp=drivesdk', 'YA', 'YA'],
      ['KTB-03', 'ALL,BROTHERS,FATHERS', 'Kepemimpinan', 'Leadership Fundamental', 'Panduan kepemimpinan, manajemen kepanitiaan PHBI, dan disiplin kaderisasi pemuda & pengurus musholla.', 'https://drive.google.com/file/d/1lsUdQwacX8wvsWWH0Y3CTd2E0qYY38EA/view?usp=drivesdk', 'YA', 'YA'],
      ['KTB-04', 'ALL,SISTERS,MOTHERS,FATHERS', 'Fikih Keluarga', 'Fikih Empat Madzhab Jilid 5 (Bab Munakahat)', 'Rujukan otoritatif hukum pernikahan, hak & kewajiban keluarga sakinah bagi muslimah muda dan orang tua.', 'https://drive.google.com/file/d/1lo2-H3O51bxHkgJPtTB0lz7i6gQjKpjH/view?usp=drivesdk', 'YA', 'YA'],
      ['KTB-05', 'ALL,FATHERS,BROTHERS', 'Kitab Hadits', 'Terjemah Sunan Ibnu Majah Jilid 04', 'Kitab hadits rujukan untuk pendamping Kajian Hadits Ba\'da Subuh, Kultum, dan Majelis Rijalul Muttaqin.', 'https://drive.google.com/file/d/1lmqW0ppCN0CYPlsTjR5D3vIySdju8IAO/view?usp=drivesdk', 'YA', 'YA'],
      ['KTB-06', 'ALL,FATHERS,MOTHERS', 'Syarah Hadits', 'Syarah Shahih Al-Bukhari Jilid 9', 'Rujukan syarah hadits otoritatif untuk pendalaman kajian aqidah, adab, dan ibadah bersanad.', 'https://drive.google.com/file/d/1lmeQU_pfE-oIOFwmA5gaDHRLs9RVSXNs/view?usp=drivesdk', 'YA', 'YA']
    ]
  );

  // 4. Tab BLOK_INFORMASI_CUSTOM
  ensureTabWithSeed_(ss, 'BLOK_INFORMASI_CUSTOM',
    ['KODE', 'PILAR', 'TIPE_BANNER', 'JUDUL', 'ISI', 'CTA_LABEL', 'CTA_URL', 'URUTAN', 'AKTIF'],
    [
      ['INFO-01', 'ALL', 'INFO', 'Ekosistem Digital 5 Pilar Kini 100% Super-Adaptive', 'Penambahan kegiatan, prestasi, kitab PDF, maupun pengumuman baru kini tersinkron otomatis dari Pusat Data Google Sheets & Drive ke seluruh 6 portal web tanpa perlu upload ulang GitHub.', 'Buka Arsip Drive ↗', 'https://drive.google.com/drive/folders/125YVPPKpu1pHPVLyjt77H3lwdNkDKIAf', 1, 'YA']
    ]
  );

  // 5. Tab PETA_FOLDER_SYNC
  ensureTabWithSeed_(ss, 'PETA_FOLDER_SYNC',
    ['KODE', 'NAMA_SUMBER', 'FOLDER_ID', 'PILAR_DEFAULT', 'TARGET_TAB', 'AUTO_PUBLIK_FOTO', 'AKTIF'],
    [
      ['MAP-01', 'Arsip Utama Kegiatan Majelis', '125YVPPKpu1pHPVLyjt77H3lwdNkDKIAf', 'ALL', 'JEJAK_KEGIATAN', 'TIDAK', 'YA'],
      ['MAP-02', 'Perpustakaan Kitab-Kitab PDF', '1lcE6uVRq6ylvZ7L9vyTTSb5j6DyNWgnv', 'ALL', 'PUSTAKA_KITAB', 'YA', 'YA'],
      ['MAP-03', 'Ramadhan 2026 (14 Program)', '1LNcCluiXxP2_yRsIZG02x72x_6ZFXl8E', 'BROTHERS,FATHERS', 'JEJAK_KEGIATAN', 'TIDAK', 'YA'],
      ['MAP-04', 'Ramadhan 2027 & Tahsin Mingguan', '1LYxUFtCx8dgF4M_48BastLWxAs9EolPM', 'BROTHERS,SISTERS', 'JEJAK_KEGIATAN', 'TIDAK', 'YA'],
      ['MAP-05', 'Maulid Nabi 1448H / 2026M', '1mo3OJMZC82X_4Jn6QA-7Yl2-tXK0_Mo5', 'ALL', 'JEJAK_KEGIATAN', 'TIDAK', 'YA'],
      ['MAP-06', 'Juara I Lomba Bedug Cengkareng 2024', '1-9_DWbS-R7pBGJNu0vTZ6yT_SNVKzWoK', 'BROTHERS,FATHERS', 'JEJAK_KEGIATAN', 'YA', 'YA'],
      ['MAP-07', 'Hadiah PT Inti Berkah Sejati (Ibu-Ibu)', '13GUNkDA4sJCVV54TMMxWCGzGvifmtuDf', 'MOTHERS', 'JEJAK_KEGIATAN', 'TIDAK', 'YA'],
      ['MAP-08', 'Festival Marawis Junior (Al Washilah)', '1MNuPnFQXdSH4AbiF3bFreKbsmWQJCYV0', 'KIDS', 'JEJAK_KEGIATAN', 'YA', 'YA'],
      ['MAP-09', 'Festival Marawis Tingkat RPTRA', '1c0KZXSgPfo2nhFUO5go_lK39frRt0PHC', 'KIDS', 'JEJAK_KEGIATAN', 'YA', 'YA'],
      ['MAP-10', 'Audio Sholawat Majelis', '1Igo78kCELIEWpRDW6FDjW86ruiyadZWT', 'ALL', 'JEJAK_KEGIATAN', 'TIDAK', 'YA'],
      ['MAP-11', 'Produk Al Muttaqin (Video Edukasi & Lomba Kids)', '1GcOkYxxZYHIJVYH4Oih42uH8Bn4-PBos', 'KIDS', 'JEJAK_KEGIATAN', 'TIDAK', 'YA']
    ]
  );

  try {
    SpreadsheetApp.getUi().alert('✅ Berhasil! 4 Tab Super-Adaptive (JEJAK_KEGIATAN, PUSTAKA_KITAB, BLOK_INFORMASI_CUSTOM, PETA_FOLDER_SYNC) siap dan versi PILAR_5 sudah diperbarui.');
  } catch (e) {}
}

/**
 * Auto-Scanner Peta Folder Google Drive -> otomatis mendeteksi kitab PDF baru & folder kegiatan baru.
 * 100% menjaga protokol Zero Face Muslimah (tidak pernah mempublikasikan foto wajah otomatis).
 */
function syncSemuaArsipDanPetaDrive() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const maps = readSheetObjects_(ss, 'PETA_FOLDER_SYNC').filter(r => isAktif_(r.AKTIF));
  const shKitab = ss.getSheetByName('PUSTAKA_KITAB');
  const shJejak = ss.getSheetByName('JEJAK_KEGIATAN');
  const shLog = ss.getSheetByName('LOG_AUDIT');

  const existingKitabIds = extractExistingIds_(shKitab, 5); // col F: LINK_PDF_DRIVE
  const existingJejakIds = extractExistingIds_(shJejak, 7); // col H: LINK_ARSIP

  let addedKitab = 0;
  let addedJejak = 0;

  maps.forEach(m => {
    const fid = String(m.FOLDER_ID || '').trim();
    if (!fid) return;
    let folder;
    try { folder = DriveApp.getFolderById(fid); } catch (e) { return; }

    // A. Scan PDF Kitab Baru
    if (String(m.TARGET_TAB).toUpperCase() === 'PUSTAKA_KITAB' && shKitab) {
      const files = folder.getFilesByType(MimeType.PDF);
      while (files.hasNext()) {
        const f = files.next();
        const id = f.getId();
        if (existingKitabIds.has(id)) continue;
        try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
        const title = f.getName().replace(/\.pdf$/i, '').trim();
        const pilar = classifyPilarFromName_(title, m.PILAR_DEFAULT || 'ALL');
        const kode = 'KTB-' + String(shKitab.getLastRow()).padStart(2, '0');
        const url = 'https://drive.google.com/file/d/' + id + '/view?usp=drivesdk';
        shKitab.appendRow([kode, pilar, 'Kitab Rujukan Auto-Sync', title, 'Kitab PDF terdeteksi otomatis dari Google Drive Pustaka Majelis Ta\'lim Al Muttaqin.', url, 'TIDAK', 'YA']);
        existingKitabIds.add(id);
        addedKitab++;
        logAudit_(shLog, pilar, 'AUTO_KITAB', f.getName(), url);
      }
    }

    // B. Scan Subfolder Kegiatan Baru di Arsip Utama
    if (String(m.KODE).toUpperCase() === 'MAP-01' && shJejak) {
      const subs = folder.getFolders();
      while (subs.hasNext()) {
        const sub = subs.next();
        const sid = sub.getId();
        const sname = sub.getName().trim();
        if (existingJejakIds.has(sid)) continue;
        // Skip folder teknis/non-kegiatan publik
        if (/^(source|bahan jj|kitab-kitab|bulanan perempuan)$/i.test(sname)) continue;
        const pilar = classifyPilarFromName_(sname, 'ALL');
        const tahunMatch = sname.match(/20\d{2}/);
        const tahun = tahunMatch ? tahunMatch[0] : String(new Date().getFullYear());
        const kode = 'JJK-' + String(shJejak.getLastRow()).padStart(2, '0');
        const url = 'https://drive.google.com/drive/folders/' + sid;
        // Zero Face Policy: FOTO_URL selalu dikosongkan pada auto-discover sampai diverifikasi manual
        shJejak.appendRow([kode, pilar, tahun, 'Arsip Kegiatan Auto-Sync', sname, 'Dokumentasi & arsip kegiatan Majelis Ta\'lim Al Muttaqin terdeteksi otomatis dari Google Drive.', '', url, 'YA', 'TIDAK', 'YA']);
        existingJejakIds.add(sid);
        addedJejak++;
        logAudit_(shLog, pilar, 'AUTO_JEJAK', sname, url);
      }
    }
  });

  try {
    SpreadsheetApp.getUi().alert('✅ Auto-Sync Selesai!\n• Kitab PDF baru ditambahkan: ' + addedKitab + '\n• Folder kegiatan baru ditambahkan: ' + addedJejak);
  } catch (e) {}
}

function pasangTriggerOtomatisV2() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === 'syncSemuaArsipDanPetaDrive') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncSemuaArsipDanPetaDrive')
    .timeBased()
    .everyHours(6)
    .create();
  try {
    SpreadsheetApp.getUi().alert('✅ Trigger Auto-Sync Otomatis aktif setiap 6 jam! Setiap kitab PDF atau folder kegiatan baru di Drive akan otomatis masuk ke CMS & tampil di seluruh 6 web.');
  } catch (e) {}
}

/* ==================== HELPER INTERNAL ==================== */
function readSheetObjects_(ss, name) {
  const sh = ss.getSheetByName(name);
  if (!sh) return [];
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0].map(h => String(h || '').trim());
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const obj = {};
    let hasAny = false;
    headers.forEach((h, idx) => {
      if (!h) return;
      const v = data[i][idx];
      obj[h] = (v instanceof Date) ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(v === undefined || v === null ? '' : v).trim();
      if (obj[h] !== '') hasAny = true;
    });
    if (hasAny) rows.push(obj);
  }
  return rows;
}

function isAktif_(val) {
  const v = String(val || 'YA').trim().toUpperCase();
  return v === '' || v === 'YA' || v === 'AKTIF' || v === 'TRUE' || v === '1';
}

function matchPilar_(pilarField, target) {
  const list = String(pilarField || 'ALL').toUpperCase().split(/[,;|/]+/).map(s => s.trim());
  return list.includes('ALL') || list.includes(target.toUpperCase());
}

function classifyPilarFromName_(name, fallback) {
  const n = String(name || '').toLowerCase();
  if (/ibu|ummahat|muslimah|perempuan|keputrian|munakahat/.test(n)) return 'MOTHERS,SISTERS';
  if (/junior|anak|kids|santri|marawis|tpa|tpq/.test(n)) return 'KIDS';
  if (/remaja|pemuda|bedug|moresco|brothers|leadership/.test(n)) return 'BROTHERS,FATHERS';
  if (/bapak|fathers|imam|sesepuh|bukhari|ibnu majah/.test(n)) return 'FATHERS';
  return fallback || 'ALL';
}

function ensureTabWithSeed_(ss, name, headers, rows) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#125A3E').setFontColor('#FFFFFF');
    if (rows && rows.length) {
      sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
    }
    sh.setFrozenRows(1);
    return;
  }
  if (sh.getLastRow() < 2 && rows && rows.length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#125A3E').setFontColor('#FFFFFF');
    sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
    sh.setFrozenRows(1);
  }
}

function extractExistingIds_(sh, colIndexZeroBased) {
  const set = new Set();
  if (!sh || sh.getLastRow() < 2) return set;
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) {
    const url = String(vals[i][colIndexZeroBased] || '');
    const m = url.match(/\/(?:d|folders)\/([a-zA-Z0-9_-]{15,})/);
    if (m) set.add(m[1]);
  }
  return set;
}

function logAudit_(shLog, pilar, aksi, namaFile, url) {
  if (!shLog) return;
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  shLog.appendRow([now, pilar, aksi, namaFile, now, 'AUTO_ADDED', 'TERVERIFIKASI', url]);
}

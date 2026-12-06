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

const HUB_VERSION = '2.2-SuperAdaptiveHub-FullThumbnails';
const KIDS_BASE_URL = 'https://ahmadizzuddinalqosam-bot.github.io/al-muttaqin-kids/';
const PILLAR_CMS_IDS = {
  KIDS:     '1DKHIvNzInSXLE19spyUMH-pPBIHAf0O2iekj8yiDV2Y',
  BROTHERS: '1cp9tgLXyhuHk_L3p82vC_0m0Zdg072BgcRnQbOOPOts',
  SISTERS:  '1tieFeKShT3VIKuPnFFDvlLnYuuGv5ZMMp-3yfrxvJE0',
  MOTHERS:  '14K-0F-acc4F5_C5BQm0bELHcp5oX4OFeVts_YuBJ7T8',
  FATHERS:  '1zNcAmWlzUi1z7_minSAgQFjOQm38llpS1rbmfOfI9xU'
};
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

    const forceRefresh = Boolean(e && e.parameter && (e.parameter.refresh === '1' || e.parameter.nocache === '1'));
    const profilRows = readSheetObjects_(ss, 'PROFIL_INDUK').filter(r => isAktif_(r.AKTIF));
    const profilMap = {};
    profilRows.forEach(r => {
      if (r.KODE) profilMap[String(r.KODE).trim()] = String(r.ISI || '').trim();
    });

    const sonicRows = readSheetObjects_(ss, 'SONIC_AUDIO').filter(r => isAktif_(r.AKTIF));
    const galeriGabungan = filterPilar
      ? readSheetObjects_(ss, 'GALERI_VISUAL').filter(r => isAktif_(r.AKTIF))
      : ambilGaleriLintas5Pilar_(ss, forceRefresh);

    const jejakAll = readSheetObjects_(ss, 'JEJAK_KEGIATAN').filter(r => isAktif_(r.AKTIF));
    const kitabAll = readSheetObjects_(ss, 'PUSTAKA_KITAB').filter(r => isAktif_(r.AKTIF));
    const blokAll = readSheetObjects_(ss, 'BLOK_INFORMASI_CUSTOM')
      .filter(r => isAktif_(r.AKTIF))
      .sort((a, b) => (Number(a.URUTAN) || 99) - (Number(b.URUTAN) || 99));

    const payload = {
      ok: true,
      version: HUB_VERSION,
      updatedAt: new Date().toISOString(),
      syncMeta: {
        masterPetaConnected: true,
        fivePillarGallerySynced: !filterPilar,
        totalGalleryItems: galeriGabungan.length
      },
      assets: {
        logo_header: profilMap.LOGO_HEADER_URL || DEFAULT_LOGO_HEADER,
        logo_footer: profilMap.LOGO_FOOTER_URL || DEFAULT_LOGO_FOOTER
      },
      // Backward-compatible keys untuk Portal Induk (index.html)
      profil: profilRows,
      profilMap: profilMap,
      pilar: readSheetObjects_(ss, 'PILAR_5').filter(r => isAktif_(r.AKTIF)),
      rilisan: readSheetObjects_(ss, 'RILISAN_TERBARU').filter(r => isAktif_(r.AKTIF)),
      galeri: galeriGabungan,
      sonic: sonicRows,
      audio: sonicRows,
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
      ['JJK-02', 'ALL,BROTHERS,SISTERS,MOTHERS,FATHERS,KIDS', '2026', 'Maulid Lintas Generasi', 'Maulid Nabi 1448H/2026M — Talk Show Lintas Generasi & Moresco 05', 'Tema "Menyambung Cinta kepada Rasulullah dari Generasi ke Generasi": Talk Show Sesepuh RT 05, Pemuda Moresco 05 & Ibu-Ibu Majelis, Hadroh Al Muttaqin, Storytelling Kisah Rasul untuk Kids, Mahallul Qiyam & Kembulan.', 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-02-maulid.jpg', 'https://drive.google.com/file/d/1WyBfmA6jqXlAiZh20z3qHXgiWMFZhy7V/view?usp=drivesdk', 'YA', 'YA', 'YA'],
      ['JJK-03', 'ALL,BROTHERS,FATHERS', '2026', 'Operasional Ramadhan', '14 Program Operasional Ramadhan 2026 & Kader Moresco 05', 'Tarawih, Muadzin, Bilal, Tadarus Ba\'da Ashar, Bukber Harian & Akbar (Nuzulul Qur\'an & Muhasabah), Pengajian Remaja, Pesantren Ramadhan (I\'tikaf, Tahajud, Sahur Bersama), Bangunin Sahur, Hadits Ba\'da Subuh, Imam Rawatib, Kerja Bakti 2x/Pekan, Media Sosmed & Zakat.', 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-03-ramadhan.jpg', 'https://drive.google.com/drive/folders/1LNcCluiXxP2_yRsIZG02x72x_6ZFXl8E', 'YA', 'YA', 'YA'],
      ['JJK-04', 'ALL,MOTHERS', '2026', 'Kemitraan & Apresiasi', 'Pembagian Sarana Ibadah Gratis PT Inti Berkah Sejati (IBS)', 'Program pembagian sarana ibadah gratis dari PT Inti Berkah Sejati khusus bagi jamaah Majelis Ibu-Ibu Al Muttaqin pada Selasa, 15 September 2026 di Musholla Al-Muttaqin.', 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-04-ibs.jpg', 'https://drive.google.com/file/d/12f949spHArembH0zIjjtC3mtzV9-Diqo/view?usp=drivesdk', 'YA', 'YA', 'YA'],
      ['JJK-05', 'ALL,KIDS', '2023-2025', 'Syiar Seni Islami', 'Festival Marawis Al Muttaqin Junior (Al Washilah) & Tingkat RPTRA', 'Penampilan tim Marawis santri cilik Musholla Al-Muttaqin pada ajang Festival Marawis Al Washilah dan Festival Marawis Tingkat RPTRA.', 'https://drive.google.com/file/d/1MSZLsOOjJlT-E_zCmjkylupE6s06k80f/view?usp=drivesdk', 'https://drive.google.com/drive/folders/1MNuPnFQXdSH4AbiF3bFreKbsmWQJCYV0', 'YA', 'YA', 'YA'],
      ['JJK-06', 'BROTHERS,SISTERS,KIDS', '2025-2027', 'Pembinaan Rutin', 'Pesantren Ramadhan, Kajian Kitab Dasar & Tahsin Mingguan Remaja', 'Pengajian kitab Safinatunnajah, Aqidatul Awam & Ta\'lim Muta\'allim, Tadarus Ba\'da Ashar, serta program berkelanjutan Absen Ngaji Tahsin Mingguan Remaja menuju Ramadhan 2027.', 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-06-tahsin.jpg', 'https://drive.google.com/drive/folders/1LYxUFtCx8dgF4M_48BastLWxAs9EolPM', 'YA', 'YA', 'YA'],
      ['JJK-07', 'ALL,MOTHERS,FATHERS', '2024-2025', 'Tradisi Majelis', 'Tawaquf Ramadhan 2024–2025 & Silaturahmi Lebaran LMJ 2025', 'Rangkaian penutupan pengajian menjelang Ramadhan (Tawaquf) dan kebersamaan Silaturahmi Lebaran lintas keluarga jamaah Musholla Al-Muttaqin.', 'https://drive.google.com/file/d/1Ncs4J0ZsIbF7w0D-fm9HWEcLlospU5Th/view?usp=drivesdk', 'https://drive.google.com/drive/folders/1MmUGgs4b290wkoTqZcmKXcHk5bCxPJzJ', 'YA', 'YA', 'YA'],
      ['JJK-08', 'ALL,SISTERS,KIDS', '2024-2026', 'Syiar Sholawat', 'Playlist Resmi Sholawat Majelis Ta\'lim Al Muttaqin', 'Kumpulan audio sholawat resmi Majelis Ta\'lim Al Muttaqin untuk pembiasaan cinta Rasul bagi santri, remaja, dan keluarga.', 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-08-sholawat.jpg', 'https://drive.google.com/file/d/1CY8qAdiR1uQzxxgaIezJYgxfFgfkQqoM/view?usp=drivesdk', 'YA', 'YA', 'YA'],
      ['JJK-09', 'BROTHERS,FATHERS', '2024', 'Dokumentasi Prestasi', 'Kebersamaan Tim Bedug Musholla Al-Muttaqin 2024', 'Dokumentasi kekompakan tim bedug pemuda Musholla Al-Muttaqin saat meraih juara pertama tingkat Kecamatan Cengkareng.', 'https://drive.google.com/file/d/1GYddmnJBNQhZ4CxedH1huNUZni85PIx9/view?usp=drivesdk', 'https://drive.google.com/drive/folders/1-9_DWbS-R7pBGJNu0vTZ6yT_SNVKzWoK', 'YA', 'YA', 'YA'],
      ['JJK-10', 'ALL,KIDS', '2026', 'Video Edukasi & Lomba', 'Produk Al Muttaqin — Video Edukasi & Lomba Santri Kids', 'Kumpulan video edukasi islami (Wudhu, Rakaat Sholat, Arah Kiblat, Hewan Qurban, Harakat Hijaiyah, Manasik Haji, 25 Nama Nabi, Bulan Hijriyah) serta dokumentasi Lomba Adzan, Tahsin Al-Alaq, Hafalan Surah Pendek, Mewarnai & Pawai Muharram.', 'https://drive.google.com/file/d/1-CelWXekM6ED0p8L8TaJKANmfSzGyc6O/view?usp=drivesdk', 'https://drive.google.com/drive/folders/1GcOkYxxZYHIJVYH4Oih42uH8Bn4-PBos', 'YA', 'YA', 'YA']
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
        const isZeroFacePilar = /MOTHERS|SISTERS|IBU|MUSLIMAH/i.test(pilar + ' ' + sname);
        let autoThumb = cariThumbnailTerbaikDiFolder_(sub, isZeroFacePilar);
        if (!autoThumb) autoThumb = pilihThumbnailEditorialFallback_(sname, pilar);
        const zeroFaceOk = (isZeroFacePilar && autoThumb.indexOf('/assets/jejak/') === -1) ? 'TIDAK' : 'YA';
        shJejak.appendRow([kode, pilar, tahun, 'Arsip Kegiatan Auto-Sync', sname, 'Dokumentasi & arsip kegiatan Majelis Ta\'lim Al Muttaqin terdeteksi otomatis dari Google Drive.', autoThumb, url, zeroFaceOk, 'TIDAK', 'YA']);
        existingJejakIds.add(sid);
        addedJejak++;
        logAudit_(shLog, pilar, 'AUTO_JEJAK', sname, url);
      }
    }
  });

  // C. Backfill otomatis thumbnail kosong pada baris JEJAK_KEGIATAN yang sudah ada
  let backfilledThumbs = 0;
  if (shJejak && shJejak.getLastRow() > 1) {
    const jData = shJejak.getDataRange().getValues();
    const hdr = jData[0].map(h => String(h || '').trim().toUpperCase());
    const idxPilar = hdr.indexOf('PILAR');
    const idxJudul = hdr.indexOf('JUDUL');
    const idxFoto = hdr.indexOf('FOTO_URL');
    const idxArsip = hdr.indexOf('LINK_ARSIP');
    if (idxFoto !== -1 && idxArsip !== -1) {
      for (let r = 1; r < jData.length; r++) {
        const curFoto = String(jData[r][idxFoto] || '').trim();
        if (curFoto) continue;
        const linkArsip = String(jData[r][idxArsip] || '').trim();
        const judul = idxJudul !== -1 ? String(jData[r][idxJudul] || '') : '';
        const pilar = idxPilar !== -1 ? String(jData[r][idxPilar] || '') : '';
        const isZeroFacePilar = /MOTHERS|SISTERS|IBU|MUSLIMAH/i.test(pilar + ' ' + judul);
        let foundThumb = '';
        const folderMatch = linkArsip.match(/folders\/([a-zA-Z0-9_-]{15,})/);
        if (folderMatch) {
          try {
            const fObj = DriveApp.getFolderById(folderMatch[1]);
            foundThumb = cariThumbnailTerbaikDiFolder_(fObj, isZeroFacePilar);
          } catch (e) {}
        }
        if (!foundThumb) foundThumb = pilihThumbnailEditorialFallback_(judul, pilar);
        if (foundThumb) {
          shJejak.getRange(r + 1, idxFoto + 1).setValue(foundThumb);
          backfilledThumbs++;
        }
      }
    }
  }

  try {
    SpreadsheetApp.getUi().alert('✅ Auto-Sync Selesai!\n• Kitab PDF baru ditambahkan: ' + addedKitab + '\n• Folder kegiatan baru ditambahkan: ' + addedJejak + '\n• Thumbnail dokumentasi kosong dilengkapi otomatis: ' + backfilledThumbs);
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


/**
 * ============================================================================
 * AGREGATOR GALERI OTOMATIS LINTAS 5 PILAR (KIDS, BROTHERS, SISTERS, MOTHERS, FATHERS)
 * Membaca langsung dari ke-5 Spreadsheet CMS Pilar & menggabungkannya dengan
 * tab GALERI_VISUAL induk (dengan cache 5 menit agar tetap super cepat).
 * ============================================================================
 */
function ambilGaleriLintas5Pilar_(ssInduk, forceRefresh) {
  const cacheKey = 'AL_MUTTAQIN_GALERI_5PILAR_V24';
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try {
      const cached = cache.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (e) {}
  }

  const out = [];
  const seenKey = {};

  function normKey_(url, judul) {
    const u = String(url || '').trim();
    const m = u.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || u.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    if (m) return 'DRV:' + m[1];
    if (u) return 'URL:' + u.toLowerCase();
    return 'TTL:' + String(judul || '').trim().toLowerCase();
  }

  function pushItem_(item) {
    const img = String(item.GAMBAR_URL || '').trim();
    if (!img) return;
    const k = normKey_(img, item.JUDUL);
    if (seenKey[k]) return;
    seenKey[k] = true;
    out.push(item);
  }

  function prefixKids_(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    return KIDS_BASE_URL + u.replace(/^\/+/, '');
  }

  // 0. Item unggulan dari tab GALERI_VISUAL induk
  readSheetObjects_(ssInduk, 'GALERI_VISUAL').filter(r => isAktif_(r.AKTIF)).forEach(g => {
    pushItem_({
      PILAR: String(g.PILAR || 'INDUK').toUpperCase(),
      KATEGORI: String(g.KATEGORI || 'VISUAL').toUpperCase(),
      JUDUL: String(g.JUDUL || '').trim(),
      KETERANGAN: String(g.KETERANGAN || '').trim(),
      GAMBAR_URL: String(g.GAMBAR_URL || '').trim(),
      STATUS_VISUAL: String(g.STATUS_VISUAL || 'FINAL').toUpperCase(),
      LINK_TUJUAN: String(g.LINK_TUJUAN || '#').trim()
    });
  });

  // 1. PILAR 01 — KIDS (BUKU + GAMES + LAGU_LIRIK + MERCH)
  try {
    const ssKids = SpreadsheetApp.openById(PILLAR_CMS_IDS.KIDS);
    readSheetObjects_(ssKids, 'BUKU').filter(r => isAktif_(r.AKTIF)).forEach(b => {
      const img = prefixKids_(b.GAMBAR_COVER);
      if (!img) return;
      pushItem_({
        PILAR: 'KIDS',
        KATEGORI: 'BUKU',
        JUDUL: (b.NO ? 'Buku ' + b.NO + ': ' : '') + String(b.JUDUL || '').trim(),
        KETERANGAN: [b.NAMA_KLASTER, b.HALAMAN, b.STATUS].filter(Boolean).join(' • '),
        GAMBAR_URL: img,
        STATUS_VISUAL: String(b.STATUS_VISUAL || 'FINAL').toUpperCase(),
        LINK_TUJUAN: KIDS_BASE_URL + '#katalog'
      });
    });
    readSheetObjects_(ssKids, 'GAMES').filter(r => isAktif_(r.AKTIF)).forEach(gm => {
      const img = prefixKids_(gm.GAMBAR);
      if (!img) return;
      pushItem_({
        PILAR: 'KIDS',
        KATEGORI: 'GAME',
        JUDUL: String(gm.JUDUL || '').trim(),
        KETERANGAN: String(gm.DESKRIPSI || gm.BADGE || '').trim(),
        GAMBAR_URL: img,
        STATUS_VISUAL: 'FINAL',
        LINK_TUJUAN: String(gm.URL || KIDS_BASE_URL + '#game').trim()
      });
    });
    readSheetObjects_(ssKids, 'LAGU_LIRIK').filter(r => isAktif_(r.AKTIF)).forEach(lg => {
      const img = prefixKids_(lg.URL_POSTER_PNG);
      if (!img) return;
      pushItem_({
        PILAR: 'KIDS',
        KATEGORI: 'POSTER',
        JUDUL: 'Poster Lirik: ' + String(lg.JUDUL || '').trim(),
        KETERANGAN: String(lg.SUBJUDUL || lg.TEMPO_DURASI || '').trim(),
        GAMBAR_URL: img,
        STATUS_VISUAL: 'FINAL',
        LINK_TUJUAN: KIDS_BASE_URL
      });
    });
    readSheetObjects_(ssKids, 'MERCH').filter(r => isAktif_(r.AKTIF)).forEach(m => {
      const img = prefixKids_(m.GAMBAR);
      if (!img) return;
      pushItem_({
        PILAR: 'KIDS',
        KATEGORI: 'PRODUK',
        JUDUL: String(m.NAMA_PRODUK || '').trim(),
        KETERANGAN: String(m.SPESIFIKASI || m.NAMA_KLASTER || '').trim(),
        GAMBAR_URL: img,
        STATUS_VISUAL: String(m.STATUS_VISUAL || 'ILUSTRASI').toUpperCase(),
        LINK_TUJUAN: KIDS_BASE_URL + '#merchandise'
      });
    });
  } catch (e) {}

  // 2. PILAR 02 — BROTHERS (GALERI_POSTER + KATALOG_BUKU ber-cover)
  try {
    const ssBro = SpreadsheetApp.openById(PILLAR_CMS_IDS.BROTHERS);
    readSheetObjects_(ssBro, 'GALERI_POSTER').forEach(g => {
      const st = String(g.STATUS || 'FINAL').toUpperCase();
      if (st === 'NONAKTIF' || st === 'TIDAK') return;
      pushItem_({
        PILAR: 'BROTHERS',
        KATEGORI: String(g.KATEGORI || 'VISUAL').toUpperCase(),
        JUDUL: String(g.JUDUL || '').trim(),
        KETERANGAN: String(g.DESKRIPSI || '').trim(),
        GAMBAR_URL: String(g.LINK_GAMBAR_DRIVE || '').trim(),
        STATUS_VISUAL: st === 'ILUSTRASI' ? 'ILUSTRASI' : 'FINAL',
        LINK_TUJUAN: 'al-muttaqin-brothers.html#galeri'
      });
    });
    readSheetObjects_(ssBro, 'KATALOG_BUKU').forEach(b => {
      if (!b.LINK_COVER_DRIVE) return;
      pushItem_({
        PILAR: 'BROTHERS',
        KATEGORI: 'BUKU',
        JUDUL: (b.KODE_SERI ? b.KODE_SERI + ': ' : '') + String(b.JUDUL_BUKU || '').trim(),
        KETERANGAN: String(b.SUB_JUDUL || b.DESKRIPSI || '').trim(),
        GAMBAR_URL: String(b.LINK_COVER_DRIVE || '').trim(),
        STATUS_VISUAL: 'FINAL',
        LINK_TUJUAN: 'al-muttaqin-brothers.html#buku'
      });
    });
  } catch (e) {}

  // 3. PILAR 03 — SISTERS (GALERI_POSTER + KATALOG_BUKU ber-cover)
  try {
    const ssSis = SpreadsheetApp.openById(PILLAR_CMS_IDS.SISTERS);
    readSheetObjects_(ssSis, 'GALERI_POSTER').forEach(g => {
      const st = String(g.STATUS || 'FINAL').toUpperCase();
      if (st === 'NONAKTIF' || st === 'TIDAK') return;
      pushItem_({
        PILAR: 'SISTERS',
        KATEGORI: String(g.KATEGORI || 'VISUAL').toUpperCase(),
        JUDUL: String(g.JUDUL || '').trim(),
        KETERANGAN: String(g.DESKRIPSI || '').trim(),
        GAMBAR_URL: String(g.LINK_GAMBAR_DRIVE || '').trim(),
        STATUS_VISUAL: st === 'ILUSTRASI' ? 'ILUSTRASI' : 'FINAL',
        LINK_TUJUAN: 'al-muttaqin-sisters.html#galeri'
      });
    });
    readSheetObjects_(ssSis, 'KATALOG_BUKU').forEach(b => {
      if (!b.LINK_COVER_DRIVE) return;
      pushItem_({
        PILAR: 'SISTERS',
        KATEGORI: 'BUKU',
        JUDUL: (b.KODE_SERI ? b.KODE_SERI + ': ' : '') + String(b.JUDUL_BUKU || '').trim(),
        KETERANGAN: String(b.SUB_JUDUL || b.DESKRIPSI || '').trim(),
        GAMBAR_URL: String(b.LINK_COVER_DRIVE || '').trim(),
        STATUS_VISUAL: 'FINAL',
        LINK_TUJUAN: 'al-muttaqin-sisters.html#buku'
      });
    });
  } catch (e) {}

  // 4. PILAR 04 — MOTHERS (GALERI_POSTER + KATALOG_BUKU FINAL)
  try {
    const ssMom = SpreadsheetApp.openById(PILLAR_CMS_IDS.MOTHERS);
    readSheetObjects_(ssMom, 'GALERI_POSTER').filter(r => isAktif_(r.AKTIF)).forEach(g => {
      pushItem_({
        PILAR: 'MOTHERS',
        KATEGORI: String(g.KATEGORI || 'POSTER').toUpperCase(),
        JUDUL: String(g.JUDUL || '').trim(),
        KETERANGAN: String(g.KETERANGAN || '').trim(),
        GAMBAR_URL: String(g.GAMBAR_URL || '').trim(),
        STATUS_VISUAL: String(g.STATUS_VISUAL || 'FINAL').toUpperCase(),
        LINK_TUJUAN: 'al-muttaqin-mothers.html#galeri'
      });
    });
    readSheetObjects_(ssMom, 'KATALOG_BUKU').filter(r => isAktif_(r.AKTIF) && String(r.STATUS_VISUAL || '').toUpperCase() === 'FINAL').forEach(b => {
      pushItem_({
        PILAR: 'MOTHERS',
        KATEGORI: 'BUKU',
        JUDUL: (b.KODE ? b.KODE + ': ' : '') + String(b.JUDUL || '').trim(),
        KETERANGAN: String(b.DESKRIPSI || '').trim(),
        GAMBAR_URL: String(b.GAMBAR_URL || '').trim(),
        STATUS_VISUAL: 'FINAL',
        LINK_TUJUAN: 'al-muttaqin-mothers.html#katalog'
      });
    });
  } catch (e) {}

  // 5. PILAR 05 — FATHERS (GALERI_POSTER + KATALOG_BUKU FINAL)
  try {
    const ssFth = SpreadsheetApp.openById(PILLAR_CMS_IDS.FATHERS);
    readSheetObjects_(ssFth, 'GALERI_POSTER').filter(r => isAktif_(r.AKTIF)).forEach(g => {
      pushItem_({
        PILAR: 'FATHERS',
        KATEGORI: String(g.KATEGORI || 'POSTER').toUpperCase(),
        JUDUL: String(g.JUDUL || '').trim(),
        KETERANGAN: String(g.KETERANGAN || '').trim(),
        GAMBAR_URL: String(g.GAMBAR_URL || '').trim(),
        STATUS_VISUAL: String(g.STATUS_VISUAL || 'FINAL').toUpperCase(),
        LINK_TUJUAN: 'al-muttaqin-fathers.html#galeri'
      });
    });
    readSheetObjects_(ssFth, 'KATALOG_BUKU').filter(r => isAktif_(r.AKTIF) && String(r.STATUS_VISUAL || '').toUpperCase() === 'FINAL').forEach(b => {
      pushItem_({
        PILAR: 'FATHERS',
        KATEGORI: 'BUKU',
        JUDUL: (b.KODE ? b.KODE + ': ' : '') + String(b.JUDUL || '').trim(),
        KETERANGAN: String(b.DESKRIPSI || '').trim(),
        GAMBAR_URL: String(b.GAMBAR_URL || '').trim(),
        STATUS_VISUAL: 'FINAL',
        LINK_TUJUAN: 'al-muttaqin-fathers.html#katalog'
      });
    });
  } catch (e) {}

  // 6. Produk Studio Realistis Ummahat Series (Mothers) & Qawwam Series (Fathers) — Zero SVG
  const STUDIO_BASE = 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/merch/';
  const STUDIO_MERCH_ITEMS = [
    { PILAR: 'MOTHERS', KATEGORI: 'PRODUK', JUDUL: 'Totebag Kanvas Premium "Taman Surga Ummahat"', KETERANGAN: 'Kanvas twill ivory bordir emas sage & mauve • Edisi Majelis Ibu-Ibu', GAMBAR_URL: STUDIO_BASE + 'ummahat-01-totebag.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-mothers.html#merchandise' },
    { PILAR: 'MOTHERS', KATEGORI: 'PRODUK', JUDUL: 'Mukena Travel Silky Sage & Pouch Bordir', KETERANGAN: 'Armani silk lembut + pouch resleting mini emas • Zero Face Muslimah', GAMBAR_URL: STUDIO_BASE + 'ummahat-02-mukena.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-mothers.html#merchandise' },
    { PILAR: 'MOTHERS', KATEGORI: 'PRODUK', JUDUL: 'Sajadah Travel Saku & Tasbih Mutiara 33', KETERANGAN: 'Sajadah lipat motif mihrab sage-gold + tasbih mutiara ivory', GAMBAR_URL: STUDIO_BASE + 'ummahat-03-sajadah.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-mothers.html#merchandise' },
    { PILAR: 'MOTHERS', KATEGORI: 'PRODUK', JUDUL: 'Tumbler Vacuum Stainless "Majelis Ummahat"', KETERANGAN: '500ml matte sage green dengan grafir laser emas anti-karat', GAMBAR_URL: STUDIO_BASE + 'ummahat-04-tumbler.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-mothers.html#merchandise' },
    { PILAR: 'MOTHERS', KATEGORI: 'PRODUK', JUDUL: 'Buku Catatan Kajian & Jurnal Doa Ummahat', KETERANGAN: 'Hardcover linen mauve-ivory emboss emas A5 • 160 halaman', GAMBAR_URL: STUDIO_BASE + 'ummahat-05-jurnal.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-mothers.html#merchandise' },
    { PILAR: 'MOTHERS', KATEGORI: 'PRODUK', JUDUL: 'Lanyard & Pin Bros Pengurus Majelis Ibu-Ibu', KETERANGAN: 'Tali satin sage-gold & bros enamel bundar elegan', GAMBAR_URL: STUDIO_BASE + 'ummahat-06-lanyard.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-mothers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Baju Koko / Kurta Qawwam Deep Emerald', KETERANGAN: 'Katun Toyobo premium • Monogram kecil di dada kiri, punggung polos bersih', GAMBAR_URL: STUDIO_BASE + 'qawwam-01-koko.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Peci Songkok Nasional & Peci Rajut Qawwam', KETERANGAN: 'Beludru hitam AC + peci rajut tebal charcoal-emerald', GAMBAR_URL: STUDIO_BASE + 'qawwam-02-peci.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Sarung Tenun Premium "Qawwam Series"', KETERANGAN: 'Motif geometris deep emerald, charcoal & garis tipis emas', GAMBAR_URL: STUDIO_BASE + 'qawwam-03-sarung.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Sajadah Travel Saku & Tasbih Kayu Kokka 33', KETERANGAN: 'Sajadah lipat charcoal-emerald + tasbih kokka cokelat tua', GAMBAR_URL: STUDIO_BASE + 'qawwam-04-sajadah.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Tumbler Vacuum Matte Charcoal "Majelis Qawwam"', KETERANGAN: '500ml stainless steel matte charcoal dengan grafir laser emas', GAMBAR_URL: STUDIO_BASE + 'qawwam-05-tumbler.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Buku Catatan Kajian & Jurnal Pemimpin Keluarga', KETERANGAN: 'Hardcover kulit sintetis charcoal-emerald emboss emas A5', GAMBAR_URL: STUDIO_BASE + 'qawwam-06-jurnal.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'FATHERS', KATEGORI: 'PRODUK', JUDUL: 'Lanyard & ID Card Panitia / Pengurus Bapak-Bapak', KETERANGAN: 'Lanyard emerald-gold + holder kulit charcoal premium', GAMBAR_URL: STUDIO_BASE + 'qawwam-07-lanyard.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-fathers.html#merchandise' },
    { PILAR: 'BROTHERS', KATEGORI: 'PRODUK', JUDUL: 'Rompi Lapangan (Field Vest) Brothers', KETERANGAN: 'Dark Slate Charcoal bordir perisai emas dada kiri • Tanpa sablon punggung', GAMBAR_URL: STUDIO_BASE + 'brothers-01-vest.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-brothers.html#merch' },
    { PILAR: 'BROTHERS', KATEGORI: 'PRODUK', JUDUL: 'Kaus Polo Al Muttaqin Brothers', KETERANGAN: 'Warm Cream Ivory & Dark Slate katun adem • Bordir perisai dada kiri', GAMBAR_URL: STUDIO_BASE + 'brothers-02-polo.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-brothers.html#merch' },
    { PILAR: 'BROTHERS', KATEGORI: 'PRODUK', JUDUL: 'Topi Miki Hat & Pin Monogram Brothers', KETERANGAN: 'Miki hat hitam-emerald + pin logam emas Rub el Hizb 20mm', GAMBAR_URL: STUDIO_BASE + 'brothers-03-mikihat.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-brothers.html#merch' },
    { PILAR: 'BROTHERS', KATEGORI: 'PRODUK', JUDUL: 'Tumbler Matte Black Brothers', KETERANGAN: 'Stainless steel matte black grafir laser perisai Amber Gold', GAMBAR_URL: STUDIO_BASE + 'brothers-04-tumbler.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-brothers.html#merch' },
    { PILAR: 'BROTHERS', KATEGORI: 'PRODUK', JUDUL: 'Tote Bag Kanvas Emerald & Stiker Vinyl', KETERANGAN: 'Kanvas Deep Emerald + paket stiker vinyl die-cut pemuda', GAMBAR_URL: STUDIO_BASE + 'brothers-05-totebag.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-brothers.html#merch' },
    { PILAR: 'BROTHERS', KATEGORI: 'PRODUK', JUDUL: 'ID Card Panitia & Lanyard Emerald-Gold', KETERANGAN: 'Lanyard tenun Emerald-Gold + holder kulit slate panitia PHBI', GAMBAR_URL: STUDIO_BASE + 'brothers-06-lanyard.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-brothers.html#merch' },
    { PILAR: 'SISTERS', KATEGORI: 'PRODUK', JUDUL: 'Pin / Bros Hijab Magnetik Sisters', KETERANGAN: 'Champagne Gold beraksen enamel Dusty Rose • Pengait magnet aman serat hijab', GAMBAR_URL: STUDIO_BASE + 'sisters-01-bros.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-sisters.html#merch' },
    { PILAR: 'SISTERS', KATEGORI: 'PRODUK', JUDUL: 'Tote Bag Kajian Linen-Kanvas Sisters', KETERANGAN: 'Alabaster Ivory berpanel Sage Green bordir archway emas', GAMBAR_URL: STUDIO_BASE + 'sisters-02-totebag.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-sisters.html#merch' },
    { PILAR: 'SISTERS', KATEGORI: 'PRODUK', JUDUL: 'Notebook / Jurnal Taklim A5 Sisters', KETERANGAN: 'Hardcover linen Dusty Rose & Sage Green emboss foil emas', GAMBAR_URL: STUDIO_BASE + 'sisters-03-notebook.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-sisters.html#merch' },
    { PILAR: 'SISTERS', KATEGORI: 'PRODUK', JUDUL: 'Tumbler Matte Ivory Archway Sisters', KETERANGAN: '500ml matte ivory pola archway Champagne Gold & tutup Sage', GAMBAR_URL: STUDIO_BASE + 'sisters-04-tumbler.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-sisters.html#merch' },
    { PILAR: 'SISTERS', KATEGORI: 'PRODUK', JUDUL: 'Stiker Die-Cut Muslimah Faceless', KETERANGAN: 'Paket stiker vinyl palet Sage–Dusty Rose • 100% Zero Face Muslimah', GAMBAR_URL: STUDIO_BASE + 'sisters-05-stiker.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-sisters.html#merch' },
    { PILAR: 'SISTERS', KATEGORI: 'PRODUK', JUDUL: 'ID Card & Lanyard Pengurus Dusty Rose', KETERANGAN: 'Lanyard satin Dusty Rose trim emas + holder Alabaster Ivory', GAMBAR_URL: STUDIO_BASE + 'sisters-06-lanyard.jpg', STATUS_VISUAL: 'ILUSTRASI', LINK_TUJUAN: 'al-muttaqin-sisters.html#merch' }
  ];
  STUDIO_MERCH_ITEMS.forEach(item => pushItem_(item));

  try {
    const serialized = JSON.stringify(out);
    if (serialized.length < 95000) cache.put(cacheKey, serialized, 300);
  } catch (e) {}
  return out;
}


/**
 * Mencari foto/video terbaik di dalam folder (hingga 1 tingkat subfolder)
 * untuk dijadikan thumbnail otomatis pada tab JEJAK_KEGIATAN.
 * Mematuhi protokol Zero Face Muslimah untuk pilar SISTERS & MOTHERS.
 */
function cariThumbnailTerbaikDiFolder_(folder, isZeroFacePilar) {
  function scanFiles_(fld) {
    const imgs = [];
    const vids = [];
    const files = fld.getFiles();
    while (files.hasNext()) {
      const fl = files.next();
      const mt = String(fl.getMimeType() || '').toLowerCase();
      const nm = String(fl.getName() || '').toLowerCase();
      if (isZeroFacePilar) {
        // Hanya pilih poster/flyer/banner/cover/pdf aman (bukan foto wajah jamaah)
        if ((mt.indexOf('image/') === 0 || mt.indexOf('pdf') >= 0) && /poster|flyer|banner|cover|undangan|surat|katalog|logo|hadiah/i.test(nm)) {
          imgs.push(fl);
        }
      } else {
        if (mt.indexOf('image/') === 0) imgs.push(fl);
        else if (mt.indexOf('video/') === 0) vids.push(fl);
      }
    }
    if (imgs.length > 0) return imgs[0];
    if (vids.length > 0) return vids[0];
    return null;
  }

  let best = scanFiles_(folder);
  if (!best) {
    const subs = folder.getFolders();
    let checked = 0;
    while (subs.hasNext() && checked < 6) {
      checked++;
      best = scanFiles_(subs.next());
      if (best) break;
    }
  }
  if (best) {
    try { best.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    return best.getUrl();
  }
  return '';
}

function pilihThumbnailEditorialFallback_(judul, pilar) {
  const base = 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/';
  const txt = (String(judul || '') + ' ' + String(pilar || '')).toLowerCase();
  if (/sholawat|hadroh|marawis|audio|playlist/.test(txt)) return base + 'jjk-08-sholawat.jpg';
  if (/ibs|hadiah|sarana ibadah|mukena|sajadah|ibu|mothers|sisters|muslimah/.test(txt)) return base + 'jjk-04-ibs.jpg';
  if (/tahsin|kitab|pesantren|ngaji|remaja/.test(txt)) return base + 'jjk-06-tahsin.jpg';
  if (/ramadhan|tarawih|bukber|sahur|tawaquf|lebaran/.test(txt)) return base + 'jjk-03-ramadhan.jpg';
  return base + 'jjk-02-maulid.jpg';
}

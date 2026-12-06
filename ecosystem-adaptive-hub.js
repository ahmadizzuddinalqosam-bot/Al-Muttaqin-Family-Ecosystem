/**
 * ============================================================================
 * AL MUTTAQIN ECOSYSTEM — SUPER-ADAPTIVE UNIVERSAL HUB ENGINE (v2.0)
 * ============================================================================
 * Dimuat otomatis oleh SELURUH 6 PORTAL WEB (Induk, Kids, Brothers, Sisters,
 * Mothers, Fathers). Membaca data dinamis dari CMS Master Family Ecosystem
 * (tab JEJAK_KEGIATAN, PUSTAKA_KITAB, BLOK_INFORMASI_CUSTOM, dan aset logo).
 *
 * Keunggulan Zero-GitHub:
 * - Tambah kegiatan, prestasi, kitab PDF, atau pengumuman baru di Google Sheets
 *   (atau via obrolan Gemini / Auto-Sync Drive) -> langsung tampil otomatis di
 *   portal pilar yang sesuai, TANPA perlu upload ulang GitHub!
 * - Otomatis menyesuaikan tema warna & sudut (sharp vs soft) tiap pilar.
 * - Otomatis menjaga 100% Zero Face Muslimah pada pilar SISTERS & MOTHERS.
 * ============================================================================
 */
(function () {
  'use strict';

  const CACHE_KEY = 'am_super_adaptive_hub_v2';
  const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit (bypass via ?refresh=1)

  const FALLBACK_HUB = {
    assets: {
      logo_header: 'https://ahmadizzuddinalqosam-bot.github.io/al-muttaqin-kids/assets/logo/LOGO_AL_MUTTAQIN_MASTER_RESOLUSI_2000PX_TRANSPARAN.png',
      logo_footer: 'https://ahmadizzuddinalqosam-bot.github.io/al-muttaqin-kids/assets/logo/LOGO_AL_MUTTAQIN_MASTER_RESOLUSI_2000PX_PUTIH.png'
    },
    blok_custom: [],
    jejak: [
      { KODE: 'JJK-01', PILAR: 'ALL,BROTHERS,FATHERS', TAHUN: '2024', KATEGORI: 'Prestasi Kecamatan', JUDUL: 'Juara I Festival Bedug Kecamatan Cengkareng 2024', RINGKASAN: 'Tim pemuda Musholla Al-Muttaqin meraih Juara I Festival Bedug Tingkat Kecamatan Cengkareng, Jakarta Barat Tahun 2024 beserta hadiah pembinaan Rp2.500.000.', FOTO_URL: 'https://drive.google.com/file/d/1G_WOCuhef7NTgM9sbH1nKhWZP-sLkEt0/view?usp=drivesdk', LINK_ARSIP: 'https://drive.google.com/drive/folders/1-9_DWbS-R7pBGJNu0vTZ6yT_SNVKzWoK', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-02', PILAR: 'ALL,BROTHERS,SISTERS,MOTHERS,FATHERS,KIDS', TAHUN: '2026', KATEGORI: 'Maulid Lintas Generasi', JUDUL: 'Maulid Nabi 1448H/2026M — Talk Show Lintas Generasi & Moresco 05', RINGKASAN: 'Tema "Menyambung Cinta kepada Rasulullah dari Generasi ke Generasi": Talk Show Sesepuh RT 05, Pemuda Moresco 05 & Ibu-Ibu Majelis, Hadroh Al Muttaqin, Storytelling Kisah Rasul untuk Kids, Mahallul Qiyam & Kembulan.', FOTO_URL: 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-02-maulid.jpg', LINK_ARSIP: 'https://drive.google.com/file/d/1WyBfmA6jqXlAiZh20z3qHXgiWMFZhy7V/view?usp=drivesdk', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-03', PILAR: 'ALL,BROTHERS,FATHERS', TAHUN: '2026', KATEGORI: 'Operasional Ramadhan', JUDUL: '14 Program Operasional Ramadhan 2026 & Kader Moresco 05', RINGKASAN: 'Tarawih, Muadzin, Bilal, Tadarus Ba\'da Ashar, Bukber Harian & Akbar (Nuzulul Qur\'an & Muhasabah), Pengajian Remaja, Pesantren Ramadhan (I\'tikaf, Tahajud, Sahur Bersama), Bangunin Sahur, Hadits Ba\'da Subuh, Imam Rawatib, Kerja Bakti 2x/Pekan, Media Sosmed & Zakat.', FOTO_URL: 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-03-ramadhan.jpg', LINK_ARSIP: 'https://drive.google.com/drive/folders/1LNcCluiXxP2_yRsIZG02x72x_6ZFXl8E', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-04', PILAR: 'ALL,MOTHERS', TAHUN: '2026', KATEGORI: 'Kemitraan & Apresiasi', JUDUL: 'Pembagian Sarana Ibadah Gratis PT Inti Berkah Sejati (IBS)', RINGKASAN: 'Program pembagian sarana ibadah gratis dari PT Inti Berkah Sejati khusus bagi jamaah Majelis Ibu-Ibu Al Muttaqin pada Selasa, 15 September 2026 di Musholla Al-Muttaqin.', FOTO_URL: 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-04-ibs.jpg', LINK_ARSIP: 'https://drive.google.com/file/d/12f949spHArembH0zIjjtC3mtzV9-Diqo/view?usp=drivesdk', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-05', PILAR: 'ALL,KIDS', TAHUN: '2023-2025', KATEGORI: 'Syiar Seni Islami', JUDUL: 'Festival Marawis Al Muttaqin Junior (Al Washilah) & Tingkat RPTRA', RINGKASAN: 'Penampilan tim Marawis santri cilik Musholla Al-Muttaqin pada ajang Festival Marawis Al Washilah dan Festival Marawis Tingkat RPTRA.', FOTO_URL: 'https://drive.google.com/file/d/1MSZLsOOjJlT-E_zCmjkylupE6s06k80f/view?usp=drivesdk', LINK_ARSIP: 'https://drive.google.com/drive/folders/1MNuPnFQXdSH4AbiF3bFreKbsmWQJCYV0', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-06', PILAR: 'BROTHERS,SISTERS,KIDS', TAHUN: '2025-2027', KATEGORI: 'Pembinaan Rutin', JUDUL: 'Pesantren Ramadhan, Kajian Kitab Dasar & Tahsin Mingguan Remaja', RINGKASAN: 'Pengajian kitab Safinatunnajah, Aqidatul Awam & Ta\'lim Muta\'allim, Tadarus Ba\'da Ashar, serta program berkelanjutan Absen Ngaji Tahsin Mingguan Remaja menuju Ramadhan 2027.', FOTO_URL: 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-06-tahsin.jpg', LINK_ARSIP: 'https://drive.google.com/drive/folders/1LYxUFtCx8dgF4M_48BastLWxAs9EolPM', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-07', PILAR: 'ALL,MOTHERS,FATHERS', TAHUN: '2024-2025', KATEGORI: 'Tradisi Majelis', JUDUL: 'Tawaquf Ramadhan 2024–2025 & Silaturahmi Lebaran LMJ 2025', RINGKASAN: 'Rangkaian penutupan pengajian menjelang Ramadhan (Tawaquf) dan kebersamaan Silaturahmi Lebaran lintas keluarga jamaah Musholla Al-Muttaqin.', FOTO_URL: 'https://drive.google.com/file/d/1Ncs4J0ZsIbF7w0D-fm9HWEcLlospU5Th/view?usp=drivesdk', LINK_ARSIP: 'https://drive.google.com/drive/folders/1MmUGgs4b290wkoTqZcmKXcHk5bCxPJzJ', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-08', PILAR: 'ALL,SISTERS,KIDS', TAHUN: '2024-2026', KATEGORI: 'Syiar Sholawat', JUDUL: 'Playlist Resmi Sholawat Majelis Ta\'lim Al Muttaqin', RINGKASAN: 'Kumpulan audio sholawat resmi Majelis Ta\'lim Al Muttaqin untuk pembiasaan cinta Rasul bagi santri, remaja, dan keluarga.', FOTO_URL: 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/jjk-08-sholawat.jpg', LINK_ARSIP: 'https://drive.google.com/file/d/1CY8qAdiR1uQzxxgaIezJYgxfFgfkQqoM/view?usp=drivesdk', ZERO_FACE_OK: 'YA', AKTIF: 'YA' },
      { KODE: 'JJK-10', PILAR: 'ALL,KIDS', TAHUN: '2026', KATEGORI: 'Video Edukasi & Lomba', JUDUL: 'Produk Al Muttaqin — Video Edukasi & Lomba Santri Kids', RINGKASAN: 'Kumpulan video edukasi islami (Wudhu, Rakaat Sholat, Arah Kiblat, Hewan Qurban, Harakat Hijaiyah, Manasik Haji, 25 Nama Nabi, Bulan Hijriyah) serta dokumentasi Lomba Adzan, Tahsin Al-Alaq, Hafalan Surah Pendek, Mewarnai & Pawai Muharram.', FOTO_URL: 'https://drive.google.com/file/d/1-CelWXekM6ED0p8L8TaJKANmfSzGyc6O/view?usp=drivesdk', LINK_ARSIP: 'https://drive.google.com/drive/folders/1GcOkYxxZYHIJVYH4Oih42uH8Bn4-PBos', ZERO_FACE_OK: 'YA', AKTIF: 'YA' }
    ],
    kitab: [
      { KODE: 'KTB-01', PILAR: 'ALL,KIDS,BROTHERS,SISTERS,MOTHERS,FATHERS', KATEGORI: 'Mushaf Resmi', JUDUL: 'Al-Qur\'an Kemenag Edisi Penyempurnaan 2019', DESKRIPSI: 'Mushaf Al-Qur\'an digital resmi untuk pendamping Tadarus Ba\'da Ashar, Tahsin Mingguan, dan Halaqah Tadabbur.', LINK_PDF_DRIVE: 'https://drive.google.com/file/d/1APyNj-WQ5jwjKKDjGI6ety2XZC16q0Cd/view?usp=drivesdk', AKTIF: 'YA' },
      { KODE: 'KTB-02', PILAR: 'ALL,BROTHERS,SISTERS,MOTHERS,FATHERS', KATEGORI: 'Fiqih Syafi\'i', JUDUL: 'Feqih Trendy (Terjemah Matan Ghoyah wa Taqrib)', DESKRIPSI: 'Ringkasan fiqih ibadah praktis Mazhab Syafi\'i (thaharah, sholat, puasa, muamalah) yang mudah dipahami.', LINK_PDF_DRIVE: 'https://drive.google.com/file/d/1m1-kn0LKVKHy9rBYCK7t_ny-y9G0MS9I/view?usp=drivesdk', AKTIF: 'YA' },
      { KODE: 'KTB-03', PILAR: 'ALL,BROTHERS,FATHERS', KATEGORI: 'Kepemimpinan', JUDUL: 'Leadership Fundamental', DESKRIPSI: 'Panduan kepemimpinan, manajemen kepanitiaan PHBI, dan disiplin kaderisasi pemuda & pengurus musholla.', LINK_PDF_DRIVE: 'https://drive.google.com/file/d/1lsUdQwacX8wvsWWH0Y3CTd2E0qYY38EA/view?usp=drivesdk', AKTIF: 'YA' },
      { KODE: 'KTB-04', PILAR: 'ALL,SISTERS,MOTHERS,FATHERS', KATEGORI: 'Fikih Keluarga', JUDUL: 'Fikih Empat Madzhab Jilid 5 (Bab Munakahat)', DESKRIPSI: 'Rujukan otoritatif hukum pernikahan, hak & kewajiban keluarga sakinah bagi muslimah muda dan orang tua.', LINK_PDF_DRIVE: 'https://drive.google.com/file/d/1lo2-H3O51bxHkgJPtTB0lz7i6gQjKpjH/view?usp=drivesdk', AKTIF: 'YA' },
      { KODE: 'KTB-05', PILAR: 'ALL,FATHERS,BROTHERS', KATEGORI: 'Kitab Hadits', JUDUL: 'Terjemah Sunan Ibnu Majah Jilid 04', DESKRIPSI: 'Kitab hadits rujukan untuk pendamping Kajian Hadits Ba\'da Subuh, Kultum, dan Majelis Rijalul Muttaqin.', LINK_PDF_DRIVE: 'https://drive.google.com/file/d/1lmqW0ppCN0CYPlsTjR5D3vIySdju8IAO/view?usp=drivesdk', AKTIF: 'YA' },
      { KODE: 'KTB-06', PILAR: 'ALL,FATHERS,MOTHERS', KATEGORI: 'Syarah Hadits', JUDUL: 'Syarah Shahih Al-Bukhari Jilid 9', DESKRIPSI: 'Rujukan syarah hadits otoritatif untuk pendalaman kajian aqidah, adab, dan ibadah bersanad.', LINK_PDF_DRIVE: 'https://drive.google.com/file/d/1lmeQU_pfE-oIOFwmA5gaDHRLs9RVSXNs/view?usp=drivesdk', AKTIF: 'YA' }
    ]
  };

  const THEMES = {
    INDUK:    { bg: '#FFFFFF', cardBg: '#F8F5EB', primary: '#125A3E', accent: '#B07D18', border: 'rgba(18,90,62,0.16)', radius: '14px', fontHead: "'Cinzel', serif", eyebrow: 'Rekam Jejak Nyata 5 Pilar • Auto-Sync CMS', title: 'Prestasi, Kegiatan Lintas Generasi & Pustaka Kitab', subtitle: 'Terhubung otomatis ke Pusat Data Google Sheets & Drive Majelis Ta\'lim Al Muttaqin.' },
    KIDS:     { bg: '#F4FBF6', cardBg: '#FFFFFF', primary: '#0F6B3E', accent: '#B45309', border: '#D1FAE5', radius: '20px', fontHead: "inherit", eyebrow: '✨ Jejak Seru & Pustaka Santri • Auto-Sync', title: 'Kegiatan Nyata & Syiar Santri Al Muttaqin Kids', subtitle: 'Update otomatis dari Pusat Data Majelis — dari panggung Marawis hingga Pesantren Ramadhan!' },
    BROTHERS: { bg: '#FFFFFF', cardBg: '#F8F5EB', primary: '#0B6B3A', accent: '#B07D18', border: 'rgba(30,41,59,0.18)', radius: '4px', fontHead: "'Montserrat', sans-serif", eyebrow: 'Rekam Jejak Pemuda & Moresco 05 • Auto-Sync', title: 'Prestasi, Program Ramadhan & Pustaka Kitab Brothers', subtitle: 'Seluruh data kegiatan, prestasi & kitab PDF diperbarui otomatis dari Pusat Data Majelis.' },
    SISTERS:  { bg: '#FFFFFF', cardBg: '#FAF7F5', primary: '#4A7C59', accent: '#A66374', border: 'rgba(216,167,177,0.45)', radius: '16px', fontHead: "'Playfair Display', serif", eyebrow: 'Rekam Jejak Keputrian • 100% Zero Face Policy', title: 'Program Ramadhan, Kolaborasi & Pustaka Kitab Sisters', subtitle: 'Tersinkron otomatis dari Pusat Data Majelis dengan perlindungan privasi Zero Face Muslimah.' },
    MOTHERS:  { bg: '#FFFFFF', cardBg: '#F8F5EB', primary: '#2F523A', accent: '#B07D18', border: 'rgba(74,124,89,0.2)', radius: '16px', fontHead: "'Playfair Display', serif", eyebrow: 'Rekam Jejak Ummahat • 100% Zero Face Muslimah', title: 'Kemitraan, Tradisi Majelis & Pustaka Kitab Ummahat', subtitle: 'Tersinkron otomatis dari Pusat Data Majelis Ta\'lim Al Muttaqin.' },
    FATHERS:  { bg: '#FFFFFF', cardBg: '#F8F5EB', primary: '#125A3E', accent: '#B07D18', border: 'rgba(18,90,62,0.2)', radius: '2px', fontHead: "'Cinzel', serif", eyebrow: 'Rekam Jejak Khidmat • Auto-Sync CMS', title: 'Khidmat Imam, Prestasi & Pustaka Kitab Rijalul Muttaqin', subtitle: 'Terhubung otomatis ke Pusat Data Google Sheets & Drive Musholla Al-Muttaqin.' }
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function extractDriveId(url) {
    const m = String(url || '').match(/\/d\/([a-zA-Z0-9_-]{15,})/) || String(url || '').match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    return m ? m[1] : '';
  }

  function toThumb(url) {
    const id = extractDriveId(url);
    return id ? 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1200' : String(url || '');
  }

  function toLh3(url) {
    const id = extractDriveId(url);
    return id ? 'https://lh3.googleusercontent.com/d/' + id + '=w1200' : String(url || '');
  }

  function matchPilar(pilarField, currentPilar) {
    const target = String(currentPilar || 'INDUK').toUpperCase();
    const list = String(pilarField || 'ALL').toUpperCase().split(/[,;|/]+/).map(s => s.trim());
    if (target === 'INDUK') return list.includes('ALL') || list.includes('INDUK');
    return list.includes('ALL') || list.includes(target);
  }

  function applyAssets(assets) {
    if (!assets) return;
    if (assets.logo_header) {
      document.querySelectorAll('img.brand-logo-img').forEach(img => { img.src = assets.logo_header; });
    }
    if (assets.logo_footer) {
      document.querySelectorAll('img.footer-logo-img').forEach(img => { img.src = assets.logo_footer; });
    }
  }

  function renderHub(data, isLive) {
    if (data && data.assets) applyAssets(data.assets);

    // 1. Render Custom Info / Announcement Blocks (jika ada yang aktif untuk pilar ini)
    const bannerMount = document.getElementById('eco-custom-blocks');
    if (bannerMount) {
      const pilar = (bannerMount.getAttribute('data-eco-pillar') || 'INDUK').toUpperCase();
      const t = THEMES[pilar] || THEMES.INDUK;
      const blocks = (data.blok_custom || []).filter(b => matchPilar(b.PILAR, pilar));
      if (blocks.length) {
        bannerMount.innerHTML = '<div style="max-width:1160px;margin:18px auto 0;padding:0 16px;display:grid;gap:12px;">' +
          blocks.map(b => `
            <div style="background:${t.cardBg};border:1.5px solid ${t.border};border-left:5px solid ${t.primary};border-radius:${t.radius};padding:16px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">
              <div style="flex:1;min-width:240px;">
                <div style="font-size:0.7rem;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${t.accent};margin-bottom:4px;">${esc(b.TIPE_BANNER || 'INFO')} • AUTO-SYNC</div>
                <div style="font-family:${t.fontHead};font-size:1rem;font-weight:700;color:${t.primary};margin-bottom:4px;">${esc(b.JUDUL)}</div>
                <div style="font-size:0.85rem;color:#475569;line-height:1.55;">${esc(b.ISI)}</div>
              </div>
              ${b.CTA_URL ? `<a href="${esc(b.CTA_URL)}" target="_blank" rel="noopener" style="background:${t.primary};color:#FFFFFF;text-decoration:none;font-size:0.8rem;font-weight:700;padding:9px 16px;border-radius:${t.radius};white-space:nowrap;">${esc(b.CTA_LABEL || 'Selengkapnya ↗')}</a>` : ''}
            </div>
          `).join('') + '</div>';
      } else {
        bannerMount.innerHTML = '';
      }
    }

    // 2. Render Main Adaptive Hub Section (Jejak Kegiatan + Pustaka Kitab)
    const hubMount = document.getElementById('eco-adaptive-hub');
    if (!hubMount) return;
    const pilar = (hubMount.getAttribute('data-eco-pillar') || 'INDUK').toUpperCase();
    const t = THEMES[pilar] || THEMES.INDUK;
    const strictZeroFace = (pilar === 'SISTERS' || pilar === 'MOTHERS');

    const jejakItems = (data.jejak || []).filter(j => matchPilar(j.PILAR, pilar));
    const kitabItems = (data.kitab || []).filter(k => matchPilar(k.PILAR, pilar));

    const HOSTED_JEJAK_BASE = 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/assets/jejak/';
    function pickEditorialJejak(item) {
      const txt = ((item.JUDUL || '') + ' ' + (item.KATEGORI || '') + ' ' + (item.PILAR || '')).toLowerCase();
      if (/sholawat|hadroh|marawis|audio|playlist/.test(txt)) return HOSTED_JEJAK_BASE + 'jjk-08-sholawat.jpg';
      if (/ibs|hadiah|sarana ibadah|mukena|sajadah|ibu|mothers|sisters|muslimah/.test(txt)) return HOSTED_JEJAK_BASE + 'jjk-04-ibs.jpg';
      if (/tahsin|kitab|pesantren|ngaji|remaja/.test(txt)) return HOSTED_JEJAK_BASE + 'jjk-06-tahsin.jpg';
      if (/ramadhan|tarawih|bukber|sahur|tawaquf|lebaran/.test(txt)) return HOSTED_JEJAK_BASE + 'jjk-03-ramadhan.jpg';
      return HOSTED_JEJAK_BASE + 'jjk-02-maulid.jpg';
    }
    const fallbackByKode = {};
    (FALLBACK_HUB.jejak || []).forEach(fj => { if (fj.KODE && fj.FOTO_URL) fallbackByKode[String(fj.KODE).toUpperCase()] = fj.FOTO_URL; });

    const jejakHtml = jejakItems.map(j => {
      const kodeKey = String(j.KODE || '').toUpperCase();
      let rawUrl = String(j.FOTO_URL || '').trim() || fallbackByKode[kodeKey] || pickEditorialJejak(j);
      const isCuratedEditorial = rawUrl.indexOf('/assets/jejak/') !== -1;
      // Zero Face Muslimah Guard: foto editorial zero-face & foto terverifikasi ZERO_FACE_OK tetap tampil aman
      const safeForStrict = isCuratedEditorial || String(j.ZERO_FACE_OK || '').toUpperCase() === 'YA';
      if (strictZeroFace && !safeForStrict) {
        rawUrl = pickEditorialJejak(j);
      }
      const editorialFb = pickEditorialJejak(j);
      const thumb = toThumb(rawUrl);
      const lh3 = toLh3(rawUrl);
      return `
        <div style="background:${t.cardBg};border:1px solid ${t.border};border-radius:${t.radius};overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;">
          ${thumb ? `
            <div style="aspect-ratio:16/10;background:#0F172A;overflow:hidden;border-bottom:2px solid #D4A037;">
              <img src="${esc(thumb)}" alt="${esc(j.JUDUL)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(lh3)}';}else if(this.dataset.fb==='1'){this.dataset.fb='2';this.src='${esc(editorialFb)}';}else{this.parentElement.style.display='none';}" />
            </div>
          ` : ''}
          <div style="padding:20px;display:flex;flex-direction:column;gap:8px;flex:1;">
            <div style="font-size:0.7rem;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;color:${t.accent};">${esc(j.KATEGORI)} ${j.TAHUN ? '• ' + esc(j.TAHUN) : ''}</div>
            <h3 style="font-family:${t.fontHead};font-size:1.04rem;color:${t.primary};margin:0;line-height:1.35;">${esc(j.JUDUL)}</h3>
            <p style="font-size:0.84rem;color:#475569;line-height:1.6;margin:0;flex:1;">${esc(j.RINGKASAN)}</p>
            ${j.LINK_ARSIP ? `<div style="margin-top:8px;"><a href="${esc(j.LINK_ARSIP)}" target="_blank" rel="noopener" style="display:inline-block;font-size:0.76rem;font-weight:700;color:${t.primary};border:1.5px solid ${t.primary};text-decoration:none;padding:6px 12px;border-radius:${t.radius};">📂 Buka Arsip / Dokumen ↗</a></div>` : ''}
          </div>
        </div>
      `;
    }).join('');

    const kitabHtml = kitabItems.map(k => `
      <a href="${esc(k.LINK_PDF_DRIVE)}" target="_blank" rel="noopener" style="background:${t.cardBg};border:1px solid ${t.border};border-left:4px solid ${t.primary};border-radius:${t.radius};padding:14px 16px;text-decoration:none;display:flex;flex-direction:column;gap:5px;transition:transform .15s ease;">
        <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${t.accent};">${esc(k.KATEGORI || 'Kitab PDF')}</span>
        <span style="font-family:${t.fontHead};font-size:0.92rem;font-weight:700;color:${t.primary};line-height:1.35;">📖 ${esc(k.JUDUL)} ↗</span>
        <span style="font-size:0.79rem;color:#475569;line-height:1.5;">${esc(k.DESKRIPSI)}</span>
      </a>
    `).join('');

    hubMount.innerHTML = `
      <div style="background:${t.bg};border-top:1px solid ${t.border};border-bottom:1px solid ${t.border};padding:64px 16px;">
        <div style="max-width:1160px;margin:0 auto;">
          <div style="text-align:center;max-width:760px;margin:0 auto 32px;">
            <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.13em;text-transform:uppercase;color:${t.accent};margin-bottom:8px;">${t.eyebrow}</div>
            <h2 style="font-family:${t.fontHead};font-size:clamp(1.45rem,2.8vw,2.05rem);color:${t.primary};margin:0 0 10px;">${t.title}</h2>
            <p style="font-size:0.9rem;color:#475569;line-height:1.6;margin:0;">${t.subtitle} <span style="display:inline-block;margin-left:6px;font-size:0.72rem;font-weight:700;padding:2px 8px;border-radius:999px;background:${isLive ? '#DCFCE7' : '#FEF3C7'};color:${isLive ? '#166534' : '#92400E'};">${isLive ? '● LIVE AUTO-SYNC' : '● READY HUB V2'}</span></p>
          </div>
          ${jejakItems.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-bottom:32px;">${jejakHtml}</div>` : ''}
          ${kitabItems.length ? `
            <div>
              <div style="font-size:0.75rem;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${t.accent};margin-bottom:12px;">Pustaka Kitab Rujukan Digital (PDF Google Drive — Auto-Sync)</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;">${kitabHtml}</div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  async function initAdaptiveHub() {
    // Render segera dengan data bawaan agar nol kedipan / nol kosong
    renderHub(FALLBACK_HUB, false);

    const cfg = window.AL_MUTTAQIN_ECOSYSTEM_CONFIG || {};
    const endpoint = String(cfg.CMS_WEBAPP_URL || '').trim();
    if (!endpoint) return;

    const forceRefresh = /[?&]refresh=1/.test(window.location.search);
    if (!forceRefresh) {
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (cached && cached.ts && (Date.now() - cached.ts < CACHE_TTL_MS) && cached.data) {
          mergeAndRender(cached.data);
          return;
        }
      } catch (e) {}
    }

    try {
      const sep = endpoint.includes('?') ? '&' : '?';
      const res = await fetch(endpoint + sep + 'hub=v2&t=' + Date.now());
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.ok) {
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: json })); } catch (e) {}
        mergeAndRender(json);
      }
    } catch (e) {
      // Tetap gunakan FALLBACK_HUB jika offline
    }
  }

  function mergeAndRender(live) {
    const merged = {
      assets: live.assets || FALLBACK_HUB.assets,
      blok_custom: Array.isArray(live.blok_custom) ? live.blok_custom : [],
      jejak: (Array.isArray(live.jejak) && live.jejak.length) ? live.jejak : FALLBACK_HUB.jejak,
      kitab: (Array.isArray(live.kitab) && live.kitab.length) ? live.kitab : FALLBACK_HUB.kitab
    };
    const isLiveHub = Array.isArray(live.jejak) || Array.isArray(live.kitab) || Array.isArray(live.blok_custom);
    renderHub(merged, isLiveHub);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdaptiveHub);
  } else {
    initAdaptiveHub();
  }
})();

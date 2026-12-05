PANDUAN DEPLOY TAHAP 4 — AL MUTTAQIN FAMILY ECOSYSTEM (6 PORTAL LIVE + NAV TERPUSAT)
======================================================================================
Repo Target: Al-Muttaqin-Family-Ecosystem

ISI PAKET (AMAN — TIDAK MENIMPA cms-config.js, mothers-cms-config.js, fathers-cms-config.js):
1. ecosystem-nav.js                  -> Engine navigasi terpusat 6 portal (Zero Re-Upload untuk update masa depan!)
2. index.html (v2.6)                 -> Portal Induk (terhubung ke ecosystem-nav.js & 5 Pilar LIVE)
3. al-muttaqin-brothers.html (v1.0)  -> Portal BARU Pilar 02 Al Muttaqin Brothers
4. brothers-cms-config.js            -> Konfigurasi CMS Brothers (isi APPS_SCRIPT_URL setelah deploy GAS)
5. al-muttaqin-sisters.html (v1.0)   -> Portal BARU Pilar 03 Al Muttaqin Sisters (Zero Face & Iffah)
6. sisters-cms-config.js             -> Konfigurasi CMS Sisters (isi APPS_SCRIPT_URL setelah deploy GAS)
7. al-muttaqin-mothers.html (v2.3)   -> Portal Mothers (terhubung ke ecosystem-nav.js)
8. al-muttaqin-fathers.html (v2.4)   -> Portal Fathers (terhubung ke ecosystem-nav.js)
9. GoogleAppsScript_Brothers_AutoSync_V1.0.js -> Tempel ke Apps Script CMS_Master_Al_Muttaqin_Brothers_V1
10. GoogleAppsScript_Sisters_AutoSync_V1.0.js -> Tempel ke Apps Script CMS_Master_Al_Muttaqin_Sisters_V1

LANGKAH CEPAT (5 MENIT):
A. Upload file #1 s/d #8 ke root repo GitHub Al-Muttaqin-Family-Ecosystem -> Commit changes.
   (File GoogleAppsScript_*.js tidak perlu di-upload ke GitHub, cukup dipasang di Google Sheets.)
B. Buka CMS_Master_Al_Muttaqin_Brothers_V1 -> Ekstensi -> Apps Script -> tempel #9 -> Deploy Web App (Siapa saja) -> tempel URL /exec ke brothers-cms-config.js di GitHub.
C. Buka CMS_Master_Al_Muttaqin_Sisters_V1 -> Ekstensi -> Apps Script -> tempel #10 -> Deploy Web App (Siapa saja) -> tempel URL /exec ke sisters-cms-config.js di GitHub.
D. Jalankan menu Auto-Sync -> Pasang Trigger Otomatis Tiap 1 Jam pada masing-masing sheet.

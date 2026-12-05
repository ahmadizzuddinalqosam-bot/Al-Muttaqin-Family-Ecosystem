PANDUAN DEPLOY CEPAT — AL MUTTAQIN FAMILY ECOSYSTEM v2.5 (FULL SYNC)
====================================================================
CATATAN PENTING: File cms-config.js, mothers-cms-config.js, dan fathers-cms-config.js
TIDAK disertakan dalam paket ini agar URL Web App (/exec) live Anda di GitHub
TIDAK tertimpa kosong!

1. UPLOAD KE GITHUB REPO `Al-Muttaqin-Family-Ecosystem`:
   - index.html (Portal Induk v2.5)
   - al-muttaqin-mothers.html (Pilar 04 Mothers v2.2)
   - al-muttaqin-fathers.html (Pilar 05 Fathers v2.3)

2. UPDATE GOOGLE APPS SCRIPT (Extensions -> Apps Script di masing-masing CMS Sheet):
   - CMS_Master_Al_Muttaqin_Family_Ecosystem_V1 -> paste GoogleAppsScript_FamilyEcosystem_AutoSync_V1.2_FullSync.js
   - CMS_Master_Al_Muttaqin_Mothers_V1 -> paste GoogleAppsScript_Mothers_AutoSync_V1.2.js
   - CMS_Master_Al_Muttaqin_Fathers_V1 -> paste GoogleAppsScript_Fathers_AutoSync_V1.3.js
   Setelah paste & Save, pilih: Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy.
   (URL /exec tetap sama, tidak perlu ubah cms-config.js!)

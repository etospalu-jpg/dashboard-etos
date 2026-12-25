# ETOS ID Palu Dashboard

ETOS ID Palu Dashboard adalah workspace perkembangan Awardee berbasis **Supabase PostgreSQL** dengan frontend di Vercel.

## Arsitektur v36

- **Frontend:** ETOS web dashboard di Vercel
- **Database utama:** Supabase PostgreSQL (`weklmapqizeldfdalbgs`)
- **Authentication:** Supabase Auth + session operasional Superadmin
- **Authorization:** RBAC + Row Level Security
- **Realtime:** Supabase Realtime untuk perubahan data aplikasi
- **Public data:** Supabase Edge Function `public-api` (aktif di Supabase; lihat daftar di bawah)
- **Refleksi Kajian:** Supabase Edge Function `public-reflection` (aktif di Supabase)
- **IDP:** live read-only; satu-satunya sumber data eksternal yang diizinkan
- **Edge Functions di repo** (`supabase/functions/`): `idp-central`, `idp-live-access`, `public-tahsin`. Fungsi aktif lainnya di project `weklmapqizeldfdalbgs` (`public-api`, `public-reflection`, `server-data-proxy`, `logical-backup`, `backup-verify`, `bootstrap-admin`, `awardee-assessment`, `next-move-event`, `closing-circle`, `sheet-sync`, `asrama-sheet-sync`, `asrama-source-diagnostic`) dikelola langsung di Supabase.
- **Keamanan & RLS:** ringkasan audit `SECURITY DEFINER` dan tabel server-only ada di [docs/security-rls.md](docs/security-rls.md).
- **Cache-busting:** `build-static.js` otomatis menulis ulang `?v=` menjadi *content hash* di output `public/` dan menyuntikkan build ID ke `index.html` serta `sw.js` (diverifikasi oleh `scripts/asset-versioning-check.cjs`). Header `immutable` di `vercel.json` hanya berlaku untuk aset yang memiliki query `?v=`.
- **CSP:** saat ini berjalan dalam mode `Content-Security-Policy-Report-Only` dan mengirim laporan pelanggaran ke `/csp-report` (`api/system.js?csp=1`, tercatat di runtime log Vercel dengan prefix `[csp-report]`).

## Kebijakan sumber data

Seluruh data aplikasi selain IDP harus dibaca dan ditulis ke Supabase PostgreSQL. Tidak ada auto-sync spreadsheet, manual spreadsheet sync, snapshot JSON sebagai fallback database, atau migration-on-build.

IDP pusat hanya dibaca secara live dan tidak boleh digunakan sebagai database fallback. Dashboard tidak menulis ke workbook IDP.

## Modul akses

Dashboard, Direktori Awardee, Tracking Alumni, Akademik, dan Prestasi dapat memiliki akses baca sesuai kebijakan aplikasi. Modul operasional berikut berada di balik autentikasi/RBAC:

- Absensi
- Coaching & IDP
- Jurnal Pendampingan
- Profil Fasilitator
- Data Center
- System Center
- Pengaturan

## Data Center dan Pengaturan

**Data Center** adalah workspace CRUD data Supabase sesuai role. **Pengaturan** adalah workspace konfigurasi operasional, termasuk Periode Pembinaan dan Agenda Absensi. Keduanya merupakan view terpisah dan tidak boleh saling menimpa.

## Deployment

Perubahan dikerjakan dan diverifikasi di branch terlebih dahulu. Production dipromosikan hanya setelah migration database, quality gate, dan verifikasi runtime selesai.

Jangan menaruh service-role key atau secret server di repository. Browser hanya boleh menggunakan Supabase publishable key.

## Progressive Web App

Dashboard mendukung instalasi sebagai PWA di browser desktop yang kompatibel. Chrome/Edge memakai install prompt browser; Safari macOS menggunakan Add to Dock. Service worker menyediakan app shell dan halaman offline, sedangkan data operasional tetap membutuhkan koneksi ke Supabase.

## Backup logis

Edge Function `logical-backup` (cron `etos-logical-backup-daily`, 18:30 UTC) menulis snapshot JSON ke bucket `etos-backups`; `backup-verify` (19:00 UTC) memeriksa checksum, ukuran, format, dan jumlah baris. Sumbernya ada di `supabase/functions/logical-backup` dan `supabase/functions/backup-verify` (di-deploy manual ke Supabase). Tabel rahasia/ephemeral (mis. `integration_secrets`, `ski_private_owner`, `idp_workbook_store`) sengaja tidak ikut. Saat menambah/menghapus tabel, perbarui daftar `TABLES` di `logical-backup` dan `REQUIRED_TABLES` di `backup-verify`.

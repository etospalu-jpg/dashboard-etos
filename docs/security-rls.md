# Keamanan Database: SECURITY DEFINER & RLS

Audit: Desember 2026 (Supabase project `weklmapqizeldfdalbgs`).

## 1. Fungsi `SECURITY DEFINER` yang dapat dipanggil `authenticated`

Supabase advisor menandai fungsi berikut (`authenticated_security_definer_function_executable`). Semuanya **sengaja** dapat dipanggil akun Awardee dan telah diaudit — status: *accepted risk*.

| Fungsi | Identitas | `search_path` | Validasi / batasan |
|---|---|---|---|
| `awardee_self_snapshot()` | `auth.uid()` → `readmap_memberships` | `pg_catalog` | Hanya data Awardee sendiri; artikel publik saja di `recent_writings` |
| `my_attendance_report()` | `auth.uid()` + status `aktif` | `''` | Hanya record milik sendiri; asrama hanya angkatan 2026 |
| `my_learning_reflection_report()` | `auth.uid()` + status `aktif` | `''` | Hanya refleksi milik sendiri |
| `my_tahsin_sessions()` | `auth.uid()` + status `aktif` | `''` | Hanya sesi Tahsin yang dihadiri |
| `readmap_set_nickname(text)` | `auth.uid()` + membership | `pg_catalog` | 2–24 karakter, whitelist karakter |
| `submit_my_tahsin_reflection(...)` | `auth.uid()` + status `aktif` | `''` | Wajib tercatat hadir; panjang teks, enum, rentang 1–5, maks 5 tantangan |

Checklist yang wajib dipenuhi setiap fungsi baru jenis ini:
- Identitas diambil dari `auth.uid()`, **bukan** dari parameter klien.
- `SET search_path` eksplisit (`''` atau `pg_catalog`) dan nama objek ber-schema penuh.
- Tidak ada `EXECUTE` untuk `anon`/`PUBLIC` (hanya `authenticated`, `service_role`).
- Input divalidasi; output tidak memuat data Awardee lain.

`readmap_memberships` unik pada `user_id` dan `awardee_id` (relasi 1:1).

## 2. Tabel dengan RLS aktif tanpa policy (30 tabel)

Semua tabel di bawah **tidak memiliki grant** ke `anon`/`authenticated`, sehingga tertutup total dari Data API klien. Akses hanya lewat server (handler Vercel → proxy Edge dengan kredensial server, Edge Functions, atau RPC `SECURITY DEFINER`). Setiap tabel diberi `COMMENT ON TABLE` yang menjelaskan hal ini (migration `document_server_only_tables`).

- `private`: `idp_central_config`, `idp_central_sessions`, `idp_live_links`
- Sistem: `backup_runs`, `backup_verification_runs`, `system_health_runs`, `source_sync_state`, `asrama_identity_map`, `asrama_sync_settings`, `tahsin_public_verification_limits`
- Email Center: `email_settings`, `email_templates`, `email_campaigns`, `email_deliveries`, `email_automation_rules`, `email_webhook_events`
- Rahasia/privat: `integration_secrets`, `ski_private_owner`, `ski_report_items`, `ski_evidence`, `ski_weekly_checks`, `awardee_development_reflections`, `readmap_nicknames` (via RPC)
- IDP: `idp_workbook_store`, `idp_orb_sessions`
- Tahfidz: `tahfidz_surahs`, `tahfidz_plans`, `tahfidz_baselines`, `tahfidz_submissions`
- Kandidat arsip: `closing_circle_state` (fitur Closing Circle sudah dihapus dari UI)

Peringatan advisor `rls_enabled_no_policy` untuk tabel-tabel ini adalah **disengaja**. Jika suatu saat klien perlu akses langsung, tambahkan grant + policy minimal (per-owner/per-role), jangan mematikan RLS.

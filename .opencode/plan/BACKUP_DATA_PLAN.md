# Plan: Backup Data (PBI-8.3)

> Status: **KODE SELESAI (menunggu env `SUPABASE_SERVICE_ROLE_KEY` + cron-job.org dipasang user)**.
> Tanggal: 2026-06-10 (keputusan final dikunci user).
> Tujuan: backup data otomatis, minim frekuensi, free tier, tanpa beban owner.

---

## 1. Keputusan final (terkunci)

| Item | Keputusan |
|---|---|
| Storage | **Supabase Storage** (bucket **privat**) |
| Frekuensi | **Mingguan + Bulanan + Tahunan** (tanpa harian) |
| Retensi | Mingguan 7 snapshot, Bulanan 12, Tahunan 5 (total maks ~24 file) |
| Cakupan Logs | **Per tipe**: mingguan = 7 hari terakhir, bulanan = 90 hari terakhir, tahunan = 365 hari terakhir |
| Enkripsi file | **Tidak** (cukup privat di bucket) |
| Mode | **Otomatis** via cron-job.org; owner tidak perlu melakukan apa-apa |
| Restore | **Prosedur + script manual oleh dev saja**; hanya atas perintah eksplisit user; tidak ada UI owner |
| Dependency baru | **Tidak ada** (Node built-in + `fetch` + Prisma yang sudah ada) |

## 2. Yang sudah ada (dipakai ulang)

- PostgreSQL Supabase + Prisma (`DATABASE_URL`/`DIRECT_URL`).
- cron-job.org + `CRON_SECRET` + pola endpoint `/api/cron/*`.
- Env Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Node built-in: `zlib` (gzip), `crypto`, `Buffer`.

## 3. Desain implementasi

### 3.1 Endpoint
- `GET /api/cron/backup?type=weekly|monthly|yearly` (Node runtime, `force-dynamic`).
- Auth: `Authorization: Bearer <CRON_SECRET>` (same pattern).
- Tanpa param/type invalid -> `400`.

### 3.2 Proses backup
1. Validasi secret + type.
2. Export tabel bisnis via Prisma ke objek JSON terstruktur.
3. Tambah metadata: `type`, `generatedAt`, `app`, `schema`, `rowCounts`, `logsSince` (untuk filter logs).
4. Kompres ke `.json.gz` (`zlib.gzipSync`).
5. Upload ke Supabase Storage bucket privat via REST API (`/storage/v1/object/{bucket}/{path}`) pakai **service role key** (server-side only).
6. Rotasi: list objek per prefix (`weekly/`, `monthly/`, `yearly/`) lalu hapus yang melebihi retensi.
7. Return ringkasan `{ ok, type, path, sizeBytes, rowCounts, deletedOld[] }`.

### 3.3 Penamaan file
- `weekly/backup-weekly-YYYY-Www.json.gz` (ISO week)
- `monthly/backup-monthly-YYYY-MM.json.gz`
- `yearly/backup-yearly-YYYY.json.gz`
Path deterministik per periode -> rerun aman (upsert/overwrite).

### 3.4 Cakupan data
Wajib: `Users`, `TipeMeja`, `Meja`, `KategoriMenu`, `TagMenu`, `Menu`, `MenuTag`, `MenuFoto`, `Pesanan`, `DetailPesanan`, `RefundBukti`, `Voucher`, `Reservasi`, `DetailReservasi`, `ShiftKasir`, `KasKeluar`, `JadwalShift`, `JadwalKasir`, `StokBahan`, `RiwayatStok`, `ResepMenu`, `Pengaturan`.

Logs (berbeda per tipe snapshot):
- `weekly`: `Logs` 7 hari terakhir.
- `monthly`: `Logs` 90 hari terakhir.
- `yearly`: `Logs` 365 hari terakhir.
Semua tipe tetap menyimpan **full data bisnis** (bukan hanya log).

Tidak termasuk: file biner gambar (URL sudah ada di DB), secret `.env`.

## 4. Jadwal cron-job.org (minimal, free tier)

| Job | URL | Jadwal (WIB) | Cron (UTC) | Catatan |
|---|---|---|---|---|
| Backup mingguan | `/api/cron/backup?type=weekly` | Minggu 02:00 WIB | `0 19 * * 0` | 7 file rolling |
| Backup bulanan | `/api/cron/backup?type=monthly` | Tgl 1 02:20 WIB | `20 19 1 * *` | 12 file rolling |
| Backup tahunan | `/api/cron/backup?type=yearly` | 1 Jan 02:40 WIB | `40 19 1 1 *` | 5 file rolling |

Header semua job: `Authorization: Bearer <CRON_SECRET>` (sama seperti cron existing). Timeout < 30s target.

## 5. Yang perlu dari kamu (env / akses Supabase)

Karena backup otomatis ke bucket privat, server butuh kredensial **server-side** (jangan commit):

1. **`SUPABASE_SERVICE_ROLE_KEY`** (wajib untuk tulis/list/delete object di bucket privat via REST). 
   - Ambil dari Supabase Dashboard -> Project Settings -> API -> `service_role` secret.
   - Simpan hanya di `.env` lokal/server/Vercel env (jangan di repo).
2. **`SUPABASE_BACKUP_BUCKET`** (nama bucket), usulan: `pringmoni-backups`.
3. **Bucket dibuat di Supabase Storage**: nama sesuai di atas, **Private** (non-public).
4. **`NEXT_PUBLIC_SUPABASE_URL`** sudah ada (dipakai sebagai base URL storage REST).
5. Pastikan `CRON_SECRET` sudah terpasang di env deploy + cron-job.org (sudah pola existing).

Catatan: `NEXT_PUBLIC_SUPABASE_ANON_KEY` tidak cukup untuk tulis bucket privat dari server dengan aman; service role dipakai hanya di server route/script (never exposed ke client).

## 6. Restore (dev only, aman)

- Buat prosedur + script manual `scripts/restore-backup.mjs` (atau langkah terdocumentasi) untuk: download snapshot -> gunzip -> validasi metadata -> tampilkan ringkasan -> **konfirmasi eksplisit** -> import.
- **Dilarang** auto-delete/truncate/overwrite massal tanpa konfirmasi eksplisit user.
- Restore tidak dijalankan otomatis, tidak ada tombol UI owner.

## 7. Perubahan kode saat implementasi

- `src/lib/backup.ts` (baru): query data, metadata, gzip, upload/list/delete Supabase Storage via REST.
- `src/app/api/cron/backup/route.ts` (baru): auth + handler weekly/monthly/yearly.
- `.env.example`: tambah `SUPABASE_SERVICE_ROLE_KEY=` dan `SUPABASE_BACKUP_BUCKET=`.
- `.opencode/PRD.md`: PBI-8.3 -> Done + catatan.
- `.opencode/ARCHITECTURE.md`: tambah alur backup/restore singkat.
- `.opencode/plan/CRON_JOB_ORG_PLAN.md` (opsional): tambah daftar job backup.
- `.opencode/PROGRESS.md`: catatan handoff.

## 8. Keamanan & batasan

- Service role key hanya dipakai server-side (`/api/cron/backup`, script restore manual). Tidak pernah di-`NEXT_PUBLIC_*`.
- Endpoint hanya terima Bearer `CRON_SECRET`; gagal -> 401.
- Tidak log data sensitif/secret; hanya metadata.
- Data berisi PII (email/HP/nama) -> bucket privat + akses terbatas.
- Jika ukuran backup membesar, kurangi rentang Logs atau pecah per-domain. Rentang Logs saat ini: weekly 7 hari, monthly 90 hari, yearly 365 hari.

## 9. DoD

- [ ] Endpoint backup terautentikasi menghasilkan snapshot `.json.gz`.
- [ ] Upload ke bucket privat Supabase Storage berhasil.
- [ ] Rotasi retensi (7/12/5) berjalan.
- [ ] 3 job cron-job.org terpasang (mingguan/bulanan/tahunan).
- [ ] `.env.example` + docs diperbarui.
- [ ] Prosedur restore manual terdokumentasi (dev-only).
- [ ] `npm run lint` + `npx tsc --noEmit` lulus (test hanya jika diminta).
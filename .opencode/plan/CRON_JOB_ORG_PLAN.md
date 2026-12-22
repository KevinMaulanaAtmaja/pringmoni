# Plan: Migrasi Cron Vercel → cron-job.org

> Status: **SUDAH DIEKSEKUSI (kode/config)** — job cron-job.org masih dibuat manual oleh user.
> Tanggal: 2026-12-08.
> Tujuan: menghapus ketergantungan **sama sekali** pada Vercel Cron (Hobby hanya 1x/hari)
> dan memindahkan seluruh penjadwalan ke **cron-job.org**, tanpa mengubah logika bisnis.

---

## 1. Ringkasan keputusan

| Aspek | Keputusan |
|-------|-----------|
| Scheduler | **cron-job.org** (gratis, interval sampai 1 menit, header kustom didukung) |
| Vercel Cron | **Dihapus total** — tidak ada `crons` di `vercel.json` |
| Jumlah job | **2 job** di cron-job.org (ringan & berat dipisah) |
| Endpoint | Tetap `/api/cron` dan `/api/cron/similarity` |
| Auth | Tetap `Authorization: Bearer <CRON_SECRET>` |
| Perubahan logika bisnis | Tidak ada (hanya konfigurasi + penyesuaian route agar cepat) |

Kenapa dipisah 2 job: cron-job.org membatasi **timeout 30 detik** per panggilan.
`refreshMatriksSimilarity()` bisa berat, jadi jangan digabung ke job tiap 5 menit.

---

## 2. Baseline saat ini (yang ada di repo)

- `vercel.json` berisi cron (saat ini sudah diubah menjadi 1 cron harian `5 0 * * *`).
- `src/app/api/cron/route.ts` (GET):
  - `autoCancelStaleUnpaid()` — batalkan pesanan belum bayar > 60 menit.
  - `sweepTengahMalam(hariIni)` — sisa pesanan lewat tengah malam.
  - `expireReservasiLazy()` — tutup reservasi kedaluwarsa.
  - (baru ditambahkan) `refreshMatriksSimilarity()` — **akan direvert** agar job tetap ringan.
- `src/app/api/cron/similarity/route.ts` (GET/POST):
  - `refreshMatriksSimilarity()`; auth via header Bearer **atau** `?secret=`.
- Auth memakai `CRON_SECRET` (lihat `.env.example`). Di Vercel lama, Vercel yang
  mengirim header ini otomatis; **setelah migrasi, cron-job.org yang mengirim**.
- Jalur *lazy* sudah ada dan tetap dipakai:
  - `cekAutoCancelOtomatis()` di halaman pesanan customer (`src/app/(customer)/[tokenMeja]/pesanan/page.tsx`).
  - `sweepTengahMalam()` di `getNotifikasiDashboard()` (`src/app/actions/notifikasi.ts`).
  - `expireReservasiLazy()` di action reservasi (`src/app/actions/reservasi*.ts`).
  - `refreshMatriksSimilarity({ cooldownMs })` setiap order baru (`src/app/actions/pesanan.ts`).
  ⇒ Cron eksternal hanya **jaring pengaman**, bukan satu-satunya pemicu.

---

## 3. Perubahan yang perlu dilakukan (file per file)

### 3.1 `vercel.json` — hapus cron Vercel
- Isi saat ini hanya `$schema` + `crons`.
- **Aksi:** hapus file `vercel.json` (karena tidak ada konfigurasi Vercel lain).
  - Alternatif bila ingin mempertahankan file: sisakan `{ "$schema": "https://openapi.vercel.sh/vercel.json" }`
    tanpa key `crons`.
- Hasil: Vercel **tidak lagi** menjadwalkan apa pun.

### 3.2 `src/app/api/cron/route.ts` — kembalikan jadi ringan
- **Revert** import dan pemanggilan `refreshMatriksSimilarity` yang sempat ditambahkan.
- Kembalikan `Promise.all` ke 3 tugas: `autoCancelStaleUnpaid`, `sweepTengahMalam`, `expireReservasiLazy`.
- Hapus `similarity` dari payload response.
- Opsional (hardening): tambah `export const maxDuration = 30` agar selaras dengan
  timeout cron-job.org 30 detik.
- Pastikan tetap `export const runtime = "nodejs"`.

### 3.3 `src/app/api/cron/similarity/route.ts` — tetap, jadwal dipindah ke cron-job.org
- Tidak perlu ubah kode. Sudah menerima `Authorization: Bearer` (GET & POST).
- **Rekomendasi keamanan:** untuk scheduler cukup pakai header Bearer; jangan pakai
  `?secret=` karena secret bisa tercatat di log/akses. (Parameter query boleh tetap
  dipertahankan untuk kompatibilitas, tapi jangan dipakai di cron-job.org.)

### 3.4 `.env.example` — perbarui dokumentasi
- Ubah komentar yang menyebut "Vercel otomatis mengirim ... Authorization: Bearer"
  menjadi: nilai ini diisi manual sebagai header `Authorization: Bearer <CRON_SECRET>`
  pada job cron-job.org.
- Tetap: `CRON_SECRET="generate-dengan-openssl-rand-base64-32"`.

### 3.5 `PROGRESS.md` — perbarui catatan
- Entri lama menyebut `vercel.json` + jadwal tiap 15 menit.
- Perbarui menjadi: scheduler = cron-job.org, Vercel cron dihapus, jadwal
  `/api/cron` tiap 5 menit & `/api/cron/similarity` tiap 60 menit.

### 3.6 Timezone hari operasional — `sweepTengahMalam`
- `hariIni` dihitung dengan `setHours(0,0,0,0)` memakai TZ server (Vercel = UTC).
- Dampak kecil karena `autoCancelStaleUnpaid` (60 menit) sudah menangani order basi.
- **Diterapkan:** helper `awalHariJakarta()` di `src/lib/waktu.ts` dipakai route cron
  dan `awalHari()` di `src/app/actions/notifikasi.ts`, sehingga batas hari = 00:00 WIB.
- **Status: selesai.**

### 3.7 Test & tooling
- Tidak menambah test baru (sesuai aturan project).
- `src/app/api/cron/similarity/route.test.ts` tetap valid (tidak terpengaruh).
- Setelah semua perubahan kode: `npm run lint -- --quiet`, `npm run graph:update`.

---

## 4. Setup di cron-job.org (di luar repo, manual sekali)

1. Daftar di <https://cron-job.org> (gratis, tanpa kartu kredit).
2. Buat **Job A — operasional ringan**:
   - URL: `https://<domain-produksi>/api/cron`
   - Method: `GET`
   - Schedule: **setiap 5 menit** (`*/5 * * * *`)
   - Timezone: `Asia/Jakarta` (opsional; lihat bagian 5)
   - Header kustom: `Authorization: Bearer <CRON_SECRET>`
   - Aktifkan notifikasi email saat gagal + simpan riwayat eksekusi.
3. Buat **Job B — similarity**:
   - URL: `https://<domain-produksi>/api/cron/similarity`
   - Method: `GET` (atau `POST`)
   - Schedule: **setiap 60 menit** (`0 * * * *`)
   - Header kustom: `Authorization: Bearer <CRON_SECRET>`
   - Aktifkan notifikasi email saat gagal.
4. Klik **Test run** pada masing-masing job → harus balas HTTP 200 + JSON `{ ok: true }`.
5. Pastikan tidak ada job yang memakai `?secret=` (pakai header saja).

> Catatan: cron-job.org punya **timeout 30 detik**, **64 KB output**, dan **tanpa retry**.
> Job auto-nonaktif setelah 25 kegagalan beruntun → wajib aktifkan notifikasi.

---

## 5. Timezone (penting untuk "tengah malam")

- Vercel Cron memakai **UTC**. cron-job.org default juga **UTC**, tapi bisa diset
  `Asia/Jakarta` (WIB = UTC+7).
- `sweepTengahMalam` saat ini menghitung "hari ini" dari TZ server. Bila server UTC
  dan job dijadwalkan 00:05 WIB, definisi "hari ini" bisa meleset.
- Rekomendasi:
  - Set timezone job cron-job.org ke `Asia/Jakarta`.
  - Dan/atau terapkan helper `awalHariJakarta()` (bagian 3.6) agar konsisten.
- Selama belum diterapkan, dampaknya kecil karena `autoCancelStaleUnpaid` sudah
  membatalkan pesanan > 60 menit terlepas dari pergantian hari.

---

## 6. Keamanan

- Generate secret kuat: `openssl rand -base64 32` (atau
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`).
- Simpan di:
  - **Vercel** → Project Settings → Environment Variables → `CRON_SECRET` (Production).
  - **cron-job.org** → header kustom tiap job.
- Jangan commit secret; `.env*` tetap tidak di-commit.
- Rotasi: ganti di Vercel **dan** cron-job.org bersamaan.
- Jangan pakai query `?secret=`; header lebih aman.
- `/api/cron` menolak (401) bila `CRON_SECRET` kosong atau header tidak cocok.

---

## 7. Verifikasi

- **Lokal** (dev server aktif):
  - `curl -i -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron`
    → `200 {"ok":true,...}`.
  - Tanpa header → `401 Unauthorized`.
  - `curl -i -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/similarity`
    → `200 {"ok":true,...}`.
- **Setelah deploy**:
  - `Test run` di cron-job.org → 200.
  - Cek riwayat eksekusi cron-job.org + Vercel Function Logs.
- **Build/verify** (dev server user dimatikan dulu): `npm run build`, lalu
  `npm run graph:update`.

---

## 8. Rollback

- `git revert` commit migrasi, atau:
- Pulihkan `vercel.json` dengan `crons` (hanya berfungsi untuk interval harian di Hobby).
- cron-job.org: nonaktifkan kedua job agar tidak dobel eksekusi.

---

## 9. Reorganisasi dokumen plan di `.opencode`

Tujuan: semua dokumen rencana aktif dipindah ke `.opencode/plan/` agar rapi. Rencana yang sudah selesai dihapus; ringkasannya tetap ada di `PRD.md`, `ARCHITECTURE.md`, dan `PROGRESS.md`.

- **Rencana aktif di `.opencode/plan/`:** `INTEGRATION_TESTING_PLAN.md`, `OFFLINE_CACHE_PLAN.md`, `RESERVASI_PLAN.md`, `WHITEBOX_TESTING_PLAN.md`, `UIUX_UNSLOP_PLAN.md`, `UIUX_MOTION_UNSLOP_PLAN.md`, `MEGA_PERBAIKAN_OPERASIONAL_PLAN.md`, `CRON_JOB_ORG_PLAN.md` (dokumen ini).
- **Tetap di `.opencode/` (bukan plan):** `PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`,
  `CONVENTIONS.md`, `SECURITY.md`, `PROGRESS.md`, `RESERVASI_IMPLEMENTATION.md`,
  `MEJA_OPERASI_TEST.md`, `opencode.json`, dll.
- Tidak ditemukan referensi silang ke nama file `*_PLAN.md` di repo, jadi pemindahan
  aman (bila nanti ada, perbarui path-nya).

---

## 10. Checklist eksekusi

Sudah dieksekusi:
- [x] Hapus `crons` dari `vercel.json` (file disisakan untuk `$schema`, tanpa cron).
- [x] Revert `refreshMatriksSimilarity` dari `src/app/api/cron/route.ts`.
- [x] Tambah `maxDuration = 30` + eksekusi per-tugas yang tidak saling menggagalkan.
- [x] Perbarui komentar `.env.example` (scheduler = cron-job.org).
- [x] Perbarui entri cron di `PROGRESS.md`.
- [x] Pindahkan seluruh `*_PLAN.md` ke `.opencode/plan/` + rapikan referensi.

Belum dikerjakan (manual / opsional):
- [ ] `CRON_SECRET` diset di Vercel Production.
- [ ] Buat 2 job di cron-job.org (5 menit & 60 menit) + header Bearer.
- [ ] Test run kedua job → 401 tanpa header, 200 dengan header.
- [x] Helper `awalHariJakarta()` diterapkan di route cron + `awalHari()` notifikasi.
- [ ] `npm run build` (dev dimatikan), `npm run graph:update`.

## 10b. Aksi manual dari Anda (key & cara)

1. Generate secret:
   - `openssl rand -base64 32`
   - atau `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
2. Vercel → Project → Settings → Environment Variables → tambah
   `CRON_SECRET` (value = hasil langkah 1), scope **Production**, lalu redeploy.
3. cron-job.org → Create cronjob:
   - URL `https://<domain>/api/cron`, GET, `*/5 * * * *`, timezone `Asia/Jakarta`,
     header `Authorization: Bearer <CRON_SECRET>`.
   - URL `https://<domain>/api/cron/similarity`, GET, `0 * * * *`, timezone `Asia/Jakarta`,
     header `Authorization: Bearer <CRON_SECRET>`.
4. Test run tiap job → harus 200 `{ ok: true }`; tanpa header harus 401.
5. Aktifkan notifikasi email kegagalan di cron-job.org.

---

## 11. Risiko & mitigasi

| Risiko | Mitigasi |
|--------|----------|
| cron-job.org tanpa retry | Aktifkan notifikasi email; endpoint idempotent |
| Timeout 30 dtk untuk similarity | Pisah job (60 menit), jangan gabung ke job 5 menit |
| Job auto-nonaktif setelah 25 gagal | Notifikasi + cek riwayat berkala |
| Deployment Protection Vercel memblokir request | Pastikan domain produksi publik / pakai bypass resmi |
| Vercel Firewall/bot protection | Izinkan user-agent/IP cron-job.org bila perlu |
| Secret bocor | Simpan di env Vercel + header cron-job.org; rotasi berkala |
| Shift timezone | Set timezone job ke `Asia/Jakarta` + helper hari operasional |

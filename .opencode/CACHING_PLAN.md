# CACHING PLAN — Pringmoni

> Status: **implementasi selesai + L3 tervalidasi** (branch `feature/be-caching-upstash`). Env Upstash (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) **opsional**; tanpa env, sistem tetap berjalan (fail-open) memakai cache memori Next.js per-instance.
>
> Tujuan: mengurangi beban query DB berulang saat halaman yang sama dikunjungi ulang, terutama di deploy serverless (Vercel) di mana cache proses tidak andal.

## 1. Akar masalah

1. **Serverless** (`vercel.json`): cache in-memory per-proses hilang saat cold start / pindah instance.
2. **Halaman mayoritas `"use client"` + server action di `useEffect`**: server action = POST, tidak pernah kena Data Cache / Router Cache Next.js. Setiap mount → action → query DB ulang.
3. **Belum ada caching data**: hanya React `cache()` pada `getCustomerMenuData` (dedup per-request), plus TTL in-memory ad-hoc di `src/lib/sesi.ts` dan throttle `lastAutoCancelRun`.
4. `revalidatePath` sudah dipakai luas, tetapi tanpa data cache efeknya nihil.

## 2. Arsitektur (Next.js + Upstash)

Tiga lapis, diimplementasikan lewat `src/lib/cache.ts`:

1. **L1 — React `cache()`**: dedup per-request (dipakai di fungsi read murni).
2. **L2 — `unstable_cache` (bawaan Next.js)**: cache lintas-request per-instance. Key memuat **versi domain** sehingga bump versi otomatis membuat key baru (L1 invalid tanpa menunggu TTL).
3. **L3 — Upstash Redis (`@upstash/redis`)**: cache bersama antar-instance/cold start. Nilai disimpan JSON dengan TTL.

Pola key: `pringmoni:cache:<domain>:v<versi>:<key>`.

Status lapis:

| Lapis | Status | Catatan |
|-------|--------|---------|
| L1 React `cache()` | ✅ sebagian | Dipakai untuk dedup per-request `getCustomerMenuData`; bukan wrapper generik karena butuh fungsi stabil. |
| L2 `unstable_cache` | ✅ semua `cachedJSON` | Aktif tanpa env tambahan. |
| L3 Upstash Redis | ✅ aktif, ⚠ sudah diuji runtime | Aktif otomatis bila kedua env diisi; PING/set/get/del dan invalidasi lintas klien sudah lolos. |

Invalidasi:
- `bumpVersi(domain)` → `INCR pringmoni:cache:ver:<domain>` di Upstash + update memo lokal (5 detik) → seluruh instance miss pada key versi baru.
- Data volatil (pesanan/dashboard) memakai TTL pendek agar tetap segar walau tanpa bump eksplisit.
- Domain turunan: `pesanan`/`menu`/`kategori`/`meja`/`users` ikut menaikkan versi `laporan`; `menu`/`meja` ikut `dashboard`; `users` ikut `logs`/`shift`/`reservasi`/`pesanan` (username tampil di sana); `voucher` ikut `reservasi`; `tipeMeja` ikut `pesanan`.

### Kenapa bukan `cacheComponents` / `"use cache"`
Migrasi ke `cacheComponents: true` mengubah model render (data uncached wajib Suspense) — terlalu berisiko untuk app ini. `unstable_cache` masih resmi berfungsi dan cukup. Alternatif lanjutan: `cacheHandlers` (plural) → Upstash untuk `revalidateTag` global, tetapi implementasi handler (stream/tag/soft-tag) jauh lebih kompleks.

### Invarian
- **Auth di luar cache**: `auth()`/`cookies()` tidak boleh masuk scope `unstable_cache`. Cek sesi dulu, lalu panggil cache dengan argumen (`role`, `filters`, `token`).
- **Serialisasi**: `Date`/`Decimal` menjadi string/number sebelum masuk cache. Fungsi dengan objek Prisma ber-Date hanya di-cache bila field Date tidak dipakai konsumen.
- **Fail-open**: bila Upstash tidak dikonfigurasi/error, `cachedJSON` tetap menjalankan query DB.
- **Realtime**: `DashboardRealtimeRefresh` & `useOrdersRealtime` memanggil `router.refresh()`; TTL pendek domain `pesanan`/`dashboard` menjaga data tidak basi.

## 3. Inventaris fungsi read & status cache

| Fungsi | Domain | TTL | Status |
|---|---|---|---|
| `getMenusForCustomer` | `menu` | 120s | ✅ diimplementasi |
| `getKategoriMenus` | `kategori` | 300s | ✅ diimplementasi |
| `getTagMenus` | `tag` | 300s | ✅ diimplementasi |
| `getVoucherAktif` | `voucher` | 120s | ✅ diimplementasi |
| `getDashboardStats` | `dashboard` | 30s | ✅ diimplementasi |
| `getDashboardCharts` | `dashboard` | 30s | ✅ diimplementasi |
| `getPaidStaleWarnings` | `dashboard` | 10s | ✅ diimplementasi |
| `getPesananForDashboard` | `pesanan` | 10s | ✅ diimplementasi |
| `getPaidOrdersForNotification` | `pesanan` | 5s | ✅ diimplementasi |
| `getPesananForCheckout` | `pesanan` | 10s | ✅ diimplementasi |
| `getCustomerPaymentStatus` | `pesanan` | 5s | ✅ diimplementasi |
| `getActivePesananByToken` | `pesanan` | 5s | ✅ diimplementasi |
| `getPesananByTokenAndId` | `pesanan` | 5s | ✅ diimplementasi |
| `getStatusPesananAktifMeja` | `pesanan` | 5s | ✅ diimplementasi |
| `getPesananById` | `pesanan` | 5s | ✅ diimplementasi |
| `getRefundInfo` | `pesanan` | 10s | ✅ diimplementasi |
| `getMenuFotos` | `menu` | 60s | ✅ diimplementasi |
| `getMenus` (dashboard) | `menu` | 60s | ✅ diimplementasi |
| `getVoucherList` | `voucher` | 120s | ✅ diimplementasi |
| `getUsers`, `getKasirUsers` | `users` | 120s | ✅ diimplementasi |
| `getMeja` | `meja` | 15s | ✅ diimplementasi |
| `getTipeMejas` | `tipeMeja` | 300s | ✅ diimplementasi |
| `getLaporanAll`, `getLaporanBanding` | `laporan` | 120–300s | ✅ diimplementasi |
| `getPesananBelumBayar`, `getPesananRiwayatKasir` | `pesanan` | 10s | ✅ diimplementasi |
| `getStokBahanList`, `getBahanDapurList`, `getRiwayatStok` | `stok` | 30s | ✅ diimplementasi |
| `getLogs`, `getUniqueUsers`, `getLogCount` | `logs` | 30–60s | ✅ diimplementasi |
| `getJadwalShift`, `getRiwayatShift`, `getDaftarKasir*` | `shift` / `users` | 60–300s | ✅ diimplementasi |
| `getPengaturan` | `pengaturan` | 300s | ✅ diimplementasi |
| `getReservasi`, `getMejaUntukReservasi` | `reservasi` | 15s | ✅ diimplementasi |
| `getShiftAktif`, `getKasKeluarAktif`, `getSisaPesanan` | — | — | ❌ jangan cache (uang/akurasi) |
| `getNotifikasiTerlambat` | — | — | ❌ ada side-effect sweep; pisahkan dulu |

### Fungsi yang sengaja tidak di-cache

| Fungsi | Alasan |
|--------|--------|
| `validateVoucher` | Butuh akurasi kuota/pemakaian voucher saat checkout. |
| `getMejaByToken` | Dipakai alur mutasi/checkout; status meja harus segar. |
| `getMejaTersediaPindah` | Ketersediaan meja harus real-time saat pindah meja. |
| `getPembayaranInfo` | Data pembayaran sensitif/akurasi nominal. |
| `getShiftAktif` | Perhitungan uang/shift berjalan. |
| `getKasKeluarAktif` | Perhitungan kas keluar berjalan. |
| `getSisaPesanan` | Angka sisa pesanan untuk tutup shift. |
| `getStaleOrders` | Bergantung pada sweep notifikasi; hindari melewati efek samping. |
| `getNotifikasiDashboard` | Memanggil `sweepTengahMalam` (efek samping). |
| `getReservasiCustomer`, `cekStatusReservasi` | Data pribadi dan status berbasis waktu/expiry. |
| `getLaporanPendapatan` dkk. | Sudah dibungkus `getLaporanAll`; cache terpisah belum perlu. |

## 4. Sizing Upstash untuk ~100 pengguna/bulan

- Free tier: **$0**, 250 MB, **500.000 command/bulan**, 10 GB bandwidth, 10.000 cmd/detik.
- Estimasi: ~5.000 page view/bulan × ~4 command ≈ 20.000 command/bulan (~4% kuota).
- Rekomendasi: **Free tier** cukup. Bila ingin proteksi, aktifkan PAYG dengan budget $1 (rate-limited, bukan tagihan kaget).

## 5. Env (menyusul)

```
UPSTASH_REDIS_REST_URL="https://xxxx.upstash.io"
UPSTASH_REDIS_REST_TOKEN="xxxx"
```

Tanpa env: `cachedJSON` fallback ke query DB (tetap benar, hanya tidak secepat dengan Upstash).

## 6. Verifikasi

- `npm run lint -- --quiet`
- `npx tsc --noEmit`
- `npm run graph:update`
- Manual: muat ulang halaman pesanan/dashboard/customer → query DB hanya pada cache miss; edit menu → katalog customer berubah setelah bump versi.
- `next build` hanya saat dev server mati.
- Runtime L3 (2026-12-03): `PING` → `PONG`, `SET`/`GET`/`DEL` key uji berhasil.
- Invalidasi lintas klien: klien A menyimpan key versi lama, klien B menaikkan versi, klien A membaca versi baru dan key baru miss. Key lama dibersihkan setelah uji.
- Test cache otomatis: `src/test/unit/lib/cache.test.ts` mencakup miss, hit, fail-open, dependency `laporan`, dan dedup domain.
- Manual aplikasi (muat ulang halaman + edit menu) belum dijalankan karena membutuhkan dev server aktif; langkahnya tetap di atas.

## 7. Follow-up

1. Evaluasi produksi dengan Upstash asli: hit rate, TTL, jumlah command, dan invalidasi lintas instance nyata.
2. Phase 2 selesai: `getDashboardStats` + `getDashboardCharts` diparallelkan; polling kasir satu action tidak lagi dibungkus `Promise.all`.
3. Verifikasi manual di dev server: muat ulang dashboard/pesanan/customer dan edit menu untuk memastikan hit/miss + invalidasi bekerja di aplikasi penuh.
4. Opsional: `cacheHandlers` → Upstash untuk invalidasi global berbasis tag.

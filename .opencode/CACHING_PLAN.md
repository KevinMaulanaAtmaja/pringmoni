# CACHING PLAN — Pringmoni

> Status: **implementasi selesai + L3 tervalidasi + hardening observability/single-flight + normalisasi JSON-safe** (branch `feature/be-caching-upstash`). Env Upstash (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) **opsional**; tanpa env, sistem tetap berjalan (fail-open) memakai cache memori Next.js per-instance. Sisa: verifikasi runtime di dev server + evaluasi env produksi (checklist §5.1).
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
 - **Serialisasi**: `cachedJSON` menormalisasi seluruh hasil ke JSON-safe (`Date`/`Decimal` → string ISO/string) sebelum masuk L2/L3, sehingga tipe runtime konsisten antara L2 dan L3. Konsumen menerima `Date | string` bila field tersebut ikut dikembalikan.
- **Fail-open**: bila Upstash tidak dikonfigurasi/error, `cachedJSON` tetap menjalankan query DB.
- **Single-flight**: permintaan bersamaan untuk key yang sama menunggu satu promise (`pending` di `src/lib/cache.ts`), sehingga miss tidak menembak DB berulang.
- **Observability**: `CACHE_DEBUG=1` mencatat event `l3-hit`/`l3-miss`/`l3-error`/`sumber`/`single-flight`; `getStatistikCache()` menyediakan snapshot counter untuk diagnostic.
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

### 5.1 Checklist produksi Upstash (L3)

- [ ] Isi `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` di environment produksi (Vercel → Environment Variables, scope Production).
- [ ] Set `CACHE_DEBUG=0` di produksi (hindari log per-request); aktifkan `1` sementara jika perlu diagnosa.
- [ ] Verifikasi koneksi: `redis-cli PING` ke REST URL atau cek log `l3-hit`/`l3-miss` tidak `l3-error`.
- [ ] Pantau `getStatistikCache()` (l3Hit/l3Miss/l3Error/singleFlight) setelah beberapa trafik; `l3Error` harus 0.
- [ ] Pastikan domain volatil tetap TTL pendek: `pesanan` 5–10s, `dashboard` 10–30s, `meja`/`reservasi` 15s.
- [ ] Uji invalidasi lintas instance: edit menu di instance A → instance B melihat katalog baru (versi `menu` sudah naik).
- [ ] Cek kuota Upstash: command/bulan masih jauh di bawah free tier (500k); pertimbangkan PAYG budget $1 bila mendekati.
- [ ] Rollback aman: hapus env → sistem otomatis fail-open ke L2/DB tanpa crash.

### 5.2 Health check

- CLI (tanpa dev server): `npm run cache:health` — cek env, `PING`, key versi `pringmoni:cache:ver:*`.
  - `node scripts/cache-health.mjs --write` — uji `SET`/`GET`/`TTL`/`DEL` (key uji dihapus otomatis).
  - `node scripts/cache-health.mjs --keys` — daftar key cache aktif per domain + TTL.
  - `node scripts/cache-health.mjs --pages --timeout=60000` — cek status semua halaman utama terhadap `http://localhost:3000` (dev server harus aktif; compile pertama bisa lambat).
  - `node scripts/cache-health.mjs --login=<user>:<pass> --role=owner|cashier|waiter` — login NextAuth via HTTP lalu cek halaman sesuai role (status 200 = berhasil; 307 = ditolak proxy).
  - `--json` untuk output mesin; `--base=http://host:port` dan `--token-meja=<token>` bila perlu.
  - Catatan Windows: flag lebih andal dipanggil langsung via `node` daripada `npm run ... --`.
- Endpoint (butuh dev server): `GET /api/cache/health` — `PING` L3, key versi, dan `getStatistikCache()`.
  - `?probe=1` — panggil `getKategoriMenus()` nyata: membuktikan L3 write + L2 hit (panggilan kedua cepat, counter L3 tidak bertambah).
  - `?probe=l3` — pre-seed key L3 sementara lalu panggil `cachedJSON` dengan key baru: membuktikan L3 read (`asal=l3`, `l3Hit` naik, `sumber` 0).
  - Dev: terbuka; jika `CACHE_HEALTH_TOKEN` diset, wajib header `x-cache-health-token`.
  - Produksi: selalu 404 kecuali `CACHE_HEALTH_TOKEN` diset **dan** header cocok.
- Script/endpoint tidak pernah mencetak URL/token; pengujian tulis hanya key sementara ber-TTL dan dihapus setelah uji.

## 6. Verifikasi

- `npm run lint -- --quiet`
- `npx tsc --noEmit`
- `npm run graph:update`
- Manual: muat ulang halaman pesanan/dashboard/customer → query DB hanya pada cache miss; edit menu → katalog customer berubah setelah bump versi.
- `next build` hanya saat dev server mati.
- Runtime L3 (2026-12-03): `PING` → `PONG`, `SET`/`GET`/`DEL` key uji berhasil.
- Invalidasi lintas klien: klien A menyimpan key versi lama, klien B menaikkan versi, klien A membaca versi baru dan key baru miss. Key lama dibersihkan setelah uji.
- Test cache otomatis: `src/test/unit/lib/cache.test.ts` mencakup miss, hit, fail-open, dependency `laporan`, dan dedup domain.
- Hardening 2026-12-04: single-flight + observability L3 ditambahkan; `npx tsc --noEmit --pretty false` dan `npm run lint -- --quiet` bersih (0 error).
- Normalisasi 2026-12-05: `cachedJSON` menormalisasi `Date` → ISO string dan `Prisma.Decimal` → string sebelum L2/L3; kontrak tipe cached read diselaraskan (`Date | string`) di `menu`, `meja`, `users`, `voucher`, `stok`, `refund`. `tsc` 0 error, `lint` 0 error (43 warning pre-existing).
- L1 2026-12-05: evaluasi ulang seluruh call site — `getCustomerMenuData` tetap satu-satunya wrapper L1 (komposisi data customer). Tidak ada call site lain yang jelas memanggil read yang sama >1x dalam satu request, jadi tidak ada wrapper L1 baru; fungsi uang/meja-token/notifikasi tetap tanpa L1.
- Manual aplikasi (muat ulang halaman + edit menu) belum dijalankan karena membutuhkan dev server aktif; langkahnya tetap di atas.
- Health check 2026-12-05: `node scripts/cache-health.mjs --write` → `PING=PONG`, `SET/GET/TTL/DEL` OK (ttl 60s), key uji dibersihkan; belum ada key versi karena belum ada trafik aplikasi.
- Probe L2 2026-12-05: `GET /api/cache/health?probe=1` → panggilan 1 `l3Miss=1`, `sumber=1`, key `pringmoni:cache:kategori:v0:list` (ttl 300); panggilan 2 83ms tanpa tambahan counter (L2 hit).
- Probe L3 2026-12-05: `GET /api/cache/health?probe=l3` → `asal="l3"`, `l3Hit` naik (1→2), `sumber=0` (tidak menyentuh DB); key uji dibersihkan setelah uji.
- Halaman 2026-12-05 (dev server aktif): `/`, `/login`, `/reservasi/status`, `/api/cache/health`, customer `/E2E87B430EA` → 200; `/reservasi/PRINGSEWU26` & `/cek` → 200 setelah timeout compile pertama diperpanjang; semua `/dashboard/*` → 307 redirect login (bukan 500). GET saja tidak memicu server action (client component), jadi bukti cache memakai probe; headless Chrome `--dump-dom` dihentikan karena hang.
- Login role 2026-12-05: owner `pohan`, cashier `izza`, waiter `kevinma` → login 302 + session cookie. Halaman sesuai role semua 200 (owner 10, cashier 7, waiter 3). `/dashboard/reservasi` untuk owner 307 karena memang hanya untuk cashier (sesuai `proxy.ts`).
- Bukti cache dari trafik halaman nyata: setelah render dashboard owner muncul key `pringmoni:cache:dashboard:v0:stats:owner` dan `...:charts:owner` (TTL ~20s), jadi L2/L3 terpakai oleh halaman ber-auth.
- Audit cakupan 2026-12-05: semua page dashboard/customer membaca via action ber-`cachedJSON` (L2/L3). Pengecualian sengaja *live*: `getMejaByToken`, `getPembayaranInfo`, `getShiftAktif`, `getKasKeluarAktif`, `getReservasiCustomer`, `cekStatusReservasi`, notifikasi/stale-order, dan semua mutasi. L1 tetap hanya `getCustomerMenuData` (dedup per request).

## 7. Follow-up

1. Evaluasi produksi dengan Upstash asli: hit rate, TTL, jumlah command, dan invalidasi lintas instance nyata. Instrumentasi sudah tersedia via `CACHE_DEBUG=1` + `getStatistikCache()`; evaluasi aktual tetap menunggu env produksi.
2. Phase 2 selesai: `getDashboardStats` + `getDashboardCharts` diparallelkan; polling kasir satu action tidak lagi dibungkus `Promise.all`.
3. Verifikasi manual di dev server: muat ulang dashboard/pesanan/customer dan edit menu untuk memastikan hit/miss + invalidasi bekerja di aplikasi penuh.
   - L1 final: tidak ada wrapper baru; hanya `getCustomerMenuData`. Jangan L1-kan fungsi uang/shift/token meja/notifikasi (butuh data segar per request).
4. Opsional dan belum: `cacheHandlers` → Upstash untuk invalidasi global berbasis tag. Ini butuh migrasi ke `cacheComponents: true` + `"use cache"`; sengaja ditunda karena berisiko.

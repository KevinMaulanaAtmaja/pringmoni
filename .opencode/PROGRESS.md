# PROGRESS - Sesi 2026-06-10 (Backup data otomatis PBI-8.3)

## SELESAI
- `src/lib/backup.ts`: ekspor seluruh tabel bisnis + `Logs` 90 hari terakhir (semua tipe), gzip `.json.gz`, upload/list/delete ke Supabase Storage bucket privat via REST (`SUPABASE_SERVICE_ROLE_KEY`), rotasi retensi 7/12/5.
- `src/app/api/cron/backup/route.ts`: `GET /api/cron/backup?type=weekly|monthly|yearly`, auth `Bearer CRON_SECRET`, maxDuration 60.
- `.env.example`: tambah `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BACKUP_BUCKET`.
- Docs: `PRD.md` (PBI-8.3 Done), `ARCHITECTURE.md` (§9.1), `.opencode/plan/BACKUP_DATA_PLAN.md`.

## BELUM (butuh user)
- Isi `SUPABASE_SERVICE_ROLE_KEY` di `.env`/Vercel + buat bucket privat `pringmoni-backups` di Supabase Storage.
- Pasang 3 job cron-job.org (mingguan/bulanan/tahunan) dengan header `Authorization: Bearer <CRON_SECRET>`.
- Restore manual oleh dev (prosedur di plan) bila diperlukan.

## VERIFIKASI
- `npx tsc --noEmit`: lulus.
- `npx eslint src/lib/backup.ts src/app/api/cron/backup/route.ts`: 0 error.

---

# PROGRESS - Sesi 2026-12-12 (UI/UX unslop + motion Fase A-C parsial)

## SELESAI
- Skill project-level: .opencode/skill/ui-ux-pro-max/ dipasang (nextlevelbuilder/ui-ux-pro-max-skill). Plan: .opencode/plan/UIUX_MOTION_UNSLOP_PLAN.md (audit + strategi GSAP/Anime.js, palet dikunci ke token existing; status Fase A-D diperbarui).
- Dependensi animasi: gsap@^3.15.1, nimejs@^5.0.1 di package.json + lockfile.
- Fondasi motion: src/lib/motion.ts; src/components/motion/{reveal,stagger-group,count-up}.tsx (GSAP, reduced-motion no-op, cleanup); src/components/motion/pop-in.tsx (Anime.js).
- Wiring: dashboard StatGrid/StatCard (stagger+count-up) + chart Reveal (src/app/dashboard/page.tsx); reservasi notice/sukses PopIn + grid StaggerGroup; kasir grid �Belum Bayar� StaggerGroup.
- Unslop/token: src/app/dashboard/reservasi/page.tsx (gradient/shadow-2xl dekoratif & hardcode merah/biru utama dinetralkan ke token), src/app/(auth)/login/page.tsx (layout branded Pringmoni, flow login/takeover tetap), halaman publik customer/reservasi de-blur/de-shadow dekoratif ((customer)/[tokenMeja]/*, eservasi/[kodeAkses]/*), src/app/dashboard/kasir/page.tsx + pesanan-baru/[id]/page.tsx + src/app/dashboard/shift/page.tsx token cleanup; kasir/pesanan-baru toast pakai PopIn (Anime.js).
- Keputusan loading: loading.tsx untuk route-level; skeleton inline hanya untuk client-fetch/refetch dengan pola skeleton sama.

## VERIFIKASI
- 
px tsc --noEmit: lulus.
- 
pm run lint -- --quiet: 0 error (warning pre-existing repo).
- 
pm run graph:update: dijalankan setelah perubahan kode.

## BELUM
- Smoke visual manual (375/768/1024/1440, dark mode, kontras/focus, reduced-motion) belum.
- Review semantik warna status bayar/lunas di kasir (perubahan token perlu dicek visual).
- Micro-interaction Anime.js dipakai juga di toast pesanan baru kasir + toast keranjang customer (PopIn).
- Belum commit.
# PROGRESS - Sesi 2026-12-08 (Agentation tidak tampil di production)

## SELESAI
- `next.config.ts`: `AGENTATION_ENABLED` dipaksa `false` saat `VERCEL_ENV === "production"`, jadi toolbar tidak pernah dirender di deployment production meski branch bukan `main` atau env override di-set. Perilaku lokal (deteksi branch) dan preview tetap sama.

## VERIFIKASI
- `npx tsc --noEmit`: 0 error. `npx eslint next.config.ts`: 0 error.
- Belum deploy ulang (menunggu push + redeploy Vercel).

---

# PROGRESS - Sesi 2026-12-05 (Health check + probe cache L2/L3)

## SELESAI
- `scripts/cache-health.mjs` + script npm `cache:health`: cek env/`PING`/key versi; flag `--write`, `--keys`, `--pages`, `--timeout`, `--json`.
- `src/app/api/cache/health/route.ts`: status L3 + `getStatistikCache()`; `?probe=1` (uji L3 write + L2 hit via `getKategoriMenus`) dan `?probe=l3` (uji L3 read via `cachedJSON` dengan key baru). Produksi wajib `CACHE_HEALTH_TOKEN`.
- Verifikasi memakai `.env` (bukan `.env.local`): `PING=PONG`, `SET/GET/TTL/DEL` OK; probe L2 → `l3Miss=1`+`sumber=1` lalu panggilan kedua 83ms tanpa counter baru; probe L3 → `asal="l3"`, `l3Hit` naik, `sumber=0`.
- Cek halaman (dev server aktif): `/`, `/login`, `/reservasi/status`, `/api/cache/health`, customer `/E2E87B430EA` → 200; `/reservasi/PRINGSEWU26` & `/cek` → 200; `/dashboard/*` → 307 (redirect login, bukan 500).
- Login role nyata: owner `pohan` (10 halaman 200), cashier `izza` (7 halaman 200), waiter `kevinma` (3 halaman 200); `/dashboard/reservasi` hanya cashier. Render dashboard owner menghasilkan key L3 `dashboard:v0:stats:owner` + `charts:owner` (TTL ~20s).
- `CACHING_PLAN.md` §5.2 + catatan verifikasi diperbarui.

## BELUM
- Lint seluruh repo (melewati timeout 180s); lint file baru bersih.
- Offline cache (Fase 3–5) tetap menunggu perintah.

---

# PROGRESS - Sesi 2026-12-05 (Fase 1–2 cache L1–L3; offline belum)

## SELESAI
- `src/lib/cache.ts`: `cachedJSON` kini menormalisasi hasil ke JSON-safe (`Date` → ISO string, `Prisma.Decimal` → string) sebelum masuk L2/L3, sehingga tipe runtime konsisten antara L2 (memori) dan L3 (Redis JSON). Tambah tipe `JSONSafe<T>` dan helper `keJSONSafe`.
- Kontrak tipe cached read diselaraskan ke `Date | string`: `MenuWithKategori`/`KategoriMenuCache` (`menu.ts`), `MejaResult` (`meja.ts`), `UserWithRole` (`users.ts`), `VoucherWithUsage` (`voucher.ts`), `StokBahanWithType` (`stok-bahan.ts`), `RefundInfo` (`refund.ts`); konsumen `menu-management.tsx`, `kasir/pesanan-baru/page.tsx`, `dashboard/pesanan/[id]/page.tsx` disesuaikan.
- Fase 2 L1: evaluasi seluruh call site — `getCustomerMenuData` tetap satu-satunya wrapper L1 yang ada; tidak ada call site lain yang jelas memanggil read yang sama >1x per request, jadi tidak ada wrapper L1 baru (fungsi uang/shift/token meja/notifikasi tetap tanpa L1).
- `CACHING_PLAN.md`: tambah §5.1 checklist produksi Upstash + catatan normalisasi/L1; `OFFLINE_CACHE_PLAN.md`: Fase 1 & 2 ditandai selesai (eksekusi produksi menunggu env).

## VERIFIKASI
- `npx tsc --noEmit --pretty false`: 0 error.
- `npm run lint -- --quiet`: 0 error (43 warning pre-existing).
- `npm run graph:update`: 2832 nodes, 5569 edges, 243 communities.
- Test tidak dijalankan (sesuai AGENTS: hanya atas permintaan eksplisit).
- Verifikasi manual dev server & evaluasi Upstash produksi belum (butuh env/dev server user).

## BELUM
- Offline cache (Fase 3–5 `OFFLINE_CACHE_PLAN.md`) sengaja ditunda sampai diperintahkan user.
- `cacheHandlers`/tag invalidation global tetap ditunda.

---

# PROGRESS - Sesi 2026-12-04 (Hardening cache L2/L3)

> Lanjutan `.opencode/plan/CACHING_PLAN.md`; bukan implementasi offline.

## SELESAI
- `src/lib/cache.ts`: tambah **single-flight** per cache key (`pending` map) agar permintaan bersamaan saat miss tidak menembak DB berulang.
- `src/lib/cache.ts`: tambah counter `l3Hit`/`l3Miss`/`l3Error`/`sumber`/`singleFlight` + `getStatistikCache()`.
- `src/lib/cache.ts`: log diagnostic via `CACHE_DEBUG=1` (event + domain, tanpa key/PII).
- `.env.example`: tambah `CACHE_DEBUG=0`.
- `.opencode/plan/CACHING_PLAN.md`: catat invarian single-flight/observability dan status follow-up.
- `.opencode/plan/OFFLINE_CACHE_PLAN.md`: rencana offline ditulis terpisah (belum diimplementasi).

## VERIFIKASI
- `npx tsc --noEmit --pretty false`: 0 error.
- `npx eslint src/lib/cache.ts`: 0 error.
- `npm run lint -- --quiet`: 0 error, 43 warning pre-existing.
- `npm run graph:update`: 2824 nodes, 5560 edges, 238 communities.

## BELUM
- Test otomatis tidak dijalankan (sesuai AGENTS: hanya atas permintaan eksplisit).
- Evaluasi produksi Upstash (hit rate/TTL/command) dan verifikasi manual dev server tetap menunggu env/dev server.
- Normalisasi `Date`/`Decimal` menyeluruh, L1 rollout, dan `cacheHandlers` masih belum.

---

# PROGRESS - Sesi 2026-11-28 (Agentation berbasis branch)

## SELESAI
- Agentation toolbar tidak lagi diikat `NODE_ENV === "development"`. `next.config.ts` mendeteksi branch git saat config dimuat dan men-set `AGENTATION_ENABLED` (`true` untuk semua branch kecuali `main`/detached HEAD, sehingga `develop` + turunannya muncul; override lewat env var `AGENTATION_ENABLED` tetap didukung). `src/app/layout.tsx` merender toolbar dari flag tersebut. Perlu restart dev server setelah pindah branch agar flag dihitung ulang.

## VERIFIKASI
- `npx tsc --noEmit`: 0 error. `npm run lint -- --quiet`: 0 error (warning pre-existing).
- `npx tsx -e "import cfg from './next.config.ts'; console.log(cfg.env)"` di `feature/ai-voice-spk` -> `{ AGENTATION_ENABLED: 'true' }`; dengan `AGENTATION_ENABLED=false` -> `'false'`.
- Uji worktree sementara: `develop` -> `'true'`, `main` -> `'false'` (toolbar tidak dirender). Worktree dibersihkan setelah uji.

---

# PROGRESS - Sesi 2026-11-28 (Searchbar HP ringkas, UX voucher, lanjutan tag Panas/Dingin)

> Lanjutan branch `feature/fe-dine-in-ux`; rencana di `.opencode/plan/DINE_IN_UX_PLAN.md`.

## SELESAI
- Searchbar sticky dine-in dibuat ringkas di HP: input `h-9` + teks lebih kecil (`xs`), ikon search/mic diperkecil, tab Resto/Cafe dan pill kategori digabung dalam satu baris scroll di semua breakpoint. Grup Resto/Cafe diberi wadah pill `border border-border/60 bg-muted/60 p-0.5 sm:p-1` + pemisah vertikal `w-px h-5 sm:h-6` agar **jelas terpisah** dari kategori biasa di HP; jarak internal antar Resto/Cafe tetap disamakan (`gap-1.5 sm:gap-2`). Kartu filter tidak lagi mendesak grid menu.
- Voucher: kartu besar di halaman menu dihapus. `VoucherPicker` diexpor dari `cart-sheet.tsx` dan dipakai `CartSheet` + `FloatingCartPanel`: daftar kartu (nama, kode, diskon %, minimal belanja), status `Pakai` / `Dipakai` / `Belum cukup`, lepas voucher, dan input kode yang tersembunyi sampai dibuka. Validasi tetap `validateVoucher` (server) di kedua pemilih.
- Mic pencarian dibuat lebih terlihat sebagai chip ikon sekunder (tanpa tulisan): `border-primary/25 bg-primary/10 text-primary shadow-sm`, `size-8 sm:size-9`, + tooltip, bukan ghost icon. Sheet menjelaskan kuota rekomendasi AI terbatas; setelah hasil muncul, tombol mic/manual dinonaktifkan sampai **Cari lagi** ditekan agar klik ganda tidak menghabiskan free API key Gemini. Rate limit server tetap `voice: 10x/10 menit` (`rate-limiter.ts`).
- Lanjutan tag Panas/Dingin: `print-struk.ts` kini membaca tag `[Varian: ...]` lewat `pisahCatatanItem`, mencetak varian sebagai `[PANAS]`/`[DINGIN]` pada copy pelanggan & kitchen serta catatan item terpisah; tag mentah tidak dicetak. Test struk ditambahkan.
- Error `RoleUser.gudang` diperbaiki: entri `gudang` dihapus dari `KIND_PER_ROLE` (`notifikasi.ts`) dan `roleColors`/`roleLabels` (`users/page.tsx`). `gudang` adalah nilai `LokasiStok`, bukan role user; enum Prisma `RoleUser` hanya `owner | cashier | waiter | kitchen`, dan `owner` sudah menerima notifikasi `stok_menipis`.
- Catatan hasil merge `feature/ai-voice-spk`: skema/migrasi role GUDANG dari branch AI dipertahankan, sehingga `KIND_PER_ROLE`, `roleColors`, `roleLabels`, dan opsi role di `users/page.tsx` diselaraskan kembali dengan enum `RoleUser` yang memuat `gudang`. Notifikasi `stok_menipis` kini menjadi milik role `gudang`.
- Kartu menu & detail customer: angka stok harian **tidak ditampilkan** lagi (`Sisa N porsi` / `Sisa 10 porsi` dihapus dari kartu dan dialog) karena cepat basi dan membuat kartu ramai. `getMenusForCustomer()` sekarang ikut mengembalikan menu ber-`statusMenu: 'habis'` (stok harian 0) supaya tetap terlihat dengan badge/teks **Habis**; stok harian tetap membatasi jumlah di keranjang, `handleTambah`, dan validasi checkout. Test `getMenusForCustomer` diperluas untuk menu habis.
- Tampilan habis diperbagus: state netral (bukan merah error), border `border-border/70` + latar `bg-muted/20`, foto diredupkan ringan, badge `Ban` + "Habis", keterangan kecil "Stok habis" di bawah harga, dan detail dialog berisi ikon + judul situasional + pesan + tombol **Lihat menu lain** (`DialogClose`). Nama/harga tetap terbaca, customer tidak menemui jalan buntu.
- Dokumen disinkronkan: PRD (catatan UX dine-in, varian suhu, PBI-10.4) + `DINE_IN_UX_PLAN.md`.

## VERIFIKASI
- `npx eslint` pada 5 file yang diubah: 0 error.
- `npx vitest run src/test/unit/lib/print-struk.test.ts src/test/unit/lib/catatan-item.test.ts`: 14/14 passed.
- `npx vitest run src/test/unit/app/actions/notifikasi.test.ts src/test/unit/lib/print-struk.test.ts src/test/unit/lib/catatan-item.test.ts`: 29 passed / 1 failed. Satu failure pre-existing (`membatalkan pesanan basi saat sweep tengah malam dan mencatat log`): mock `prisma.reservasi` belum ada, `finalizeReservasiUntukMeja` error di `reservasi.ts:91`. Tidak ada ekspektasi test yang diubah.
- `npx vitest run src/test/unit/app/actions/pesanan.test.ts -t getMenusForCustomer`: 1 passed / 86 skipped (fixture menu `statusMenu: 'habis'`, `stokManual: 0` ikut terpetakan dengan `porsiTersedia: 0`).
- `npm run lint -- --quiet`: 0 error (43 warning pre-existing di plugin/coverage/kode lama).
- `npm run test` (suite penuh): 647 passed / 31 failed / 1 skipped. Kegagalan **pre-existing di luar scope sesi ini**: mock `prisma.reservasi` belum ada di `kasir/pesanan/meja/dashboard/notifikasi/refund`, `after()` Next dipanggil di luar request scope di `pesanan.test.ts`, filter log kategori, dan test refund bergantung tanggal. Tidak ada test yang dilonggarkan/diubah ekspektasinya.
- `npx tsc --noEmit --incremental false`: **0 error** setelah entri `gudang` dibersihkan.
- `npm run graph:update` dijalankan ulang setelah perubahan UI habis: 2732 nodes, 5122 edges, 241 communities. `npm run lint -- --quiet` tetap 0 error (43 warning pre-existing) dan `npx tsc --noEmit --incremental false` 0 error setelah revisi `menu-card.tsx` serta chip mic/`voice-order-sheet.tsx`.

## BELUM
- Uji visual manual via dev server user (searchbar HP, jarak/gaya pill Resto/Cafe vs kategori, pemilih voucher di sheet/panel, kartu & detail menu dengan stok harian habis).
- Commit `feature/fe-dine-in-ux` (`5867f9f`) dan merge ke `develop` (`36e8704`) sudah dipush. Merge `feature/ai-voice-spk` ke `develop` dan sinkronisasi balik ke branch AI menyusul.

---

# PROGRESS - Sesi 2026-11-27 (UX dine-in meniru pola reservasi)

> Branch `feature/fe-dine-in-ux` dari `develop`; rencana di `.opencode/plan/DINE_IN_UX_PLAN.md`.

## SELESAI
- Halaman menu dine-in (`src/app/(customer)/[tokenMeja]/page.tsx`): filter search + mic + tab Resto/Cafe + kategori dipindah ke kartu sticky `top-16 z-40` dan **selalu tampil** (auto-hide/reveal dibatalkan sesuai feedback). Layout: mic di dalam kolom search, Resto/Cafe segmented control (`role="tablist"`), kategori pills tanpa scrollbar terlihat. Bar search tidak memuat info meja/item/total/voucher.
- Nomor meja tetap di header; voucher dan detail lengkap hanya ada di panel/sheet keranjang. Teks "N menu tersedia" dihapus.
- Voucher jadi kartu ringkas dengan keterangan minimal belanja saat voucher dipilih tapi belum memenuhi syarat; empty state menu punya tombol "Hapus filter".
- Header responsif: mark "P", brand + badge meja tumpuk di HP / sejajar di `sm+`, aksi ikon-only di HP, cart badge ringkas, `h-14 sm:h-16`; filter sticky `top-14 sm:top-16`. CTA "Pesanan" tetap ada saat ada pesanan aktif.
- Voucher: kartu "Pakai voucher" dengan toggle pilih/lepas, tombol "Hapus", info kurang nominal / nominal hemat, scrollbar pills disembunyikan.
- Peringatan "Meja Sedang Digunakan" hanya muncul jika `statusMeja === "terpakai"` dan `adaPesananAktif`; meja kosong tidak muncul.
- `src/components/customer/floating-cart-panel.tsx` (baru): panel keranjang sticky di kolom kanan breakpoint `xl`, dengan list scroll mandiri, stepper qty, voucher, total, Checkout. Grid menu tidak tertutup.
- `src/components/customer/cart-sheet.tsx`: prop `side` (`right`/`bottom`) + `getItemKey` diekspor; trigger mobile kini membuka sheet bawah.
- Bar keranjang mobile/tablet: ringkas di bawah (`inset-x-0`, `3.75rem + env(safe-area-inset-bottom)`, `z-40`, `xl:hidden`, `max-w-sm sm:max-w-md`). Kiri: foto menu bulat maks 3 + badge `+N`, tanpa nama; tengah: ringkasan `N item · Rp total` + "Ketuk untuk lihat keranjang" (atau "Belum ada menu dipilih"); kanan: ikon `ShoppingCart` primary. Ditekan membuka keranjang samping `side="right"`. Toast `7.25rem + safe-area`; `main` `pb-32`.
- Dialog konfirmasi saat pindah meja / scan meja lain sementara keranjang belum kosong.

## VERIFIKASI
- `npx eslint` pada 3 file yang diubah: 0 error. (`npm run lint -- --quiet` terakhir: 0 error, warning lama tetap.)
- `npx tsc --noEmit --incremental false`: 3 error pre-existing di luar scope ini — `src/app/actions/notifikasi.ts:85` dan `src/app/dashboard/users/page.tsx:46,54` (`gudang` belum ada di `RoleUser`).
- `npm run graph:update`: sukses setelah revisi layout searchbar & bar keranjang.
- Belum: cek visual manual via dev server user; perbaikan error `RoleUser` jika disetujui; `npm run build`; test tidak dijalankan tanpa permintaan eksplisit.

## BELUM
- Commit/PR (belum diminta user).
---

# PROGRESS - Sesi 2026-11-25 (Kartu QR meja siap cetak + hide label mode tipe)

## Selesai
- `src/app/dashboard/meja/page.tsx`: dialog QR didesain ulang sebagai kartu meja (brand, nomor besar, QR 196px, instruksi singkat, tipe + kapasitas) dengan tombol **Cetak QR** (`window.print()`) dan **Unduh PNG**. Status/token/info reservasi jadi info layar saja.
- `src/app/globals.css`: `@media print` scoped via `body:has(.qr-print-dialog)` — hanya `.qr-print-card` yang tampil di kertas; tidak memengaruhi print halaman lain.
- Label mode tipe ("1 customer", "Bebas", duplikat nama tipe) dihapus dari tabel `/dashboard/meja` dan pilihan meja form reservasi customer (`src/app/reservasi/[kodeAkses]/page.tsx`); tombol auto jadi "Resto pilihkan meja".
- PRD: PBI-8.1 done + catatan kartu cetak & label mode tipe.
- Banner "Sudah punya reservasi?" di step 1 form reservasi dihapus (duplikat tombol sticky "Cek Reservasi" di header).

## Verifikasi
- `npm run lint -- --quiet`: 0 error (45 warning baseline di luar file yang diubah).
- `npx tsc --noEmit`: hanya 1 error baseline `dashboard.test.ts:38` (`getStaleOrders`), tidak ada error baru.
- Test tidak dijalankan sesuai rule. `npm run graph:update` dijalankan setelah perubahan.

---

# PROGRESS - Sesi 2026-11-23 (Meja QR kosong di reservasi + rule test)

## Selesai
- Investigasi feedback `/reservasi/PRINGSEWU26`: dari 8 meja, 5 berstatus `kosong` dan punya QR, tapi 3 di antaramya (K002, K004, A1) terblokir reservasi `dikonfirmasi` lama (Nov 4/6/19) yang tidak pernah di-expire — `expireReservasiLazy()` hanya memproses `menunggu_kedatangan`.
- `src/lib/reservasi.ts`: expiry lazy kini juga menutup reservasi `dikonfirmasi` lewat `batasKonfirmasi` (tanpa `pesananId`) menjadi `no_show` + `noShowAt`, selain `expired` untuk `menunggu_kedatangan`.
- Filter reservasi aktif di `reservasi-customer.ts` (list + submit), `meja.ts` (`getMeja`), dan `reservasi.ts` (create + daftar meja tersedia) kini menyertakan `batasKonfirmasi >= sekarang`.
- UI form reservasi: ringkasan "X meja QR kosong · Y meja Tanpa QR kosong" ditampilkan di atas pilihan meja, sehingga semua meja kosong terlihat jelas.
- Cek menu owner `/dashboard/meja`: fitur Kriteria/tipe meja (token acak, `khususSatuCustomer`, `modeBebas`, prefix K001/KA001 otomatis) sudah terpasang. Data existing: 8 meja belum diberi kriteria (tampil "Umum"), 2 kriteria sudah ada di DB.
- Rule baru: `AGENTS.md` → dilarang menjalankan/membuat kode test kecuali diminta eksplisit; `CONVENTIONS.md` §3 diselaraskan (verifikasi wajib lint + tsc, bukan npm test).
- Dokumen PRD/ARCHITECTURE diperbarui; graphify di-refresh.

## Follow-up: error halaman /dashboard/meja owner
- Penyebab: migrasi `20261123000000_kriteria_meja_dynamic_tipe` belum terpasang di DB (kolom `prefix_kode` tidak ada), jadi `getMeja()` (raw SQL) dan `getKriteriaMejas()` (Prisma) error saat halaman dibuka.
- File migrasi memiliki BOM UTF-8 di awal → `migrate deploy` gagal dengan `P3018` / syntax error `\ufeff`. BOM dihapus, failed migration di-`resolve --rolled-back`, lalu `npx prisma migrate deploy` sukses (35 migrasi terpasang).
- Prefix kriteria yang dihasilkan migrasi: `Meja Bebas` → `ME`, `Meja Khusus 1 Customer` → `M` (keduanya unik).
- Perbaikan TS baseline di `src/app/actions/meja.ts`: `kriteriaMejaId` yang `null` kini ditolak sebelum `generateNomorMeja()`.

## Verifikasi
- `npx tsc --noEmit`: tersisa 1 error baseline di file test lama (`dashboard.test.ts:38` — `getStaleOrders`), tidak ada error baru di kode aplikasi.
- `npm run lint -- --quiet`: 0 error pada file aplikasi yang diubah; 2 error lama di `meja.test.ts:129` & `pesanan.test.ts:1` (`no-explicit-any`) sengaja tidak disentuh sesuai rule test.
- Query DB read-only setelah perbaikan: 5 meja QR kosong tampil (A1, K002, K003, K004, K005), sebelumnya hanya 2.
- Query ORM + raw SQL untuk kriteria/meja.owner sukses setelah migrasi.
- Test sengaja **tidak dijalankan/dibuat** sesuai rule baru.

---

# PROGRESS - Sesi 2026-11-20 (Role GUDANG + scope notifikasi + agentation dev-only)

## Selesai
- `agentation`: toolbar kini muncul otomatis saat `NODE_ENV=development` (tanpa env flag) dan tetap tersembunyi di production/preview Vercel (`next build` → `NODE_ENV=production`).
- Role baru **GUDANG**: `prisma/schema.prisma` + migrasi `20261120000000_add_role_gudang`, `prisma generate`, `prisma migrate deploy` berhasil.
- Akses stok bahan: `/dashboard/stok-bahan` + seluruh action `stok-bahan.ts` hanya untuk GUDANG (`requireGudang`). OWNER tidak lagi melihat menu sidebar (desktop & mobile), diblokir proxy, dan action menolak.
- Sidebar GUDANG hanya Dashboard + Stok Bahan; halaman Users punya label/filter/opsi role Gudang; skeleton & judul dashboard mendukung GUDANG; stat GUDANG menyembunyikan pendapatan/meja.
- Notifikasi: pesanan aktif & refund difilter `createdAt >= awal hari` (pesanan >1 hari tidak muncul di dropdown lonceng). Notifikasi `stok_menipis` hanya untuk GUDANG, bukan OWNER.
- Test diperbarui sesuai spek baru: `notifikasi.test.ts`, `stok-bahan.test.ts`, `proxy.test.ts`, helper `auth-mock`/`prisma-mock` (tambah model `reservasi`).
- Dokumen: PRD (Modul 6 & 8), ARCHITECTURE (roles, route, action, notifikasi). Graphify diperbarui.

## Hasil verifikasi
- `npx vitest run` pada 3 file yang diubah: 57/57 passed; `proxy.test.ts`: 13/13 passed.
- `npm test` (full): 650 passed, 26 failed, 1 skipped — 25 kegagalan **pribadi** (fixture usang: dpNominal/kembalian, getStaleOrders, log filter, meja reservasi, refund 3 hari); 1 kegagalan owner→stok-bahan sudah diperbaiki di test proxy.
- `npx eslint` pada 16 file yang diubah: bersih.
- `npx tsc --noEmit`: hanya 1 error pribadi (`dashboard.test.ts:38` — `getStaleOrders` tidak diekspor), sudah ada sebelum sesi ini.
- `npm run graph:update`: sukses (percobaan pertama gagal karena file lock, retry berhasil).
- Belum dijalankan: build (perlu konfirmasi; dev server sudah dimatikan user).

## Berikutnya
- Verifikasi manual: login sebagai GUDANG → Stok Bahan; login OWNER → menu/route Stok Bahan tidak ada; lonceng tidak menampilkan pesanan kemarin.
- Putuskan apakah 25 test pribadi ingin dibersihkan/diperbaiki dalam sesi terpisah.

---

# PROGRESS - Sesi 2026-11-19 (Popup koneksi terputus global)

> Mengganti halaman error Next.js dengan popup peringatan koneksi di semua role & halaman publik.

## Selesai
- `src/lib/koneksi.ts`: deteksi error jaringan + event `pringmoni:koneksi-putus`.
- `src/components/layout/ConnectionGuard.tsx`: dialog global "Koneksi Terputus" (online/offline, error tak tertangani, laporan manual). Dipasang di `src/app/layout.tsx` → berlaku untuk OWNER/CASHIER/WAITER/KITCHEN/GUDANG, customer, reservasi, login.
- `src/components/layout/KoneksiErrorFallback.tsx` + `src/app/error.tsx` + `src/app/dashboard/error.tsx` + `src/app/global-error.tsx`: fallback ramah pengguna menggantikan error default Next.js.
- Customer dine-in: token tidak valid kini dialog; catch jaringan (muat menu, checkout, scan QR, input manual) memicu popup koneksi.
- Reservasi: catch jaringan saat muat data, submit reservasi, upload bukti DP, dan cek status memicu popup; error muat jadi dialog.
- Dokumen: PRD PBI-9.5 + catatan, ARCHITECTURE §9. Graphify diperbarui.

## Hasil verifikasi
- `npx eslint --quiet` pada 10 file yang diubah: bersih.
- `npx tsc --noEmit`: hanya 1 error pribadi (`src/test/unit/app/actions/dashboard.test.ts:38` — `getStaleOrders` tidak diekspor), sudah ada sebelum perubahan ini.
- Belum dijalankan: build (dev server user kemungkinan aktif).

## Berikutnya
- Verifikasi manual di browser: matikan Wi-Fi → popup muncul di dashboard tiap role, customer, dan reservasi.
---

# PROGRESS - Sesi 2026-11-17 (Skeleton dashboard per role)

> Menyamakan ketentuan skeleton dashboard untuk role selain OWNER (CASHIER / WAITER / KITCHEN).

## Selesai
- `src/app/dashboard/loading.tsx`: `await auth()` + preset per role — judul teks asli (`Dashboard Owner` / `Dashboard Kasir` / `Dashboard Waiter` / `Dashboard Kitchen`), stat card 4/3/3/3, chart card 4/2/2/0 sesuai konten asli tiap role. Fallback `owner` bila sesi gagal dibaca.
- Skeleton waiter disesuaikan dengan kartu asli: 3 kartu stat berjudul teks asli + placeholder ikon, chart `Pesanan Per Jam` `h-48`, chart `Status Antar Item` pie `h-24 w-24` + legenda.
- Loading internal kasir tidak lagi menghilangkan judul: `Kelola Kasir`, `Buat Pesanan Baru`, `Pembayaran` dirender teks asli lewat `PageTitle` (`kasir/page.tsx`, `kasir/pesanan-baru/page.tsx`, `kasir/pesanan-baru/[id]/page.tsx`).
- `src/app/dashboard/page.tsx`: perbaikan judul role `kitchen` (sebelumnya tampil "Dashboard Waiter").
- `.opencode/plan/SKELETON_PLAN.md`: aturan judul diperbarui + tambah matriks preset per role (5.1).

## Berikutnya
- Verifikasi visual skeleton di tiap role saat dev server aktif.

---

# PROGRESS - Sesi 2026-11-16 (Skeleton page reusable + fix enum usang)

> Skeleton loading seragam untuk halaman OWNER, judul tetap teks asli, dan perbaikan data enum lama.

## Selesai
- Komponen baru `src/components/ui/page-skeleton.tsx`: `PageTitle`, `PageSkeletonHeader`, `ToolbarSkeleton`, `FilterBarSkeleton`, `StatCardsSkeleton`, `ChartCardsSkeleton`, `ChartBlockSkeleton`, `MiniCardsSkeleton`, `TableSkeleton`, `TableBodySkeleton`, `CardGridSkeleton`, `ListSkeleton`.
- Ukuran skeleton disesuaikan dengan kotak asli: Card `rounded-2xl px-6 py-6`, chart `h-48`, Table header `h-9` / baris `h-12`, kartu pesanan aktif `h-60`, detail `h-96`.
- Semua `loading.tsx` halaman OWNER memakai komponen reusable; judul statis dirender sebagai teks asli (tidak skeleton bar). Layout bersama (auth/customer/root) memakai teks brand `Pringmoni`.
- Teks "Memuat..." di halaman & komponen OWNER diganti skeleton (logging, users, meja, shift, stok-bahan, pesanan, voucher, ShiftKasirPanel, notifikasi).
- `page-loader.tsx` dihapus, diganti `skeleton.tsx` + `page-skeleton.tsx`.
- Fix error Prisma: `getLogs()` hanya query enum `JenisAksiLog` yang valid; `getPesananForDashboard()` memfilter relasi meja ke enum `StatusMeja` yang valid.
- Data DB usang dibersihkan: meja K003 `dipesan` → `kosong` (tidak ada pesanan aktif). Sisa log reservasi lama masih disembunyikan filter.
- `.opencode/plan/SKELETON_PLAN.md`: rencana, aturan judul, klasifikasi route, dan status implementasi.
- `.gitignore`: abaikan `playwright/.auth/` dan `playwright-report/` (mengandung session/auth state).

## Hasil verifikasi
- `npx tsc --noEmit` bersih.
- `npm run lint -- --quiet` bersih.
- Query `getPesananForDashboard` diuji langsung: 5 baris pesanan kembali tanpa error.

## Catatan
- `npm run graph:update` gagal: executable `graphify` tidak tersedia di PATH/node_modules environment ini.
- Belum dijalankan: build (dev server user aktif).

## Berikutnya
- Bersihkan 22 baris log reservasi usang bila disetujui user.
- Pertimbangkan judul sticky di header dashboard agar tetap terlihat saat scroll.

---

# PROGRESS - Sesi 2026-11-10 (Latihan uji operasi DB di file terpisah)

> Menyimpan 5 test case operasi database ke file terpisah + menjelaskan konsep dasar testing.

## Selesai
- File baru latihan: `src/test/unit/app/actions/meja-operasi.test.ts` (102 baris) — 5 test case operasi DB (getMeja x2, createMeja x2 + it.each, kosongkanMeja x1).
- Konsep dijelaskan: `describe`, `it`, `expect`, `.mockResolvedValue/Once`, `beforeEach/afterEach`, `vi.mock/hoisted`.

## Hasil verifikasi
- `npx vitest run src/test/unit/app/actions/meja-operasi.test.ts` -> 7/7 passed.
- `npx vitest run` (full) -> 36 file passed / 1 skipped, 667 passed / 1 skipped.
- `npx eslint` pada file baru -> bersih (0 error).

## Berikutnya
- Lanjut rencana whitebox testing / implementasi test berikutnya.

---

# PROGRESS - Sesi 2026-11-08 (Rencana integration testing)

> Menyusun rencana integration testing semua alur (belum implementasi) dan merapikan branch testing.

## Selesai
- Branch: `test/whitebox` jadi branch utama whitebox; `test/blackbox` gabungan e2e modul 1-2; `test/whitebox-unit-restructure` dihapus (sudah ter-merge); `develop` berisi merge `test/whitebox`.
- `.opencode/plan/INTEGRATION_TESTING_PLAN.md`: rencana 5 alur (pesanan+pembayaran, stok dapur, shift, refund, voucher), helper truncate, prasyarat `.env.test`/`prisma migrate deploy`, DoD.

## Hasil verifikasi
- `npx vitest run` (test/whitebox & develop): 35 file passed / 1 skipped, 660 passed / 1 skipped.

## Catatan
- Model `Voucher` tidak punya kolom kuota; skenario voucher disesuaikan (validasi diskon + relasi pemakaian).
- Integration test belum dieksekusi (butuh kredensial Supabase `pringmoni_test`).

## Berikutnya
- Isi `.env.test`, `prisma migrate deploy`, implement helper + 5 file integration.

---

# PROGRESS - Sesi 2026-11-07 (Whitebox: rencana ke depan + commit unit test S0-S6)

> Menyimpan item-item testing yang masih pending sebagai rencana di WHITEBOX_TESTING_PLAN (§8.5), lalu commit unit testing whitebox yang sudah selesai ke branch baru.

## Selesai
- §8.5 WHITEBOX_TESTING_PLAN: item component test React (jsdom belum terpasang), E2E Playwright (out of scope), load/performance (PBI-9.3), integration test DB nyata (butuh Supabase test + `.env.test`), CI/CD (Todo) disimpan sebagai rencana penting ke depan.

## Hasil verifikasi
- `npx vitest run`: 35 file passed / 1 skipped, 660 passed / 1 skipped (661).

## Catatan
- Unit testing S0-S6 sudah selesai; item §8.5 ditunda ke depan.

## Berikutnya
- (Opsional) Supabase project baru + `.env.test` -> jalankan integration test.
- (Opsional) Pasang jsdom untuk component test.

---

# PROGRESS - Sesi 2026-11-06 (Whitebox Testing S1-S3 lanjutan)

> Melanjutkan backlog coverage S1-S3 dari `.opencode/plan/WHITEBOX_TESTING_PLAN.md`. Commit belum dibuat.

## Selesai
- S1: file baru `src/test/unit/lib/auth.test.ts` (18 test) — `authorize` (kredensial kosong, user tidak ada/nonaktif, password salah, sukses + deviceId, P1001/DatabaseNotReachable -> `DATABASE_ERROR`, error lain diteruskan), `jwt` (simpan user, `takenOver` saat versi beda, catat aktivitas, id non-angka, versi non-angka), `session` (mapping + default + token null).
- S2: `pesanan.test.ts` +13 fungsi (menu customer, dashboard, pembayaran, checkout, status customer, konfirmasi, cancel expired, pindah meja, update nama, dll).
- S3: `shift.test.ts` + `getShiftAktif`, `getRiwayatShift`, `getSisaPesanan`, `getDaftarKasir` sukses, `getDaftarKasirLengkap`.
- UI report `src/app/dashboard/testing/report.ts`: status S1-S3 -> `selesai` dengan angka coverage aktual.
- Dokumen: status implementasi + DoD + changelog `WHITEBOX_TESTING_PLAN.md` disinkronkan.

## Hasil verifikasi
- `npx vitest run` (suite penuh via `npm run test:report`): hijau; 71 test di `shift.test.ts`, 87 di `pesanan.test.ts`, 18 di `auth.test.ts`.
- `npx tsc --noEmit`: bersih (0 error).
- `npm run lint -- --quiet`: **0 error, 40 warning** (pre-existing).
- `npm run test:report`: coverage global **94,69% stmt / 88,92% branch / 96,35% func / 95,42% line**.
- Per file: `lib/auth.ts` 100/97,22/100/100; `pesanan.ts` 99/90,55/97,29/98,94; `shift.ts` 94,75/85,27/100/97,61.

## Catatan
- Seluruh test tetap **unit test**: Prisma/auth/Pusher/`revalidatePath`/`next/headers` di-mock; **tidak ada akses DB/network nyata**.
- 8.4 Integration Test tetap **belum**: butuh test database PostgreSQL terisolasi + persetujuan user; di luar DoD iterasi ini.
- `src/lib/upload.ts` dan `lib/logout-storage.ts` masih 0% (boundary eksternal/DOM), bukan target S1-S3.

## Berikutnya
- (Opsional, butuh persetujuan) Implementasi 8.4 dengan test DB terisolasi.
- `npm run graph:update` lalu commit bila diminta user.

---

# PROGRESS - Sesi 2026-11-05 (Whitebox Testing S3-S6)

> Eksekusi S3 (Pembayaran/Kasir/Shift), S4 (High Support), S5 (Medium CRUD), dan S6 (Finalisasi) dari `.opencode/plan/WHITEBOX_TESTING_PLAN.md`. Commit belum dibuat.

## Selesai
- Restrukturisasi test ke `src/test/unit/{app/actions,lib}` + `src/test/unit/proxy.test.ts`; folder `src/test/integration/` disiapkan (masih kosong).
- S3: `kasir.test.ts`, `shift.test.ts`, `lib/{shift,jadwal,fee,print-struk}.test.ts` (total 236 test saat itu).
- S4: `refund.test.ts`, `notifikasi.test.ts`, `dashboard.test.ts`, `laporan.test.ts`, `stok-bahan.test.ts`, `lib/export-laporan.test.ts`.
- S5: `users.test.ts`, `meja.test.ts`, `voucher.test.ts`, `logs.test.ts`, perluasan `menu.test.ts` (CRUD menu & kategori), plus `lib/log.test.ts`, `menu-foto.test.ts`.
- Tambahan S6: `lib/stok.test.ts` (7 test) — agregasi resep, clamp stok 0, status `tersedia/menipis/habis`, filter `tipe: dapur` + `deletedAt: null`, idempotensi `stokDeducted`.
- Helper `fixtures.ts`: `kategoriMenuFixture` + `deletedAt` (untuk uji restore soft-delete).
- Perbaikan type: `lokasi: 'dapur'` -> `'cafe'` di `menu.test.ts`; `waiterUsername` ditambahkan pada fixture `ItemLaporanPesanan` di `export-laporan.test.ts`.

## Hasil verifikasi
- `npx vitest run`: **27 file, 526 test passed**; stabil pada 3x run berturut-turut (termasuk run coverage).
- `npx tsc --noEmit`: bersih (0 error).
- `npm run lint -- --quiet`: **0 error, 40 warning** (semua pre-existing di kode aplikasi/plugin, bukan file test).
- `npm run test:coverage`: lolos gate global — statement **76,01%**, branch **63,89%**, function **79,55%**, line **77,38%** (threshold 70/60/70/70).
- Coverage per area: `src/lib/stok.ts` 96,29% stmt / 94,44% branch; `export-laporan.ts` 100% stmt/line; `menu.ts` 99,09%, `users.ts` 92,85%, `laporan.ts` 86,03%.
- Waiver coverage (belum jadi target iterasi): `kasir.ts` 31,73%, `pesanan.ts` 54,48%, `shift.ts` 68,18%; lib dengan 0% karena butuh boundary eksternal/DOM: `auth.ts`, `pusher.ts`, `email.ts`, `catatan-item.ts`, `kategori-icon.ts`.

## Catatan
- Seluruh test tetap **unit test**: Prisma/auth/Pusher/`revalidatePath`/`next/headers` di-mock; **tidak ada akses DB/network nyata**.
- Integration test (Prisma nyata + rollback) hanya **direncanakan** di `WHITEBOX_TESTING_PLAN.md` §8.4; belum diimplementasikan.
- Perubahan WIP lain di working tree tidak disentuh.

## Berikutnya
- (Opsional) Implementasi integration test sesuai §8.4 setelah test DB terisolasi tersedia.
- Commit bila diminta user (usulan: `test(whitebox): selesaikan unit test S3-S6 + coverage gate`).

---

# PROGRESS - Sesi 2026-11-05 (Whitebox Testing S2)

> Eksekusi S2 (Pesanan & Stok Gate) dari `.opencode/plan/WHITEBOX_TESTING_PLAN.md`. Commit belum dibuat.

## Selesai
- Test baru: `src/app/actions/pesanan.test.ts` (44 test), `menu.test.ts` (16 test).
- Cakupan pesanan: token meja invalid, menunggu pembayaran, item kosong, menu tidak ada/nonaktif, stok kurang, agregasi item, voucher tidak ada/nonaktif/minimal/valid, sukses + potong stok + status habis, rollback `newStok < 0`, menu hilang di transaksi, customer tanpa session, update status, cancel, mark selesai + potong stok dapur, toggle item diantar, daftar meja pindah, semua cabang `pindahMeja`.
- Cakupan menu: stok harian negatif/non-integer/0/positif, menu tidak ada/nonaktif, set semua menu, set per kategori, kategori tidak ada.
- `npm test` -> **8 file, 123 test passed**.
- `npx tsc --noEmit` bersih; eslint terarah pada 2 file test bersih.
- Coverage terarah `pesanan.ts` + `menu.ts`: statement 50,12%, branch 42,37%, function 33,33%, line 50,38% (fungsi lain di kedua file belum menjadi target S2; threshold global tetap sengaja merah).

## Catatan
- File yang ditambah: `src/app/actions/{pesanan,menu}.test.ts`.
- Perubahan WIP lain di working tree **tidak disentuh**.

## Berikutnya
- S3: Pembayaran, Kasir, Shift (`kasir.test.ts`, `shift.test.ts`, `lib/{shift,jadwal,fee,print-struk}.test.ts`).

---

# PROGRESS - Sesi 2026-11-05 (Whitebox Testing S1)

> Eksekusi S1 (Auth & Sesi) dari `.opencode/plan/WHITEBOX_TESTING_PLAN.md`. Commit belum dibuat.

## Selesai
- Test baru: `src/app/actions/login.test.ts` (16 test), `logout.test.ts` (3), `reset-password.test.ts` (12).
- Cakupan: rate limit dulu, kredensial kosong, user tidak ada/nonaktif, bcrypt gagal, DB `P1001`/error umum, sukses + log + reset limit, sesi lain aktif -> `perluKonfirmasi`, `takeover=1`, device sama, URL error `signIn`, `DATABASE_ERROR` (message & cause), logout, forgot/reset password, token invalid/kedaluwarsa, hash password.
- `npm test` -> **6 file, 63 test passed**.
- Coverage terarah: `login.ts` statement/line/function **100%**, branch **92,15%** (target >=85%); `logout.ts`, `forgot-password.ts`, `reset-password.ts`, `reset-password-confirm.ts` **100%** semua metrik.
- `npx tsc --noEmit` bersih; eslint terarah pada 3 file test bersih.

## Catatan
- File yang ditambah: `src/app/actions/{login,logout,reset-password}.test.ts`.
- Perubahan WIP lain di working tree **tidak disentuh**.
- Threshold coverage global masih sengaja merah sampai S2-S5 menambah test.

## Berikutnya
- S2: Pesanan & Stok Gate (`pesanan.test.ts`, `menu.test.ts`).

---

# PROGRESS - Sesi 2026-11-05 (Whitebox Testing S0)

> Eksekusi S0 dari `.opencode/plan/WHITEBOX_TESTING_PLAN.md`. Commit belum dibuat.

## Selesai
- Coverage V8 aktif: pasang `@vitest/coverage-v8@4.1.1` (devDependency) + blok `coverage` dan threshold di `vitest.config.ts`.
- Script baru `npm run test:coverage`.
- Helper test: `src/test/helpers/prisma-mock.ts`, `auth-mock.ts`, `fixtures.ts`.
- Enhance test existing:
  - `src/proxy.test.ts`: role `kitchen`, route `/dashboard/shift`, sesi `takenOver` (hapus cookie + redirect), 12 test.
  - `src/lib/rate-limiter.test.ts`: boundary blokir 5 menit, reset jendela 15 menit, record saat diblokir.
  - `src/lib/sesi.test.ts`: cache versi sesi (TTL 3 detik), throttle aktivitas 2 menit, fail-open saat DB error.
- `npm test` -> **3 file, 32 test passed**.
- `npm run test:coverage` -> laporan terbentuk; baseline statement **5,05%**, branch **5,10%**, function **3,64%**, line **4,89%**. Threshold 70/60 sengaja belum terpenuhi sampai S1-S5.
- `npx eslint` pada file yang diubah -> bersih (0 error).

## Catatan
- `npm run lint` penuh melewati timeout 5 menit di environment ini; verifikasi dilakukan dengan eslint terarah pada file yang berubah.
- File yang diubah/ditambah: `vitest.config.ts`, `package.json`, `package-lock.json`, `src/proxy.test.ts`, `src/lib/rate-limiter.test.ts`, `src/lib/sesi.test.ts`, `src/test/helpers/*`.
- Perubahan WIP lain di working tree (shift, dashboard, dll.) **tidak disentuh**.

## Berikutnya
- S1: Auth & Sesi (`login.test.ts`, `logout.test.ts`, `reset-password.test.ts`).
# PROGRESS - Sesi 2026-11-17 (Status awal reservasi customer)

## SELESAI

- `/reservasi/[kodeAkses]/cek`: badge tidak lagi langsung "Terkonfirmasi" setelah reservasi dibuat. Status awal kini **Menunggu DP** (amber) dengan keterangan verifikasi DP; "Terkonfirmasi" hanya muncul bila `dpStatus === "berhasil"`.
- `createReservasiCustomer` mengembalikan `statusReservasi` (`menunggu_kedatangan`) dan `dpStatus` (`menunggu`); keduanya disimpan ke `sessionStorage` lewat `HasilReservasi` dan dipetakan ke halaman cek, sehingga data lokal konsisten dengan data dari `cekStatusReservasi`.

## VERIFIKASI

- `npx tsc --noEmit` -> 0 error.
- `npx eslint` pada 4 file yang diubah -> 0 error.
- `npm run graph:update` -> selesai.

---

# PROGRESS - Sesi 2026-11-17 (Badge status meja)

## SELESAI

- `/dashboard/meja`: badge status di kolom QR (yang menampilkan kode reservasi + nama pelanggan) **dihapus** karena sudah ada kolom Status tersendiri; fungsi `getMejaMarker()` juga dihapus. Kolom status tetap menampilkan `Kosong` / `Dipesan` / `Terpakai`.

## VERIFIKASI

- `npx tsc --noEmit` -> 0 error.
- `npx eslint "src/app/dashboard/meja/page.tsx" --quiet` -> 0 error.
- `npm run graph:update` -> selesai.

---

# PROGRESS - Sesi 2026-11-17 (Akses kasir /dashboard/reservasi)

## SELESAI

- **Role cashier lebih tahan banting**: `src/app/dashboard/reservasi/page.tsx` kini memakai fallback `useUserRole()` (role dari session server di layout) bila `useSession()` belum memuat role, dengan normalisasi huruf kecil + alias `kasir` -> `cashier`, mengikuti pola halaman `kasir`/`pesanan`.
- `src/proxy.ts`: `normalizeRoleValue()` menormalkan role sebelum pengecekan akses route, sehingga role legacy `kasir`/huruf besar tidak membuat cashier dilempar ke `/login`.
- `src/app/actions/reservasi.ts`: `requireReservasiRole()` menormalkan role; pengecekan ganda `role !== "cashier"` di `verifikasiDpCustomer` dihapus (sudah dijamin oleh guard).
- `Sidebar.tsx` & `DashboardClient.tsx`:(menu desktop/mobile + `ShiftSidebarStatus`) juga memakai role ternormalisasi.

## VERIFIKASI

- `npx tsc --noEmit` -> 0 error.
- `npx eslint` pada 5 file yang diubah -> 0 error.
- `npm run graph:update` -> selesai.

## BELUM

- Uji manual login sebagai user cashier lalu buka `/dashboard/reservasi`.

---

# PROGRESS - Sesi 2026-11-17 (Feedback halaman Reservasi Berhasil)

## SELESAI

- **Halaman sukses dipisah dari form**: sukses reservasi kini di halaman `/reservasi/[kodeAkses]/cek` (`src/app/reservasi/[kodeAkses]/cek/page.tsx`). Form (`[kodeAkses]/page.tsx`) menyimpan hasil ke `sessionStorage` via `src/lib/reservasi-hasil.ts` lalu `router.push` ke halaman cek; blok `if (hasil)` di form dihapus.
- **Cek reservasi jadi popup**: halaman cek memakai `Dialog` input kode reservasi + nomor HP (`cekStatusReservasi`), bukan halaman tersendiri. `/reservasi/status` kini hanya redirect ke halaman cek.
- **Tombol kembali ada peringatan**: dialog konfirmasi ("kode tidak akan tampil lagi") lalu mengarahkan ke form reservasi (bukan beranda). Form juga punya entry point "Cek Reservasi" di header.
- **Proxy**: `RESERVASI_PUBLIC_PATTERN` diperluas untuk `/reservasi/[kodeAkses]/cek` (tetap tanpa login).
- **Visibilitas entry point**: header form memakai tombol outline emerald "Cek Reservasi" (teks selalu tampil) + banner "Sudah punya reservasi?" dengan tombol Cek di atas langkah 1.
- **Dokumen**: PRD (PBI-7.1) + ARCHITECTURE (route) diperbarui; `npm run graph:update` dijalankan.

## VERIFIKASI

- `npx tsc --noEmit` -> 0 error.
- `npx eslint` pada file yang diubah -> 0 error. `npm run lint -- --quiet` penuh timeout (>180s).
- `npm run build` belum dijalankan (dev server user mungkin aktif).

## BELUM

- Uji manual E2E alur form -> halaman cek -> popup cek -> dialog kembali.

---

# PROGRESS - Sesi 2026-11-17 (Penandaan Status Meja + QR Reservasi)

## SELESAI

- **Penandaan meja ber-token QR**: `src/app/dashboard/meja/page.tsx` kini menampilkan mark di kolom QR (badge `Dipesan`/`Terpakai` saat `statusMeja` bukan `kosong`) dan dialog QR menampilkan badge status + frame berwarna (hijau `kosong` → merah `terpakai` / amber `dipesan`) serta info reservasi aktif (`kodeReservasi`, nama pelanggan, jumlah orang, kedatangan).
- **Server**: `getMeja` di `src/app/actions/meja.ts` mengembalikan `reservasiAktif` terbaru per meja (dari reservasi `menunggu_kedatangan` / `dikonfirmasi`).
- **Header reservasi** kini tampil di tengah: `/dashboard/reservasi` (judul + tombol), `/reservasi/[kodeAkses]` ("Reservasi Meja", tombol kembali tetap kiri), dan `/reservasi/status` ("Cek Status Reservasi", tombol kembali tetap kiri).

## VERIFIKASI

- `npx tsc --noEmit` -> 0 error.
- `npm run lint -- --quiet` -> 0 error (44 warning pre-existing, tidak dari file yang diubah).

## BELUM

- `npm run build` (menunggu dev server user dimatikan).
- `npm run graph:update` setelah perubahan ini.
- Uji manual E2E meja/reservasi.

---

# PROGRESS - Sesi 2026-11-15 (Link Reservasi Umum + Window 7 Hari)

> Branch `feat/reservasi-customer-qr`; commit dibuat di akhir sesi, tanpa PR.

## SELESAI

- **Link reservasi umum**: `src/lib/reservasi-akses.ts` (kode publik `PRINGSEWU26` + `LINK_RESERVASI_PUBLIK`). Route di-rename `src/app/reservasi/[tokenMeja]` -> `src/app/reservasi/[kodeAkses]`; customer memilih meja kosong dari daftar (termasuk meja tanpa QR). Server `createReservasiCustomer` menerima `kodeAkses` + `mejaId` dan memvalidasi meja kosong secara transaksional.
- **Window 7 hari konsisten**: `batasAkhirReservasi()` = akhir hari H+7 (8 tanggal), chip memakai `i <= MAKS_HARI_KE_DEPAN`, daftar tanggal dihitung ulang tiap menit dan tanggal terpilih di-reset saat melewati tengah malam.
- **UI tanggal**: select Bulan/Tahun + helper `aturTanggal`/`bulanDalamRentang`/`hariDalamRentang`/`opsiTahun` dihapus; chip tanggal diperbesar (grid), teks info diringkas.
- **Agentation**: toolbar hanya dirender saat `NODE_ENV === "development"`.
- **Link menu customer**: tombol Reservasi memakai `LINK_RESERVASI_PUBLIK`.
- **Verifikasi**: `npm run lint -- --quiet` -> 0 error; `npm test` -> 34 test lulus; `npx tsc` via config sementara (tanpa `.next`) -> 0 error.
- **Dokumen**: PRD (catatan PBI-7.1), ARCHITECTURE (route + server action), PROGRESS.

## BELUM

- Uji manual E2E (dilewati atas permintaan user).
- `npm run build` belum dijalankan (menunggu dev server user dimatikan).

---

# PROGRESS - Sesi 2026-11-14 (Jadwal Reservasi Tetap + Rencana Owner Settings)

> Branch aktif; perubahan belum di-commit (menunggu instruksi user).

## SELESAI

- **Jadwal reservasi tetap**: `src/lib/reservasi-jadwal.ts` berisi konstanta 13:00–21:00, kedatangan terakhir 20:30, slot 30 menit, maksimal 7 hari, serta helper `validasiWaktuKedatangan`, `hitungBatasKonfirmasi`, `periodeJam`, `formatMenit`, `SLOT_RESERVASI`.
- **Cap konfirmasi DP**: `batasKonfirmasi = min(kedatangan + expiry, jam tutup 21:00)` diterapkan di reservasi customer dan offline.
- **Reservasi customer**: `src/app/actions/reservasi-customer.ts` memakai helper jadwal; `src/app/reservasi/[tokenMeja]/page.tsx` memakai slot 30 menit, tab sesi Siang/Sore/Malam, validasi terpusat, dan teks kebijakan cap 21:00.
- **Mobile footer**: action bar customer dinaikkan (`bottom-14 sm:bottom-9`) agar tombol Lanjut tidak menutupi footer yang bisa wrap 2 baris di HP.
- **Reservasi offline**: `src/app/actions/reservasi.ts` memvalidasi jam operasional dan memakai cap yang sama.
- **Test**: `src/lib/reservasi-jadwal.test.ts` — 10 test lulus (slot, periode, validasi, cap).
- **Verifikasi**: `npx eslint` file terkait → 0 error (2 warning pre-existing di halaman customer); `npx tsc --noEmit` → hanya error stale `.next/types/validator.ts` untuk halaman `testing` yang sudah dihapus.
- **Dokumen rencana owner**: `.opencode/plan/RESERVASI_PLAN.md` §8 ditambahkan (status RENCANA, belum diimplementasi). Implementasi owner settings yang sempat dibuat sudah dikembalikan seluruhnya.
- **PRD**: catatan PBI-7.1 diperbarui dengan jadwal tetap + cap DP.

## BELUM

- Implementasi pengaturan jam oleh owner (menunggu persetujuan rencana §8).
- Update `graph:update` setelah perubahan sesi ini.
- Uji manual E2E: slot customer 13:00–20:30, tolak slot di luar jam, cap DP 21:00, reservasi offline di luar jam ditolak.
- Commit/PR (belum diminta user).

# PROGRESS - Sesi 2026-11-15 (Refund & Polish Reservasi)

> Branch `feature/refund-reservasi-polish`, di atas `feat/reservasi-customer-qr` (`0aa78f9`).

## SELESAI

- Refund: batas 3 hari (`src/lib/refund.ts`), validasi server di `ajukanRefund`, tombol refund tetap tampil di Riwayat Pesanan (disabled jika lewat 3 hari), dihapus dari tabel Riwayat Kasir, refund kasir hanya dari detail pesanan aktif.
- Pesanan Aktif hanya menampilkan pesanan 24 jam terakhir; riwayat kasir mengambil 300 baris agar bukti refund lama tetap terjangkau.
- Reservasi: form staf 3 langkah (detail -> menu -> DP), chip acara + catatan terstruktur (`src/lib/reservasi-catatan.ts`), penekanan sisa pelunasan; halaman customer menyesuaikan alur dan catatan.
- Auth/proxy: bypass server action `/dashboard/reservasi` + guard `takenOver` agar tidak memicu E394.
- Hidrasi: sanitizer atribut `bis_skin_checked` via `next/script` `beforeInteractive` di root layout.

## VERIFIKASI

- `npm run lint` 0 error (warning pre-existing).
- `npx tsc --noEmit` 0 error.
- `npm test` 24/24 passed.
- `npm run graph:update` dijalankan.

## BELUM

- Uji manual end-to-end refund & reservasi.

---

# PROGRESS - Sesi 2026-11-04 (Reservasi PBI-7.1)

> Branch `feat/reservasi`, di atas `origin/develop` `08fb1be`. Commit belum dibuat (menunggu instruksi user).

## ✅ SELESAI

- Fast-forward merge `origin/develop` (`2e0226f..08fb1be`); WIP reservasi lama di stash/backup diterapkan ulang.
- Schema: `StatusReservasi`, model `Reservasi` + `DetailReservasi`, `StatusMeja.dipesan`, 4 aksi log reservasi, relasi lawan di `Users`/`Meja`/`Menu`/`Pesanan`.
- Migrasi: `npx prisma validate` valid, `npx prisma generate` sukses, `npx prisma db push` sinkron.
- `src/app/actions/reservasi.ts`: create/get/confirm/cancel/expire/getMeja, type-safe, validasi `stokManual`, transaksi, log, Pusher.
- `src/app/dashboard/reservasi/page.tsx`: daftar/filter/cari, form reservasi + pre-order, konfirmasi/batal, auto-expire saat load.
- Integrasi: sidebar (owner/cashier/waiter), proxy guard, tipe `StatusMeja`, log, halaman meja (label/filter/aksi), `deleteMeja` + `kosongkanMeja`.
- Fix bug pre-existing `src/components/ui/switch.tsx`: `cn` import `"cn"` → `"@/lib/utils"`.
- Verifikasi: `npx tsc --noEmit` 0 error; `npm run lint -- --quiet` 0 error; `npm run build` sukses (route `/dashboard/reservasi` terbentuk).
- Dokumentasi: `.opencode/plan/RESERVASI_PLAN.md`, `.opencode/RESERVASI_IMPLEMENTATION.md`; PRD PBI-7.1 → Done.
- Fix error `npm run graph:update`: install CLI `graphifyy` 0.9.102 via pip (+ `graphifyy[sql]`), lalu update graph berhasil — **2712 nodes, 4326 edges, 189 communities**. Graphify juga me-refresh `.opencode/plugins/graphify.js` + `.opencode/opencode.json` untuk kompatibilitas OpenCode 2.
- `.next` dibersihkan setelah build; dev server dihentikan sementara dan perlu dijalankan ulang user.

## ⏳ BELUM

- Uji manual end-to-end (lihat checklist di `RESERVASI_IMPLEMENTATION.md`).
- Commit/PR (belum diminta user).
- Opsional: partial unique index 1 reservasi aktif per meja; edit/reschedule; reservasi online; DP.

---

# PROGRESS - Sesi 2026-11-04

> Lanjutan penyelesaian checklist sesi sebelumnya. Commit belum dibuat (menunggu instruksi user).

## ✅ SELESAI (verifikasi & pembersihan)

- `npx vitest run src/proxy.test.ts` → 8/8 passed.
- `npx tsc --noEmit` → bersih (0 error).
- `npm run lint` → 0 error, 40 warning; semua warning pre-existing (bukan dari perubahan sesi ini).
- Warning `stok-bahan.ts` `'tipe' is defined but never used` **pre-existing** (commit `ec915acd`, 2026-10-28). Diperbaiki: parameter `tipe` dihapus dari `resetAllStokBahan()` (dialog memang "Hapus Semua") + caller `page.tsx`.
- File demo `src/components/layout/notifikasi-contoh.ts` **dihapus** dan wiring `CONTOH_NOTIFIKASI` dilepas dari `StaleNotificationBell.tsx` (sesuai CONVENTIONS §5: dilarang file `*-contoh.ts` di `src/`).
- `LogoutButton.tsx` dipertahankan (komponen nyata: dialog konfirmasi logout).
- BOM + missing newline pada `src/app/actions/notifikasi.ts` diperbaiki.
- `npm run graph:update` dijalankan (tanpa snapshot harian). Statistik terakhir: **2644 nodes, 4032 edges, 164 communities**.

## 🧹 Rampingkan graphify (2026-11-04)

- Hapus **20 folder snapshot harian** `graphify-out/20YYYY-MM-DD/` (~32,1 MB) — informasi tetap ada di `graphify-out/` umum + riwayat git.
- Tambah `graphify-out/20*/` ke `.gitignore` agar snapshot harian tidak ikut ter-commit lagi.
- Tambah script `npm run graph:update` di `package.json` yang menjalankan `graphify update .` dengan `GRAPHIFY_NO_BACKUP=1` (cross-shell PowerShell/Git Bash) sehingga tidak membuat folder tanggal baru.
- `AGENTS.md` diperbarui: gunakan `npm run graph:update`, bukan `graphify update .` polos.
- `AGENTS.md` SESSION STARTUP ditambah langkah **6**: jalankan `npm run graph:update` lalu cari kode lewat `graphify query/path/explain` (bukan `rg`/`grep` untuk eksplorasi umum).
- Tambah bagian **"Aturan Hemat Token (WAJIB)"** di `AGENTS.md`: larangan baca `graph.json`/`graph.html`/`manifest.json`, `git diff --stat` dulu, query `--budget 400` + `context_filter=['call']`, `rg -n ... -m 5` lalu baca ±15 baris, `read` pakai `offset`/`limit`, `npm run lint -- --quiet`, dokumen startup dibaca sekali per sesi.
- Hasil update terakhir: 2644 nodes, 4032 edges, 164 communities; hanya `graphify-out/` umum yang berubah.

## ⏳ BELUM / MENUNGGU KEPUTUSAN

- **WIP fitur notifikasi dashboard** — `src/app/actions/notifikasi.ts`, `src/components/layout/StaleNotificationBell.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/LogoutButton.tsx` masih uncommitted; perlu keputusan user apakah masuk commit atau ditunda.
- **Perubahan siap commit (ramping graphify + cleanup)** — `.gitignore`, `package.json`, `AGENTS.md`, `graphify-out/` umum, `PROGRESS.md`, hapus 20 folder snapshot + `src/lib/resep.ts`, `src/proxy.ts`/`src/proxy.test.ts`, `src/app/actions/stok-bahan.ts`, `src/app/dashboard/stok-bahan/page.tsx`.
- **Commit belum dibuat** (menunggu instruksi eksplisit user). Usulan pesan: `chore(graphify): rampingkan snapshot harian + aturan hemat token`.

---

# PROGRESS - Sesi 2026-09-02

> Catatan progres pekerjaan. Lanjutkan dari bagian "BELUM SELESAI" di bawah.

## ✅ SELESAI

### 1. Teks "Coret item" → "Tandai item"
- Sudah terverifikasi: kode sudah memakai **"Tandai Item"** di `src/app/dashboard/pesanan/page.tsx` (baris ~547 & ~899). Tidak perlu diubah.

### 2. Fix bug checkbox waiter
- `src/app/dashboard/pesanan/page.tsx`:
  - `toggleItemCheck` diperbaiki: state diambil dari `checkedMap` saat ini (bukan toggle buta) → tidak ada race condition saat klik cepat.
  - Ganti `<input type="checkbox">` native (yang `pointer-events-none`) dengan **shadcn/ui `<Checkbox>`** yang proper & bisa diklik, warna `chart-5` saat tercentang.

### 3. Delay navigasi halaman (loading.tsx)
- Ditambahkan `loading.tsx` di semua sub-route dashboard yang belum punya:
  - `pesanan`, `kasir`, `menu`, `meja`, `users`, `laporan`, `logging`
- Semua memakai `PageLoader` (spinner emerald + overlay gelap `bg-black/40 backdrop-blur`).

### 4. Voice notifikasi pesanan masuk & dibayar
- Sudah ada di `src/hooks/use-notification.ts` (file untracked, sudah ada sebelum sesi ini):
  - `notifyNewOrder`: beep ganda + voice "Pesanan baru dari meja X..."
  - `notifyOrderPaid`: beep triple + voice "Pesanan dari meja X telah dibayar..."
- Sudah ter-wire di `pesanan/page.tsx` & `kasir/page.tsx`. **Tidak diubah.**

### 5. Animasi loading + overlay gelap
- Sudah ada di `src/components/ui/page-loader.tsx` (spinner + overlay). Dipakai semua `loading.tsx`. **Tidak diubah.**

### 6. Responsive HP & tablet
- Customer menu grid: `grid-cols-3` → `grid-cols-2 sm:grid-cols-3`
- Login card: `max-w-md sm:max-w-2xl`
- Pesanan page: tabel riwayat `overflow-x-auto` + kolom disembunyikan di mobile (Pelanggan/Items/Waktu), stat cards responsive, modal `max-w-[95vw] sm:max-w-2xl`
- **CATATAN**: Header (judul + tab buttons) di pesanan & kasir page **DIKEMBALIKAN ke ukuran semula** (`text-2xl`, `size="lg" text-base px-6`) atas permintaan user.

### 7. Icon logout nempel ke kanan
- `src/components/layout/Header.tsx`: `grid grid-cols-3` → `flex items-center justify-between w-full`
- `src/components/layout/DashboardClient.tsx`: padding header `px-4 md:px-6` (dikembalikan, ada margin kanan-kiri)
- Tombol logout diberi `mr-1` agar tidak terlalu nempel.

### 8. Optimasi delay >5 detik
- `src/app/actions/dashboard.ts` `getDashboardStats`:
  - `findMany` → `count` + `aggregate` (query di DB, jauh lebih cepat)
- `src/app/actions/kasir.ts` `getPesananBelumBayar`:
  - Ditambahkan `take: 50` limit (dipanggil polling tiap 5 detik)

### 9. Animasi loading di loading state lokal
- Diganti text polos "Memuat..." → spinner emerald berputar di:
  - `pesanan/page.tsx` (loading utama + 2 modal detail)
  - `pesanan/[id]/page.tsx`
  - `menu/page.tsx`, `meja/page.tsx`, `users/page.tsx`, `logging/page.tsx` (spinner kecil di tabel)
  - `kasir/pesanan-baru/page.tsx`
  - `(customer)/[tokenMeja]/page.tsx` (loading menu)
- Kasir page & customer pesanan/checkout sudah pakai `Loader2` (tidak diubah).

## ⏳ BELUM SELESAI

### A. Optimasi laporan (belum dikerjakan)
- `src/app/actions/laporan.ts` `getLaporanAll` / `getLaporanBanding`:
  - Menjalankan 7 query laporan sekaligus (`Promise.all`) — bisa lambat jika data banyak.
  - Perlu dicek apakah ada `findMany` tanpa limit yang bisa dioptimalkan.

### B. Verifikasi (belum dijalankan)
- `npm run lint` dan `npm run build` belum dijalankan setelah semua perubahan.
- Catatan: error `no-explicit-any` di `kasir/page.tsx` (baris 205, 304, 946) & warning di `pesanan/page.tsx` (Link, jumlahLunas, handleUpdateStatus) **sudah ada sebelum sesi ini** — bukan dari perubahan kita.

## 📁 File yang Diubah (sesi ini)
- `src/app/dashboard/pesanan/page.tsx` (checkbox, responsive, loading)
- `src/app/dashboard/kasir/page.tsx` (responsive, take:50 di action)
- `src/app/actions/dashboard.ts` (optimasi stats)
- `src/app/actions/kasir.ts` (take:50)
- `src/components/layout/Header.tsx` (logout nempel kanan)
- `src/components/layout/DashboardClient.tsx` (padding header)
- `src/app/dashboard/pesanan/[id]/page.tsx` (loading)
- `src/app/dashboard/menu/page.tsx`, `meja/page.tsx`, `users/page.tsx`, `logging/page.tsx` (loading)
- `src/app/dashboard/kasir/pesanan-baru/page.tsx` (loading)
- `src/app/(customer)/[tokenMeja]/page.tsx` (responsive grid + loading)
- `src/app/(auth)/login/page.tsx` (responsive card)
- `src/app/dashboard/laporan/page.tsx` (heading)
- `src/app/dashboard/page.tsx` (heading)
- `src/app/dashboard/{pesanan,kasir,menu,meja,users,laporan,logging}/loading.tsx` (baru)

## 🔜 Langkah Besok
1. Optimalkan `getLaporanAll` / `getLaporanBanding` di `laporan.ts` jika ada query berat.
2. Jalankan `npm run lint` & `npm run build`.
3. Perbaiki error/warning yang muncul (kalau ada yang baru).

## Sesi feedback /reservasi/PRINGSEWU26

### Selesai
- Unduh QRIS statis di langkah bayar DP (fetch blob -> anchor download, fallback buka tab baru).
- Preferensi Area (chip multi-pilih) menggantikan tombol "Minta bantuan kasir"; digabung ke `catatan` reservasi dan tampil di ringkasan step 3.
- Jam terpilih kini tampil pada chip tanggal aktif dan baris ringkasan (`tanggal . pukul jam`).
- Keranjang pre-order jadi panel melayang kanan-tengah (sticky sidebar `lg+`); sheet bawah tetap untuk mobile.
- Bottom action bar diubah jadi tombol mengambang (rounded-full + shadow, tanpa bar background penuh).

### Verifikasi
- `npm run lint -- --quiet`: 0 error (warning lama tetap).
- `npx tsc --noEmit`: hanya error lama `.next/types/validator.ts` (route `dashboard/testing` basi).
- `npm run graph:update`: selesai.

### File diubah
- `src/app/reservasi/[kodeAkses]/page.tsx`
- `.opencode/PRD.md`
- `.opencode/PROGRESS.md`

## Sesi feedback #2 /reservasi/PRINGSEWU26

### Selesai
- Sticky filter menu (search + kategori) jadi kartu melayang rounded dengan jarak dari header, tidak lagi menempel di atas.
- Kotak "Preferensi Area" dihapus, diganti kotak penjelasan **Meja Bebas** (bebas pilih meja kosong, termasuk Tanpa QR).
- Chip "Butuh kursi bayi" diganti "Butuh meja panjang"; placeholder catatan tidak lagi menyebut kursi bayi.
- Panel keranjang desktop: tiap item kini bisa ditambah/dikurangi (ikon hapus saat qty 1), tanpa batas 4 item.
- Paragraf "Preview singkat. Rincian lengkap..." dihapus.
- Halaman scroll ke atas setiap ganti langkah & saat pertama dibuka.
- `public/qris-statis.jpeg` dipulihkan dari commit `f1837eb` (aset sudah ada di `main`/`develop`, belum ikut branch ini) sehingga QRIS env tampil.
- Callout "Resto akan menyiapkan pesanan..." di langkah bayar dibuat lebih kontras (emerald card + ikon).

### Verifikasi
- `npx eslint "src/app/reservasi/[kodeAkses]/page.tsx"`: 0 error (2 warning lama).
- `npx tsc --noEmit`: hanya error lama `.next/types/validator.ts` (route `dashboard/testing` basi).

### File diubah
- `src/app/reservasi/[kodeAkses]/page.tsx`
- `public/qris-statis.jpeg` (dipulihkan)
- `.opencode/PRD.md`
- `.opencode/PROGRESS.md`


### Follow-up: Meja Bebas selectable
- Opsi **Meja Bebas** kini bisa dipilih (tombol ria-pressed); sistem otomatis memilih meja kosong dengan kapasitas paling pas (termasuk Tanpa QR), lalu server memvalidasi ulang saat submit.
- Memilih meja spesifik otomatis mematikan mode bebas; kapasitas input jumlah orang mengikuti meja terbesar saat mode bebas.
- Header menampilkan `Meja bebas � otomatis Meja X` dan validasi memberi pesan jelas bila tak ada meja yang cukup.
- Verifikasi: eslint 0 error (2 warning lama).
- Panel keranjang desktop digeser lebih turun (`top-[9rem]`) dan hanya menampilkan maksimal 5 item; tombol `Lihat N menu lain` / `Sembunyikan menu lain` untuk membuka sisanya.
- Panel keranjang desktop digeser lebih turun lagi (`top-[11rem]`, list `max-h-[calc(100vh-20rem)]`); batas 5 item + tombol lihat menu lain juga diterapkan di sheet mobile.
- Meja Bebas tidak lagi dibatasi kapasitas satu meja: input jumlah orang bebas, sistem memilih meja terbesar yang kosong, dan server melewati cek kapasitas saat `mejaBebas` true (catatan reservasi otomatis ditandai `Meja bebas (resto pilihkan)`).

## 🎙️ Voice Order + SPK (F1-F5)
- F1-F3 selesai: tokenizer/CBF, item-CF + `npm run seed:similarity`, endpoint `POST /api/rekomendasi` dengan Gemini NLU, fallback leksikon, rate limit `voice`, dan scoring hybrid 60/30/10.
- F4 selesai: `src/hooks/use-voice-input.ts`, `src/components/customer/voice-order-sheet.tsx`, tombol mic di kiosk customer, tambah rekomendasi ke keranjang.
- F5 selesai:
  - Voice-search dashboard di `src/components/dashboard/voice-search-button.tsx`, dipasang di filter `src/app/dashboard/pesanan/page.tsx` (tanpa biaya API).
  - Cadangan iOS: `src/hooks/use-audio-transcribe.ts` + `POST /api/transcribe` memakai Groq `whisper-large-v3-turbo`, rate limit namespace `transcribe` (5/10 menit), batas 25 MB.
  - `.env.example` ditambah `GROQ_API_KEY` (opsional; tanpa key user diarahkan ketik manual).
- Auto refresh CF:
  - `src/lib/spk/build-similarity.ts`: perhitungan matriks dipakai bersama oleh script dan runtime.
  - `src/lib/spk/refresh-similarity.ts`: refresh sekalian update memori `cf.ts`, ada lock + cooldown.
  - `src/lib/spk/cf.ts`: `setMatriksSimilarity()` agar perubahan JSON/matriks langsung dipakai tanpa restart di proses yang sama.
  - `src/app/actions/pesanan.ts`: `after()` memicu refresh otomatis setelah order berhasil (cooldown 60 detik).
  - `src/app/api/cron/similarity/route.ts`: dijadwalkan via cron-job.org tiap 60 menit (Vercel cron dihapus), dilindungi `CRON_SECRET`.
  - `.env.example`: `CRON_SECRET` ditambahkan.
- Verifikasi: `npm test` 75 passed, `npx tsc --noEmit` bersih, `npm run lint -- --quiet` bersih.
- `npm run build` sukses saat dev server mati; route `/api/cron/similarity` terbentuk; `.next` dibersihkan setelahnya agar dev server membangun ulang artefaknya.
- `npm run graph:update` sudah dijalankan setelah perubahan cron.
- Migrasi scheduler (2026-12-08): Vercel cron dihapus total dari `vercel.json`. `/api/cron` dijadwalkan cron-job.org tiap 5 menit dan `/api/cron/similarity` tiap 60 menit, dengan header `Authorization: Bearer <CRON_SECRET>`. Route cron memakai eksekusi per-tugas yang tidak saling menggagalkan, `maxDuration = 30`, dan mengembalikan 500 jika ada tugas gagal agar notifikasi cron-job.org terpicu. Batas hari kini 00:00 WIB via `src/lib/waktu.ts` (`awalHariJakarta`) yang dipakai route cron dan `awalHari()` notifikasi. Rencana: `.opencode/plan/CRON_JOB_ORG_PLAN.md`.

## 🏷️ Rekomendasi 8/Tampil 4 + Statistik + Detail Menu Berbasis Tag
- Schema: `Menu.detailMenu`, model `TagMenu` + `MenuTag`, enum `JenisTagMenu`; migration additive `20261129000000_tambah_tag_detail_menu` dengan seed tag (additive, tanpa DELETE/reset).
- Backend: CRUD tag OWNER + `getTagMenus`, validasi tag aktif, write `tagIds`/`detailMenu` dalam transaksi create/update menu; customer data mengembalikan tag & detail.
- Mesin: `tagIds` (maks 10) divalidasi, CBF membaca `tag:<slug>` + `detailMenu` + nama tag, `topN=8`, `alasanSingkat` deterministik, `statistik` rata-rata CBF/CF/Stok + 8 bar skor.
- UI: sheet 4 kartu (peringkat, foto, alasan, CTA) + panel "Kenapa rekomendasi ini?" berisi 8 kandidat; chip tag customer; badge tag & "Detail masakan" di `menu-card`; tab **Tag Menu** di `/dashboard/menu`; textarea detail + pemilih tag di form menu.
- Verifikasi: `npx prisma validate` + `npx prisma generate` sukses (dev server mati), `npx tsc --noEmit` bersih, `npm run lint -- --quiet` 0 error.
- `npx prisma migrate deploy` berhasil; `npx prisma migrate status` = database up to date.
- `npm run build` sukses saat dev server mati; `.next` dibersihkan setelahnya agar dev server membangun ulang artefaknya.
- Tests tidak dibuat/dijalankan (sesuai batasan); fixture `route.test.ts` disesuaikan agar typecheck tetap lolos.
- OWNER juga mendapat tombol **Tambah Tag** di header Menu Management (sejajar dengan **Tambah Kategori**), selain tab **Tag Menu** untuk CRUD lengkap.
- Kartu rekomendasi customer dibuat 2 kolom pada layar `sm+` menanggapi feedback lebar sheet; mobile tetap 1 kolom.
- Migration `20261129000001_tambah_tag_bahan_umum`: 40 tag aktif (termasuk Petai, Timun, Kopi, Teh) + 61 relasi menu-tag; penautan otomatis berdasarkan teks menu lama, tetap additive.
- Tabel Menu Management sekarang punya kolom **Tag** (maks 2 badge + "+n") supaya owner bisa melihat tag tiap menu langsung dari daftar.
- Kolom **Detail Menu** di tabel Menu Management **dihapus** sesuai feedback; action inline `updateDetailMenu()` juga dihapus. Textarea detail di dialog menu juga dihapus, sehingga setelah Deskripsi langsung tampil baris **Pilih tag** + chip tag. Nilai `detailMenu` lama tetap dipertahankan di data/edit menu (tidak dikirim ulang lewat UI baru).
- Tampilan tab **Tag Menu** dinaikkan: header banner emerald dengan ikon + penjelasan alur, 4 kartu statistik, lalu kartu per jenis (Bahan/Rasa/Karakter/Lainnya) dengan ikon, deskripsi singkat, jumlah, dan chip tag berwarna; empty state dan skeleton juga rapi.
- Pemilih tag di dialog menu berupa popup tersendiri berisi pencarian, panduan per jenis + contoh tag, tag terpilih ditandai centang, dan tombol **Selesai memilih (n/10)**.
- `createTagMenu`/`updateTagMenu` kini menolak duplikat nama/slug (aktif maupun nonaktif) dengan pesan jelas, mencegah error unique constraint `TagMenu.slug`.
- Tab Menu / Tag Menu / Voucher kini punya penanda aktif yang jelas (putih, bayangan, teks oranye); Voucher langsung menampilkan tabel saat tab dibuka (kartu ringkasan dipindah menjadi ringkasan ringkas di baris pencarian).
- Rencana lengkap: `.opencode/plan/REKOMENDASI_TAG_PLAN.md`.
- Uji live saat dev server aktif: `GET /api/cron/similarity` → 200 (28 menu, 52 pasangan, tersimpan); `POST /api/rekomendasi` → 200 (mood `panas`, 4 rekomendasi).
- Belum: uji manual precision@4 dengan data pesanan nyata.

## 2026-11-30 — UI/UX Jadwal & Riwayat Shift
- Halaman `/dashboard/shift` direkerja: tab menjadi **Jadwal / Riwayat** (owner) dan **Riwayat** (kasir) memakai komponen `Tabs` Radix (navigasi keyboard + `aria` bawaan).
- Hak akses diselaraskan dengan PRD: OWNER hanya atur jadwal + monitoring, tidak membuka/menutup shift kasir; buka/tutup tetap lewat panel Kasir.
- `alert`/`confirm`/`prompt` diganti `Dialog`; pesan sukses/error memakai `role="status"`/`role="alert"`.
- Riwayat tidak lagi duplikat kartu+tabel: satu daftar kartu responsif dengan ringkasan **Aktif / Transaksi / Tunai / Selisih**, status berikon+teks, filter periode `aria-pressed`, dan paginasi berlabel.
- Form jadwal dan konfirmasi hapus lewat dialog dengan label/input jelas; submit dibungkus `try/catch/finally` agar tombol tidak stuck saat gagal.
- `ShiftKasirPanel`: saran uang awal diringkas jadi tombol pilihan, duplikat kartu saran dihapus, label/ringkasan dipangkas, error memakai `role="alert"`.
- Perhitungan uang akhir panel kasir mengurangi `totalKasKeluar`, mengikuti helper server `uangHarapAkhir`.
- Dokumen usang `.opencode/AI-PLAN.md` dan `.opencode/AI-RESEARCH.md` dihapus; `.opencode/plan/VOICE_ORDER_PLAN.md` dan `.opencode/plan/REKOMENDASI_TAG_PLAN.md` tetap dipertahankan sebagai spesifikasi SPK aktif.
- Rencana: `.opencode/plan/SHIFT_UX_PLAN.md`. Verifikasi: `npm run lint -- --quiet` 0 error (44 warning lama), `npx tsc --noEmit` bersih, `npm run graph:update` sukses. `npm run build` sengaja dilewati karena dev server aktif di port 3000 (user memilih commit tanpa build).

## 2026-11-30 — Revisi feedback `/dashboard/shift`
- Tab Radix dihapus karena tampil menyamping dan membingungkan. Owner melihat dua bagian berurutan: **Atur jadwal** lalu **Riwayat shift**; kasir hanya **Riwayat shift**.
- Tombol utama owner menjadi **Tambah jadwal manual**. Dialog memakai placeholder contoh, label jam mulai/selesai, bantuan singkat untuk 24:00, dan penjelasan status slot.
- `ShiftKasirPanel`: saran uang awal dipindah seluruhnya ke dalam dialog buka shift sebagai pilihan opsional; input utama diberi label **Uang di laci** dan duplikat nominal dihapus.
- Hak akses dan logika server tidak berubah. Verifikasi: `npm run lint -- --quiet` 0 error (44 warning lama), `npx tsc --noEmit` bersih, `npm run graph:update` sukses. `npm run build` tetap dilewati karena dev server aktif.

## 2026-12-03 - Caching server actions (L1/L2/L3)
- `src/lib/cache.ts`: `cachedJSON` (L2 `unstable_cache` + L3 Upstash opsional) dan `bumpVersi`/versi domain; fail-open tanpa env Upstash.
- Domain ter-cache: menu/kategori/tag/voucher, pesanan/dashboard/kasir, users, meja/tipeMeja, stok, logs, shift, reservasi, laporan, pengaturan.
- Invalidasi ditambahkan pada mutasi terkait, termasuk bump `meja` saat status meja berubah dan bump `voucher` saat pesanan dibuat.
- Fungsi yang sengaja tidak di-cache didokumentasikan di `.opencode/plan/CACHING_PLAN.md` (validasi voucher, lookup meja by token, info pembayaran, shift/kas, notifikasi berside-effect, data reservasi customer).
- `.env.example` ditambah `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (opsional); dependency `@upstash/redis` ditambahkan.
- Verifikasi: `npx tsc --noEmit` bersih, ESLint file yang diubah bersih, `npm run build` sukses saat dev server mati, `.next` dibersihkan, `npm run graph:update` sukses.
- Lanjutan 2026-12-03: L3 diuji runtime dengan Upstash asli (`PING`/`PONG`, `SET`/`GET`/`DEL`), invalidasi lintas klien Redis lolos (versi naik, key baru miss), dan `src/test/unit/lib/cache.test.ts` ditambahkan (miss, hit, fail-open, dependency `laporan`, dedup domain; 6 test).
- Dependency invalidasi: `pesanan`/`menu`/`kategori`/`meja`/`users` ikut `laporan`; `menu`/`meja` ikut `dashboard`; `users` ikut `logs`/`shift`/`reservasi`/`pesanan`; `voucher` ikut `reservasi`; `tipeMeja` ikut `pesanan`.
- Phase 2: `getDashboardStats` + `getDashboardCharts` diparallelkan via `Promise.allSettled`; polling kasir satu action tidak lagi memakai `Promise.all`.
- Serialisasi cache: `KasirPesananItem` dan hasil `getPesananBelumBayar`/`getPesananRiwayatKasir` memakai `createdAt`/`updatedAt` string ISO agar konsisten dengan hasil `cachedJSON` (Date jadi string).
- Verifikasi akhir: `npx tsc --noEmit` bersih, `npm run lint -- --quiet` 0 error (43 warning), `npx vitest run` 698 passed/1 skipped.
- Belum: verifikasi manual aplikasi penuh di dev server dan evaluasi hit rate/TTL di produksi.

## 2026-12-13 - UI/UX Motion + Unslop Fase B�D
- Fase B (semantik warna & unslop): tokenisasi sisa emerald ? `primary` di dashboard reservasi, kasir (kembalian), pesanan (status selesai/berhasil, badge "Baru Dibayar", DP lunas); halaman publik `reservasi/[kodeAkses]` seluruh palet emerald ? token `primary`/`card`, glow `shadow-emerald-600/*` dihapus, anomali `bg-primary/5/70` diperbaiki.
- Fase C (motion): `PopIn` ditambah prop `fade`; angka qty customer pop saat berubah; tombol qty/varian/tambah dapat feedback tekan + `focus-visible:ring`. Stagger grid pesanan sudah ada; menu (table) & pesanan/[id] (detail) sengaja tidak di-stagger.
- Fase D (QA statis): reduced-motion di-handle wrapper, focus-visible ditambah pada kontrol yang diubah, tidak ada `emerald`/`bg-white`/`text-white` sisa di halaman publik reservasi.
- Belum: smoke visual manual 375/768/1024/1440 + dark mode/kontras (butuh dev server user).

## 2026-12-13 - UI/UX Unslop Fase 1/2/5 (lanjutan plan lama)
- Fase 1: `SidebarMobile` (`DashboardClient.tsx`) `shadow-2xl` ? `shadow-sm`; sidebar/header desktop sudah pakai token `sidebar`/`foreground`/`muted-foreground`.
- Fase 2: `dashboard/pesanan/[id]/page.tsx` dibungkus `DashboardPage` (ganti `max-w-4xl` manual); peta warna status lama dihapus ? `getStatusBadge('pesanan'/'pembayaran')`; sisa emerald/green (DP lunas, diskon) ? `text-primary`. `dashboard/menu` sudah pakai `DashboardPage` via `MenuTabs` (catatan lama usang).
- Fase 5: `PageTitle` skeleton ? `font-heading text-2xl font-bold text-foreground`; card skeleton (StatCards/ChartCards/Table) ? `rounded-2xl bg-card ring-1 ring-foreground/10`; semua `loading.tsx` dibungkus `DashboardPage` (stok-bahan `size="wide"`), hapus override `titleClassName text-lg/xl`; kolom tabel skeleton: menu 8?9 (aktual 9), sisanya sudah cocok (meja 7, users 6, logging 6, stok-bahan 8).
- Verifikasi: `npx tsc --noEmit` bersih; `npx eslint --quiet` pada file yang diubah bersih.
- Belum: Fase 4 smoke visual per role + Fase D smoke 375/768/1024/1440, dark mode/kontras/focus (butuh dev server user).

## 2026-12-13 - UI/UX Unslop Fase 6 (animasi CSS ringan)
- `globals.css`: tambah keyframes `enter-up` + util `.animate-enter` (300ms) / `.animate-enter-fast` (180ms) dan `.stagger-1..6` (delay 40�240ms); semua dimasukkan ke guard `@media (prefers-reduced-motion: reduce)` ? `animation: none !important`.
- Customer: grid menu kini `animate-enter-fast` + stagger per-item (maks 6, remount via key `tempat-kategori-id` sehingga crossfade saat ganti kategori); kartu menu dapat `md:hover:-translate-y-0.5` (desktop). Hover/feedback tombol sudah ada dari Fase C.
- Dashboard: konten transisi tetap via `DashboardPage` (`motion-safe:animate-in fade-in-0 duration-200`); grid statistik tetap GSAP; notifikasi realtime tetap `animate-in`. Chart dashboard (`DashboardCharts`) `isAnimationActive={false}` pada 10 series untuk mencegah re-animasi tiap polling.
- Tidak menimpa animasi shadcn (dialog/sheet/select/dropdown); animasi hanya `transform`/`opacity`, durasi = 300ms, stagger maks 6.
- Verifikasi: `npx tsc --noEmit` bersih; `npx eslint --quiet` file diubah bersih.
- Belum: smoke visual (dev server user); Fase D responsive/dark-mode/kontras.




## 2026-12-20 - WIP common: refund approval owner + loading/meja
- Restore stash WIP common (refund pending owner, notif refund, global loading, custom token meja, pindah-meja/customer flow, proxy). Tambah RefundApprovalCard + context/loading provider yang sebelumnya untracked.
- Fix blocking: GlobalLoadingProvider tidak lagi pakai useSearchParams (hindari kebutuhan Suspense/prerender issue); keputusan refund owner dibuat atomik (updateMany guard pending) agar tidak double-process; card refund menampilkan error load.
- Auth/akses dicek: aksi refund owner/kasir pakai guard role; notif refund tetap untuk role owner/cashier sesuai KIND_PER_ROLE.
- Verifikasi: `npm run graph:update` OK; `npx tsc --noEmit` bersih; `npm run lint -- --quiet` 0 error (46 warning lama); `npm run build` sukses saat dev server mati; `.next` dibersihkan.
- Merge ke `develop`: konflik diselesaikan dengan mempertahankan alur refund approval/loading/meja dari `common` dan struk/room dari `develop`; verifikasi ulang `npx tsc --noEmit` bersih, `npm run lint -- --quiet` 0 error, `npm run graph:update` OK.
- Belum: smoke visual manual (butuh dev server user) untuk flow refund pending->approve/reject, notifikasi owner, loading overlay, dan custom token meja.

## 2026-12-20 - Mega perbaikan Stage 2 (database)
- `prisma/schema.prisma`: `KategoriBahan` ditambah `kondimen`; `KategoriMenu.cetakCopyMinuman` untuk flag copy bar/minuman (internal OWNER); model `HasilSpeech` menyimpan transkrip tanpa audio.
- Migration `20261220000000_tambah_kondimen_struk_speech`: enum + kolom + tabel hasil speech. Migration `20261220000001_seed_bahan_menu`: seed additive Nasi, Ayam, Daging Sapi, Bumbu Nasgor, Bumbu Sate, Timun, Bawang Goreng, Daun Kemangi dengan `ON CONFLICT DO NOTHING`.
- `src/types/index.ts`: `KategoriMenu.cetakCopyMinuman`, `KategoriBahan` kondimen, tipe `HasilSpeech`; `.env.example` menambah `DEVELOPER_EMAILS`.
- Verifikasi Stage 2: `npx prisma validate` sukses, `npx prisma generate` sukses saat dev server mati.

## 2026-12-20 - Mega perbaikan Stage 3 (stok kondimen + sisa stok customer)
- `src/app/dashboard/stok-bahan/page.tsx`: tambah kategori `kondimen` pada label/icon/filter/tab; form dan daftar stok bahan kini mendukung kondimen.
- `src/components/customer/menu-card.tsx`: kartu dan detail menu customer menampilkan `Sisa X` untuk menu tersedia; menu habis tetap memakai label/status habis.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, `npm run lint -- --quiet` 0 error.

## 2026-12-20 - Mega perbaikan Stage 4 (transkrip speech developer)
- `src/app/api/transcribe/route.ts` dan `src/app/api/rekomendasi/route.ts`: simpan hasil transkrip ke `HasilSpeech` (teks + metadata, tanpa audio).
- `src/app/actions/speech.ts` + `src/app/dashboard/developer/speech/page.tsx`: halaman internal `/dashboard/developer/speech` hanya untuk email di `DEVELOPER_EMAILS`, selain itu `notFound()`.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, eslint targeted bersih.

## 2026-12-20 - Mega perbaikan Stage 5 (loading universal)
- `src/components/layout/GlobalLoadingProvider.tsx`: overlay loading tetap aktif sampai pathname berubah, menangkap klik link internal untuk navigasi, dan punya fallback timeout 15 detik.
- Login/logout sudah memakai loading global (`src/app/(auth)/login/page.tsx`, `src/components/layout/LogoutButton.tsx`) untuk proses masuk/keluar.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, eslint targeted bersih.

## 2026-12-20 - Mega perbaikan Stage 6 (QR meja 1:1 + cetak A4)
- `src/app/dashboard/meja/page.tsx`: kartu QR dibuat persegi 1:1 dengan logo kelompok + logo Pringmoni di atas; pilihan cetak 1/3/6/9 kartu; unduh PNG 1080x1080.
- `src/app/globals.css`: print A4 3x3 kartu 60x90 mm (QR 50mm) dengan garis potong putus-putus, siap laminating.
- `public/logo-kelompok.svg`: placeholder logo kelompok (bisa diganti file final tanpa ubah kode).
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, eslint targeted bersih.

## 2026-12-20 - Mega perbaikan Stage 7 (bug customer/pindah meja saat pembayaran)
- `src/app/(customer)/[tokenMeja]/pembayaran/[metode]/page.tsx`: tambah tombol `Pindah Meja` (sheet existing) saat pembayaran belum lunas/batal, supaya customer tetap bisa pindah setelah memilih QRIS/tunai.
- Route customer tetap publik via token/meja; tidak ada redirect login ditambah. Validasi pindah meja tetap di server action token-based.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, eslint targeted bersih.

## 2026-12-20 - Mega perbaikan Stage 8 (struk 3 copy)
- `src/lib/print-struk.ts`: satu cetak menghasilkan copy pelanggan, dapur, dan bar hanya jika ada item kategori ber-flag `cetakCopyMinuman`; copy bar hanya berisi item ber-flag tanpa harga; `Printed at` hanya di copy pelanggan; spasi bawah dipangkas.
- Flag kategori diatur OWNER di `src/components/dashboard/menu-management.tsx`; server actions `createKategori`/`updateKategori` menyimpan flag dan payload non-owner/customer disanitasi.
- Flag diteruskan dari detail pesanan/kasir ke `printStruk` tanpa mengubah payload customer.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, eslint targeted bersih.

## 2026-12-29 - Lazy load / pagination server-side untuk daftar dashboard
- Fondasi: `src/lib/paginasi.ts` (`UKURAN_HALAMAN = 20`, `OpsiHalaman`, `HasilHalaman<T>`, `HasilHalamanOpsional<T>`, `opsiHalaman()`, `buatHasilHalaman()`), `src/hooks/use-lazy-list.ts` (akumulasi halaman + guard stale response `urutanRef`), `src/components/ui/lazy-load-more.tsx` (tombol `"Muat lebih banyak"`).
- Semua action daftar besar kini menerima `halaman?: OpsiHalaman` dengan `skip/take` + `count` (tanpa `halaman` tetap perilaku lama agar caller/test kompatibel): `getUsers`, `getMeja`, `getStokBahanList`, `getLogs`, `getMenus`, `getPesananForDashboard` (overload + `PesananDashboardItem`), `getPesananRiwayatKasir`, `getReservasi` (overload + `ItemReservasi`), `getRiwayatShift`, `getHasilSpeech`.
- Integrasi `useLazyList` + `LazyLoadMore`: `users`, `meja`, `stok-bahan`, `logging`, `menu-management`, `reservasi`, `shift`, `kasir` (tab riwayat), `pesanan` (aktif & riwayat, fetch/polling/realtime/refund pakai `muatUlang()` agar tidak duplikat), serta developer speech (`speech/page.tsx` + `speech-table.tsx`).
- Migration additive `20261229000000_seed_kondimen_tambahan`: seed `Tahu`, `Tempe`, `Hiasan Cabe` (`ON CONFLICT DO NOTHING`); melengkapi seed kondimen `Timun`, `Bawang Goreng`, `Daun Kemangi`.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih; `npm run lint -- --quiet` 0 error (warning lama); `npm run graph:update` OK. Belum: smoke visual manual butuh dev server user; migrasi baru perlu diterapkan user ke DB.

## 2026-12-30 - Sliding pagination on-demand + perbaikan Tag Menu Management
- Feedback user: ganti pola `"Muat lebih banyak"` (akumulasi) menjadi pagination geser (`<` `halaman/totalHalaman` `>`) yang hanya memuat 1 halaman aktif dengan loading saat pindah; filter/search tetap mencakup seluruh data (server-side).
- Fondasi baru: `src/lib/paginasi.ts` (`UKURAN_HALAMAN = 10`, `FilterHalaman`, `OpsiHalaman.filter`), `src/hooks/use-halaman.ts` (single-page, guard `urutanRef`, reset ke halaman 1 saat `filter` berubah), `src/components/ui/navigasi-halaman.tsx`. Hapus `src/hooks/use-lazy-list.ts` & `src/components/ui/lazy-load-more.tsx`.
- Filter server-side ditambahkan ke `getUsers`, `getMeja` (raw SQL + COUNT), `getMenus`, `getLogs` (+`KATEGORI_AKSI`, cari username/ip/keterangan), `getStokBahanList` (+`getStokBahanRingkasan`, status via `prisma.stokBahan.fields.stokMinimum`), `getReservasi`, `getPesananForDashboard` (`kategori` aktif/riwayat + window 24 jam di server, status/search/period), `getPesananRiwayatKasir` (period/search).
- Semua call site dimigrasi: `users`, `meja`, `menu-management`, `logging`, `stok-bahan` (+ringkasan terpisah mengikuti `activeTipe`/kategori aktif), `shift`, `reservasi`, `pesanan` (2 instance aktif & riwayat), `kasir` (tab riwayat), `developer/speech/speech-table.tsx`.
- `src/components/dashboard/tag-menu-management.tsx`: tombol `"Tambah Tag"` dipindah ke kanan atas sejajar tabs; tiap kotak jenis tag dibatasi ~3 baris chip + toggle `"Lihat selengkapnya/Sembunyikan"` (`KepanjanganChips`, ResizeObserver).
- Feedback anotasi #1 (`my8umvj8-95t62e`, teks `"PM02"`, "2 slide karena kepanjangan") sudah direply untuk klarifikasi dialog yang dimaksud; belum dikerjakan sampai user menjawab.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih; `npx eslint --quiet src` 0 error; `npm run graph:update` OK.

## 2026-12-30 - Anotasi #1: dialog tambah/edit Tag Menu & Voucher jadi 2 slide
- Klarifikasi user: dialog Tag Menu dan Promo/Voucher saat edit/tambah kode dibuat 2 slide supaya tidak kepanjangan (menyerupai wizard 4 langkah pada form Menu).
- `src/components/dashboard/tag-menu-management.tsx`: state `langkah` (1 Nama Tag ? 2 Jenis), indikator langkah, tombol Sebelumnya/Lanjut/Simpan, reset ke langkah 1 saat buka dialog, Enter untuk lanjut.
- `src/components/dashboard/voucher-management.tsx`: state `langkah` (1 Info & Kode ? 2 Diskon & Cakupan), indikator langkah, tombol Sebelumnya/Lanjut/Simpan, reset ke langkah 1 saat tambah/edit, Enter untuk lanjut; validasi penuh tetap di `handleSubmit`.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, `npx eslint --quiet` pada kedua file bersih.
- koreksi: dialog Tag Menu dikembalikan ke 1 slide (sudah sederhana); hanya dialog Voucher/Promo yang tetap 2 slide.

## 2026-12-30 - Feedback page /dashboard/menu (4 poin)
- #1: hapus tombol `"Tambah Tag"` beserta state/handler/dialog `"Tag cepat untuk OWNER"` dan import `createTagMenu` dari `src/components/dashboard/menu-management.tsx` (tag tetap dikelola di tab Tag Menu).
- #2: `src/components/dashboard/voucher-management.tsx`: tombol `"Tambah Voucher"` dipindah ke baris search/kode voucher (`ml-auto h-9`), sejajar dengan kolom kode, bukan di header atas.
- #3: `src/components/dashboard/menu-management.tsx`: tambah keterangan di bawah `{tabs}` menjelaskan fungsi tab Kelola Menu.
- #4: `src/components/dashboard/tag-menu-management.tsx`: layout disamakan dengan tab Menu (judul + tabs + deskripsi + baris aksi); tambah tombol `"Beri Tag Otomatis"`.
- Server action baru `beriTagOtomatisMenuTanpaTag()` di `src/app/actions/menu.ts` (OWNER only): cari menu aktif tanpa `menuTags`, cocokkan nama/deskripsi/detail/kategori terhadap tag aktif, fallback buat tag dari nama kategori bila tak ada kecocokan, tulis `menuTag` dengan `skipDuplicates`, catat log + bump versi cache.
- Verifikasi: `npx tsc --noEmit --pretty false` bersih, `npx eslint --quiet src` 0 error, `npm run graph:update` OK.

## 2026-12-31 - Batas 5 item/halaman + perbaikan laporan
- src/lib/paginasi.ts: UKURAN_HALAMAN diturunkan ke 5; semua daftar yang memakai opsiHalaman()/useHalaman() (menu, meja, akun, logging, stok-bahan, shift, reservasi, pesanan, kasir riwayat, speech dev) otomatis 5 item/halaman dan data halaman lain diambil saat pindah halaman.
- src/app/actions/laporan.ts: perbaikan data laporan kosong/error � sub-query laporan tidak lagi memanggil uth() di dalam scope cachedJSON/unstable_cache (Next melarang akses cookies/headers di cache). Auth owner dicek sekali di level getLaporanAll/sub-action; agregasi internal memakai parameter lewatiAuth.
- src/components/dashboard/LaporanClient.tsx: tambah banner error fetch, pagination on-demand 5 item untuk tabel Kasir dan daftar "Menu Paling Sepi" (reset halaman saat tab/periode berubah); ringkasan/grafik tetap agregat.
- Verifikasi: 
px tsc --noEmit --pretty false bersih, 
px eslint --quiet src 0 error, 
pm run graph:update OK. Cek runtime /dashboard/laporan sebagai akun owner tetap disarankan (butuh dev server user + data DB).

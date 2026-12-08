# OFFLINE CACHE PLAN — Pringmoni

> Status: **RENCANA**. Implementasi dilakukan bertahap hanya atas perintah user.
> Dokumen ini melengkapi `.opencode/plan/CACHING_PLAN.md` (L2/L3 server cache) dengan strategi **akses data terakhir saat internet/client mati**.

## 1. Tujuan

Agar resource yang **sudah berhasil diambil saat online** masih bisa dibaca saat koneksi mati:

- shell aplikasi (HTML/JS/CSS/font/icon/gambar) tetap tampil;
- data baca terakhir (mis. katalog menu, meja, dashboard ringkas) tetap dapat dilihat dengan label “data terakhir pukul …”;
- tidak ada transaksi/aksi mutasi yang dianggap berhasil saat offline.

Ini **bukan** pengganti server cache. Upstash (L3) tetap berada di server dan tidak membantu bila perangkat client benar-benar offline.

## 2. Fakta kondisi saat ini

| Area | Kondisi |
|---|---|
| L1 React `cache()` | Baru `getCustomerMenuData` (`src/app/actions/pesanan.ts:172`) |
| L2 `unstable_cache` via `cachedJSON` | Sudah ~40 titik di `src/app/actions/*`; key memakai versi domain |
| L3 Upstash Redis | Sudah di `src/lib/cache.ts`; opsional (fail-open bila env kosong/gagal) |
| Deteksi koneksi | Sudah ada `src/components/layout/ConnectionGuard.tsx` + `src/lib/koneksi.ts` |
| PWA/Service Worker | **Belum ada** dependency/manifest/service worker di project |
| Mutasi offline | Belum didukung dan **sengaja tidak direncanakan** |

## 3. Prinsip keras (jangan dilanggar)

1. **Offline = read-only.** Tidak boleh ada antrean otomatis untuk create/update/delete/payment.
2. **Jangan pernah cache POST/server action.** `cachedJSON`/Service Worker hanya untuk operasi baca.
3. **Jangan cache data sensitif lintas akun.** Snapshot client harus di-key oleh user/role + dihapus saat logout/ganti akun.
4. **Tampilkan kesegaran.** Data lama wajib punya penanda waktu, bukan seolah data live.
5. **Uang/shift/notifikasi realtime tidak di-snapshot untuk dipakai sebagai keputusan.** Boleh ditampilkan sebagai riwayat terakhir dengan label jelas, tidak untuk konfirmasi.
6. **Utamakan fail-open.** Cache gagal → aplikasi tetap pakai DB saat online; snapshot gagal → tampilkan state kosong/landing offline, bukan crash.

## 4. Matriks data

### Boleh di-snapshot di client (read-only)
- Katalog menu + kategori + tag + foto menu (customer).
- Status meja terakhir yang bersifat tampilan (bukan otorisasi transaksi).
- Dashboard ringkas (statistik/chart terakhir) untuk tampilan saat offline.
- Daftar voucher/meja publik yang sudah pernah dimuat.
- Riwayat pesanan terakhir **hanya untuk akun yang sedang login**, dengan label waktu.

### Tidak boleh di-snapshot / tidak boleh dipakai offline
- Auth token/session, data user lain, data reservasi customer berbasis kode akses.
- `validateVoucher`, `getPembayaranInfo`, `getShiftAktif`, `getKasKeluarAktif`, `getSisaPesanan`.
- Status pembayaran final/QRIS, konfirmasi kasir, refund.
- `getNotifikasiDashboard`/`getNotifikasiTerlambat` (memiliki efek samping sweep).
- Semua server action mutasi.

## 5. Arsitektur target

```text
Client / perangkat
  └─ L0 OFFLINE (baru): App shell + asset + snapshot data baca terakhir
Server / Next.js
  └─ L1 React cache(): dedup per-request (selektif, ada)
  └─ L2 unstable_cache: lintas-request per-instance (cachedJSON, ada)
  └─ L3 Upstash Redis: lintas-instance/cold start (opsional, ada)
DB PostgreSQL
```

Penamaan “L0” dipakai supaya tidak mengubah arti L1–L3 yang sudah ada di `CACHING_PLAN.md`.

## 6. Rencana bertahap

### Fase 0 — Dokumentasi & keputusan (sedang dikerjakan)
- File ini dibuat sebagai source of truth.
- Tidak ada kode produksi yang diubah.
- **DoD:** user menyetujui ruang lingkup.

### Fase 1 — Hardening L2/L3 (server, aman dilakukan duluan)
Target:
- Normalisasi semua hasil `cachedJSON` ke JSON-safe (`Date`/`Decimal` → string/number) dan samakan kontrak tipe konsumen.
- Single-flight in-process per cache key agar miss bersamaan tidak langsung menerjang DB (anti-stampede L2/L3).
- Observability ringan: counter hit/miss/error tanpa PII.
- Checklist produksi Upstash: env aktif, TTL per domain, estimasi command, uji invalidasi lintas instance.

File yang akan disentuh (perkiraan):
- `src/lib/cache.ts`
- `src/test/unit/lib/cache.test.ts`
- domain actions yang masih mengembalikan `Date` mentah (mis. reservasi/voucher/stok)
- `.opencode/plan/CACHING_PLAN.md`, `.opencode/PROGRESS.md`

**DoD:** test/typecheck/lint hijau; không ada perubahan perilaku bisnis.

### Fase 2 — L1 selektif
Target:
- Evaluasi apakah fungsi read lain benar-benar dipanggil lebih dari sekali dalam satu request.
- Hanya bungkus dengan React `cache()` bila terukur/terlihat jelas (mis. komposisi data customer).
- Jangan membungkus fungsi dengan auth mutasi, uang, atau efek samping.

**DoD:** daftar final fungsi L1 tercatat; tidak ada L1 yang mengubah perilaku cache L2/L3.

### Fase 3 — Offline shell (client)
Target:
- Verifikasi dukungan Next 16 untuk PWA/service worker sebelum memilih library (Serwist vs worker manual).
- Tambah `manifest.webmanifest`, ikon, dan service worker dengan strategi:
  - precache: `/_next/static/*`, font, ikon, gambar publik (termasuk QRIS statis);
  - runtime: `StaleWhileRevalidate` untuk asset/gambar;
  - **NetworkOnly** untuk semua POST/server action/auth.
- Simpan snapshot data baca terakhir di IndexedDB/localStorage dengan struktur:
  `{ userId/role, route/domain, fetchedAt, data }`.
- Hapus snapshot saat logout, ganti akun, atau `takenOver`.

File baru yang direncanakan:
- `public/manifest.webmanifest`
- `public/icons/*`
- service worker (path final mengikuti konvensi Next 16 yang terverifikasi)
- `src/lib/offline-snapshot.ts`
- `src/hooks/use-offline-data.ts`
- komponen penanda “data terakhir …” / offline state

**DoD:** offline reload menampilkan shell + snapshot; tidak ada POST yang tersimpan/diputar ulang.

### Fase 4 — UX & guard
Target:
- `ConnectionGuard` tetap menjadi sumber status koneksi; tambahkan badge “Data terakhir pukul …”.
- Tombol aksi mutasi dinonaktifkan saat offline dengan pesan konsisten.
- Fallback bila snapshot tidak ada: halaman hanya menampilkan penjelasan offline + tombol coba lagi saat online.
- Pastikan tidak ada data bocor antar user/role.

**DoD:** alur offline customer dan dashboard staff tidak menyesatkan.

### Fase 5 — Verifikasi
- Unit test: serializer snapshot, normalisasi tanggal, penghapusan snapshot saat logout.
- Manual:
  1. Online → buka menu customer/dashboard → pastikan data tersimpan.
  2. Matikan internet → reload → shell + snapshot tampil dengan timestamp.
  3. Coba klik aksi mutasi → ditolak/ disabled.
  4. Online lagi → data segar menggantikan snapshot.
- Cek cache service worker: tidak ada entri untuk URL POST/auth.

**DoD:** checklist manual lolos; `npm run lint -- --quiet`, `npx tsc --noEmit`, `npx vitest run`, dan `npm run graph:update` hijau.

## 7. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Data basi dianggap live | Timestamp + label “data terakhir” + disable mutasi |
| Service worker meng-cache POST | Whitelist ketat: GET/static saja; audit aturan SW |
| PII bocor lintas akun | Key snapshot per user/role + purge saat logout/takenOver |
| Konflik dependency PWA dengan Next 16 | Verifikasi doc `node_modules/next/dist/docs` dulu; pilih pendekatan paling minimal |
| Stampede L2/L3 | Single-flight per key + TTL pendek untuk domain volatil |
| Over-invalidasi dependency | Uji dependency map; titrasi TTL, jangan menambah domain tanpa bukti |

## 8. Status iterator

- [x] Fase 0 — rencana ditulis
- [x] Fase 1 — hardening L2/L3 (single-flight + observability + normalisasi JSON-safe `Date/Decimal` di `cachedJSON`; kontrak tipe konsumen diselaraskan; checklist produksi Upstash ada di `CACHING_PLAN.md` §5.1 — eksekusi menunggu env produksi)
- [x] Fase 2 — L1 selektif (evaluasi selesai: `getCustomerMenuData` tetap satu-satunya wrapper L1; tidak ada call site lain yang jelas memanggil read yang sama >1x per request, jadi tidak ada kandidat L1 baru)
- [ ] Fase 3 — offline shell (butuh keputusan implementasi PWA/Service Worker Next 16; belum dieksekusi)
- [ ] Fase 4 — UX & guard
- [ ] Fase 5 — verifikasi

> Implementasi fase berikutnya **hanya dilakukan ketika user memerintahkan secara eksplisit**.

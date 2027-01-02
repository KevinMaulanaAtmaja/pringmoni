# ARCHITECTURE - Pringmoni

Dokumen ini menjelaskan **arsitektur teknis** dari **Pringmoni Resto POS & Monitoring**.

## 1. Architecture Overview

### Tech Architecture
```
┌─────────────────────────────────────────────────────────┐
│                    Next.js 16 App Router                 │
├──────────────────┬──────────────────┬───────────────────┤
│   Customer UI    │   Dashboard UI   │   Kasir UI        │
│   (Public)       │   (Auth)         │   (Auth)          │
├──────────────────┴──────────────────┴───────────────────┤
│              Server Actions (src/app/actions/)           │
├─────────────────────────────────────────────────────────┤
│              Prisma ORM + PostgreSQL                     │
├─────────────────────────────────────────────────────────┤
│    NextAuth v5    │    Pusher (Realtime)    │ QRIS       │
│    (Auth)         │    (Notifications)      │ (statis)   │
└─────────────────────────────────────────────────────────┘
```

## 2. Database Schema

### Models (20)
| Model | Deskripsi | Relasi |
|-------|-----------|--------|
| Users | Akun (owner, cashier, waiter, kitchen) | - |
| JadwalShift | Slot jadwal shift yang diatur owner | -> Users |
| ShiftKasir | Sesi buka/tutup shift kasir + kas awal/akhir | -> Users, JadwalShift |
| KasKeluar | Pengeluaran kas selama shift | -> ShiftKasir, Users |
| Meja | Meja restoran + token QR | -> TipeMeja |
| TipeMeja | Tipe meja (Kursi, Lesehan, Camping, dst): mode 1 customer / pool Meja Bebas + prefix nomor & token (dulu model `KriteriaMeja`, sudah direname) | -> Meja |
| Menu | Menu makanan/minuman + `detailMenu` bebas | -> KategoriMenu, MenuTag |
| MenuFoto | Foto menu (multi-gambar) | -> Menu |
| TagMenu | Master tag global (bahan/rasa/karakter/lainnya, soft delete) | -> MenuTag |
| MenuTag | Relasi many-to-many Menu ↔ TagMenu | -> Menu, TagMenu |
| KategoriMenu | Kategori menu | - |
| Pesanan | Pesanan customer | -> Users, Meja, DetailPesanan, Voucher |
| DetailPesanan | Item dalam pesanan | -> Pesanan, Menu |
| RefundBukti | Foto bukti refund pesanan | -> Pesanan |
| Voucher | Kode voucher + diskon % + minimal belanja (soft delete) | -> Pesanan |
| StokBahan | Master bahan: lokasi (gudang/dapur), kategori, satuan, stok, minimum, harga, status | -> RiwayatStok, ResepMenu |
| RiwayatStok | Log pergerakan stok (sebelum/sesudah, jenis, keterangan, user) | -> StokBahan, Users |
| ResepMenu | Komposisi menu (bahan dapur + jumlah per porsi) | -> Menu, StokBahan |
| Reservasi | Reservasi offline/online + DP (status reservasi, batas konfirmasi) | -> Meja, Users, Pesanan, Voucher |
| DetailReservasi | Item pre-order dalam reservasi | -> Reservasi, Menu |
| Pengaturan | Pengaturan sistem key-value (diubah owner) | - |
| Logs | Log aktivitas | - |

### Enums (stok & resep)
| Enum | Nilai |
|------|-------|
| LokasiStok | gudang, dapur |
| KategoriBahan | bahan_utama, bumbu |
| SatuanStok | kg, pcs, pack, bungkus |
| StatusStok | tersedia, menipis, habis |
| JenisPerubahanStok | restock, penggunaan, koreksi, limbah, otomatis, transfer |

### Enums (voucher)
| Enum | Nilai |
|------|-------|
| StatusVoucher | aktif, nonaktif |

## 3. Route Structure

```
src/app/
├── page.tsx                          # Landing page
├── (auth)/login/page.tsx             # Login
├── (customer)/[tokenMeja]/           # Customer kiosk
│   ├── page.tsx                      # Menu & order
│   ├── checkout/page.tsx             # Konfirmasi pesanan
│   ├── pembayaran/...                # Pembayaran QRIS/tunai
│   └── pesanan/page.tsx              # Lihat pesanan
├── reservasi/[kodeAkses]/page.tsx    # Form reservasi publik (link umum, pilih meja)
├── reservasi/[kodeAkses]/cek/page.tsx # Detail reservasi berhasil + popup cek (kode + no HP)
├── reservasi/status/page.tsx         # Legacy: redirect ke /reservasi/<kodeAkses>/cek
├── dashboard/                        # Admin dashboard
│   ├── page.tsx                      # Statistik
│   ├── pesanan/page.tsx              # Kelola pesanan
│   ├── kasir/page.tsx                # Kasir
│   ├── menu/page.tsx                 # Kelola menu + stok harian
│   ├── stok-bahan/page.tsx           # Stok bahan internal (khusus role GUDANG)
│   ├── meja/page.tsx                 # Kelola meja
│   ├── users/page.tsx                # Kelola user
│   ├── shift/page.tsx                # Shift (Atur jadwal + Riwayat [owner], Riwayat [kasir])
│   ├── logging/page.tsx              # Log aktivitas
│   └── laporan/page.tsx              # Laporan
├── api/auth/[...nextauth]/route.ts   # Auth API
├── api/cron/backup/route.ts          # Backup data otomatis (Bearer CRON_SECRET)
└── api/uploadthing/                  # Upload gambar
```

> Reservasi customer memakai **link umum** `/reservasi/<kodeAkses>` (kode publik di `src/lib/reservasi-akses.ts`, bukan token meja). Halaman memuat menu + daftar meja kosong; server (`reservasi-customer.ts`) memvalidasi kode akses dan mengunci meja secara transaksional (`FOR UPDATE` + cek reservasi/pesanan aktif). Meja tanpa QR tetap muncul di daftar selama statusnya `kosong`. Cek "reservasi aktif" selalu menyertakan `batasKonfirmasi >= sekarang`, dan `expireReservasiLazy()` (`src/lib/reservasi.ts`) menutup reservasi lewat batas (`expired` / `no_show` bila sudah dikonfirmasi dan belum punya pesanan) agar meja tidak terblokir reservasi lama.
>
> Setelah sukses, form mengarahkan ke `/reservasi/<kodeAkses>/cek` (halaman terpisah dari form). Halaman ini membaca hasil dari `sessionStorage` (`src/lib/reservasi-hasil.ts`) dan menyediakan popup cek status (kode + no HP) melalui `cekStatusReservasi`. Tombol kembali memakai dialog konfirmasi lalu `router.push` ke form. Proxy membuka ketiga pola reservasi tanpa login.

## 4. Server Actions

| File | Fungsi |
|------|--------|
| `reservasi.ts` | CRUD reservasi offline, konfirmasi kedatangan, batal, expire, verifikasi DP |
| `reservasi-customer.ts` | Link reservasi publik: daftar meja kosong, buat reservasi online + DP |
| `meja.ts` | getMejas (dengan `reservasiAktif` terbaru per meja), createMeja, updateMeja, getMejaByToken, kosongkanMeja |
| `tipe-meja.ts` | CRUD Tipe Meja (dulu `kriteria-meja.ts`, model `KriteriaMeja` → `TipeMeja`): nama + mode `khususSatuCustomer` / `modeBebas` (mutual eksklusif di UI, unik di server), token & prefix nomor dibuat otomatis; tipe Bebas boleh punya **alias token** (`tokenTipeAlias`, mis. `BEBAS12`) — token asli tetap tersimpan & tak pernah berubah |
| `menu.ts` | getMenus, createMenu, updateMenu, deleteMenu, aturStokHarian (+ per kategori), getTagMenus + CRUD TagMenu (OWNER) |
| `menu-foto.ts` | kelola foto menu (tambah/hapus/urutan) |
| `stok-bahan.ts` | getStokBahanList, getBahanDapurList, CRUD bahan, restockBahan, transferStokBahan, getRiwayatStok (semua via `requireGudang`) |
| `pesanan.ts` | getPesanan, createPesanan, updateStatusPesanan, prosesPembayaran, pindahMeja |
| `kasir.ts` | pesanan belum bayar, konfirmasi pembayaran QRIS/tunai |
| `shift.ts` | getJadwalShift/simpan/update/hapus (owner), bukaShift/tutupShift/tambahKasKeluar (kasir), getRiwayatShift (owner semua / kasir miliknya), getShiftAktif (termasuk saran uang awal dari shift kasir lain) |
| `voucher.ts` | CRUD voucher + validasi diskon/minimal belanja |
| `refund.ts` | refund pesanan + bukti foto, batas 3 hari sejak `createdAt`; kasir mengajukan refund (status `pending`, prefix `[PENDING]`) lalu owner menyetujui (`approve`) atau menolak (`reject`, prefix `[DITOLAK]`); `getRefundPendingForOwner` untuk daftar pengajuan; detail di `src/lib/refund.ts` |
| `notifikasi.ts` | getNotifikasiTerlambat (pesanan >30 menit belum ditangani + sweep tengah malam); pesanan/refund difilter `createdAt >= awal hari`, stok menipis hanya untuk GUDANG |
| `dashboard.ts` | statistik dashboard |
| `laporan.ts` | laporan harian/bulanan + analitik menu terlaris |
| `logs.ts` | getLogs, clearLogs |
| `login.ts` / `logout.ts` | loginAction (validasi kredensial + deteksi sesi perangkat lain), logout |
| `forgot-password.ts` / `reset-password*.ts` | alur reset password |
| `upload.ts` | helper UploadThing |

### 4.0 Rekomendasi Voice Order

- `POST /api/rekomendasi` menerima `{ transkrip, tokenMeja, tagIds? }` (maks 10 tag aktif) dan mengembalikan 8 kandidat + `statistik` + `alasanSingkat`.
- CBF membaca kriteria NLU, chip tag (`tag:<slug>`), `detailMenu`, dan token nama tag; CF tetap dari matriks similarity pesanan; bobot 60/30/10.
- UI customer hanya merender 4 kartu teratas; ke-8 kandidat dipakai panel statistik. Tidak ada angka sisa stok mentah yang dikirim ke klien.

### 4.1 Shift Kasir & Serah Terima Kas

- Satu slot jadwal hanya boleh diisi **satu kasir**; kasir hanya membuka/menutup shift miliknya (owner hanya mengatur jadwal + monitoring).
- `getShiftAktif` menawarkan `saranUangAwal` = uang akhir shift `CLOSED` terakhir **milik kasir lain**, sebagai dasar serah terima kas antar shift.
- Saat `bukaShift` memakai saran itu, `sumberShiftId` disimpan sehingga riwayat menampilkan "Modal dari {kasir}".
- `uangHarapAkhir = uangAwal + totalTunai - totalKasKeluar`; `selisihKas = uangAkhir(fisik) - uangHarapAkhir`.

## 5. Auth Flow

```
Customer (Public) -> QR Scan -> Token Meja -> Menu (No Login)
Staff -> Login (NextAuth v5) -> Role-based redirect -> Dashboard
```

Roles:
- `OWNER` - Full access (kecuali mengubah status pesanan)
- `CASHIER` - Kasir + Pesanan + shift miliknya
- `WAITER` - Pesanan + Meja
- `KITCHEN` - Pesanan + Menu (stok harian)
- `GUDANG` - Dashboard + Stok Bahan (gudang/dapur) saja; OWNER tidak punya akses ke `/dashboard/stok-bahan` (proxy + sidebar + action menolak)

### 5.1 Ambil alih sesi (takeover antar perangkat)

```
Login -> validasi kredensial (bcrypt) -> sesi lain masih aktif (last_seen_at
         < 15 menit & perangkat berbeda)?
      -> ya: tampilkan SATU dialog "Ambil alih sesi?" (tanpa memanggil signIn)
      -> tidak / dikonfirmasi: buat sesi (session_version naik)
Buat sesi -> users.session_version naik -> JWT membawa versi itu
Request berikutnya -> jwt callback bandingkan versi token vs DB
      -> sama: users.last_seen_at diperbarui (throttle 2 menit) -> sesi masih hidup
      -> beda: token.takenOver = true -> proxy hapus cookie sesi +
               redirect /login?takenOver=1 (dialog sekali)
```

| Elemen | Fungsi |
|--------|--------|
| `users.session_version` | Penanda versi sesi per akun (naik tiap login) |
| `users.last_login_at` / `users.last_login_device` | Audit login terakhir (dipakai di log takeover) |
| `users.last_seen_at` | Aktivitas terakhir sesi yang sah (diperbarui `jwt` callback, throttle 2 menit) |
| cookie `pm_device` | ID perangkat (httpOnly, dibuat proxy) |
| `src/lib/sesi.ts` | Cache versi sesi (3 detik), catat aktivitas, format waktu |
| `src/lib/auth.ts` | `authorize` naikkan versi; `jwt` cek versi + catat aktivitas; `session` expose `takenOver` |
| `src/proxy.ts` | Enforcement: `takenOver` -> `/login?takenOver=1`; set cookie `pm_device` |

Catatan: konfirmasi hanya **satu kali** saat menekan tombol Masuk (dialog
"Ambil alih sesi?"). Setelah dikonfirmasi, sesi lama langsung tidak berlaku
pada request berikutnya; perangkat lama kehilangan cookie sesi dan diarahkan
ke `/login?takenOver=1`, yang menampilkan **dialog sekali** "Sesi diambil alih"
(parameter URL langsung dibersihkan sehingga tidak muncul lagi saat refresh).

Catatan: enforcement dilakukan di **proxy** sehingga request lama (termasuk POST
server action) dialihkan ke login **sebelum** aksi dieksekusi. Role yang sudah
login tapi tidak punya akses route diarahkan ke `/dashboard` (bukan `/login`).

Catatan: POST server action ke `/dashboard/reservasi` dikecualikan dari redirect
proxy (`SERVER_ACTION_BYPASS`). Action `requireReservasiRole` menolak sesi
`takenOver`, sehingga error auth dikembalikan sebagai error action (bukan
redirect HTML yang memicu E394).

## 6. Real-time Flow

```
Customer Order -> Server Action -> Pusher Event -> Dashboard Update
```

## 7. Payment Flow

```
Checkout -> QRIS statis / tunai -> Verifikasi manual kasir -> Update Status -> Struk PDF
```

- QRIS **statis** (satu gambar QR milik resto); customer klaim "Saya Sudah Bayar", kasir verifikasi manual.
- Tunai diverifikasi kasir saat pembayaran. Tidak ada callback payment gateway.
- Midtrans dinonaktifkan; kode lama diarsipkan di branch `feature/be-midtrans-qris-dinamis`.
- Format struk (`src/lib/print-struk.ts`): ringkasan biaya pada copy pelanggan berurutan **Subtotal → Diskon → Total → Tunai → Kembalian**. Nilai `totalHarga` di DB adalah harga setelah diskon, sehingga caller mengirim `subtotal = totalHarga + diskon` dan `diskon = diskonVoucher` agar angka di struk konsisten. Spasi antar baris seragam dengan ruang atas/bawah kecil (4,5 mm untuk font 11), semua garis pemisah memakai satu panjang yang sama, dan nama menu dipotong dengan `..` agar muat di kertas thermal 58/80 mm.

## 8. Stock & Availability Flow

```
Menu Management --stok harian (stokManual)--> ketersediaan customer --pesanan--> stok harian berkurang
Gudang --transfer--> Dapur --pemakaian--> RiwayatStok (monitoring internal)
```

- **Ketersediaan menu untuk customer** mengacu pada `menu.stokManual` (stok harian) yang diatur dari **Menu Management**, bukan resep.
- Gate di `createPesanan`: menu harus `statusMenu = tersedia` dan `stokManual >= jumlah`; stok harian otomatis berkurang saat pesanan dibuat.
- **Stok bahan** (`StokBahan` + `RiwayatStok`) adalah monitoring internal aliran gudang -> dapur (restock, koreksi/limbah, transfer, pemakaian). Tidak menentukan tampilan customer.
- `ResepMenu` masih ada di schema dan dipakai `potongStokDapur` (pemotongan stok dapur internal saat pesanan selesai) **bila data resep tersedia**; tidak ada lagi UI rakit resep.

## 9. Penanganan Koneksi Terputus

Komponen `ConnectionGuard` dipasang sekali di root layout (`src/app/layout.tsx`) sehingga aktif di semua route tanpa perlu wiring per halaman.

| Elemen | Peran |
|--------|-------|
| `src/lib/koneksi.ts` | `apakahErrorJaringan()` (deteksi pesan `Failed to fetch`, `NetworkError`, `fetch failed`, `timeout`, dll. + `navigator.onLine`) dan `laporkanKoneksiPutus()` (dispatch event `pringmoni:koneksi-putus`). |
| `src/components/layout/ConnectionGuard.tsx` | Mendengarkan `online`, `offline`, event kustom, `error`, dan `unhandledrejection`; merender dialog modal "Koneksi Terputus" dengan aksi **Coba Lagi** (reload) / **Tutup Sementara**. Popup muncul lagi saat pindah halaman selagi offline. |
| `src/components/layout/KoneksiErrorFallback.tsx` | UI fallback bersama untuk error boundary: membedakan error jaringan vs error umum, tombol **Muat Ulang** & **Coba Lagi**. |
| `src/app/error.tsx` | Error boundary root (customer dine-in, reservasi, landing, auth). |
| `src/app/dashboard/error.tsx` | Error boundary dashboard untuk semua role. |
| `src/app/global-error.tsx` | Fallback root layout (memakai inline style karena menggantikan layout + CSS). |

Alur: koneksi putus / server action gagal → `laporkanKoneksiPutus()` atau event browser → `ConnectionGuard` membuka dialog. Error render yang tidak tertangkap ditangani `error.tsx` → fallback ramah pengguna, bukan halaman error Next.js. Halaman customer membedakan token tidak valid (dialog "Token Tidak Valid" dengan scan QR / input manual) dari kegagalan jaringan (popup koneksi). Halaman reservasi (form, DP upload, cek status) memakai pola yang sama.

## 9.1 Backup Data Otomatis (PBI-8.3)

```
cron-job.org -> GET /api/cron/backup?type=weekly|monthly|yearly (Bearer CRON_SECRET)
            -> src/lib/backup.ts -> ekspor tabel (Logs: weekly 7 hari / monthly 90 hari / yearly 365 hari) -> gzip .json.gz
            -> Supabase Storage bucket privat (SUPABASE_SERVICE_ROLE_KEY) -> rotasi retensi (7/12/5)
```

- Jadwal: mingguan (Minggu 02:00 WIB), bulanan (tgl 1 02:20 WIB), tahunan (1 Jan 02:40 WIB).
- Restore manual oleh dev via prosedur di `.opencode/plan/BACKUP_DATA_PLAN.md`; dilarang auto-delete DB.
- Env: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BACKUP_BUCKET` (server-side only), `NEXT_PUBLIC_SUPABASE_URL`.

## 10. Caching Layer

Fokus: mengurangi query DB berulang dari server actions yang dipanggil di `useEffect` (action = POST, sehingga tidak memakai Data Cache/Router Cache Next.js secara otomatis).

| Lapis | Implementasi | Cakupan |
|-------|--------------|---------|
| L1 | React `cache()` | Dedup per-request untuk read murni, mis. `getCustomerMenuData` yang dipanggil SSR + effect pada request yang sama. |
| L2 | `unstable_cache` (`src/lib/cache.ts`) | Cache lintas-request per-instance; key memuat versi domain. |
| L3 | Upstash Redis (`@upstash/redis`, opsional) | Cache bersama lintas-instance/cold start; aktif bila `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` diisi. Tanpa env, fail-open ke L2/DB. |

- Key: `pringmoni:cache:<domain>:v<versi>:<key>`.
- Invalidasi: `bumpVersi(domain)` menaikkan `pringmoni:cache:ver:<domain>` di Redis + memo lokal 5 detik; key lama otomatis tidak terpakai. Data volatil juga memakai TTL pendek.
- Domain turunan: `pesanan`/`menu`/`kategori`/`meja`/`users` ikut `laporan`; `menu`/`meja` ikut `dashboard`; `users` ikut `logs`/`shift`/`reservasi`/`pesanan`; `voucher` ikut `reservasi`; `tipeMeja` ikut `pesanan`.
- Status L3: teruji runtime dengan Upstash asli (`PING`/`PONG`, `SET`/`GET`/`DEL`); invalidasi lintas klien lolos. Test unit: `src/test/unit/lib/cache.test.ts`.
- Auth selalu di luar cache: `auth()`/`cookies()` dicek dulu, lalu argumen (`role`, filter, token) masuk key.
- Domain yang di-cache: `menu`, `kategori`, `tag`, `voucher`, `pesanan`, `dashboard`, `kasir` (domain `pesanan`), `users`, `meja`, `tipeMeja`, `stok`, `logs`, `shift`, `reservasi`, `laporan`, `pengaturan`.
- Sengaja tidak di-cache: validasi voucher, lookup meja by token, ketersediaan meja pindah, info pembayaran, shift aktif/kas keluar/sisa pesanan, notifikasi yang memanggil sweep, dan data reservasi customer (akurasi/privasi/side-effect).
- Catatan: `Date` yang masuk cache terserialisasi menjadi string; konsumen yang memakai field Date harus menerima `Date | string` atau memformat ulang.

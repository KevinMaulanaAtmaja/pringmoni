# Rencana UI/UX Uniformity + Unslop — Dashboard Owner/Kasir/Waiter & Ikon Kategori "Semua"

> Status: **DRAFT v2 — riset + keputusan selesai, BELUM dieksekusi** (hanya install skill `unslop` & rapikan ikon "Semua" yang sudah dilakukan).
> Dibuat: 2026-12-08. Diperbarui: 2026-12-08 (tambah Pengaturan owner, animasi, keputusan konfirmasi).
> Lingkup: halaman dashboard role OWNER / CASHIER (kasir) / WAITER, seluruh `loading.tsx` (skeleton page), ikon kategori "Semua" (resto + kafe), halaman Pengaturan owner, dan animasi ringan customer + semua role.

---

## 0. Ringkasan & Batasan Sesi Ini

Yang **sudah** dilakukan pada sesi riset ini:

1. **Install skill `unslop`** dari <https://github.com/heydamir/unslop> ke `.opencode/skill/unslop/` (format skill standar: `SKILL.md` + `references/` + `scripts/`). Skill ini dipakai untuk audit & redline UI pada fase eksekusi.
2. **Riset** kode dashboard (owner/kasir/waiter) + seluruh `loading.tsx` + rendering pill kategori customer. Tidak ada kode produksi yang diubah.

Yang **belum** dilakukan (menunggu persetujuan):
- Semua perbaikan UI/UX, penyamaan skeleton, perbaikan ikon kategori. Dokumen ini hanya rencana.

> **Catatan working tree**: saat riset, ada perubahan **belum ter-commit** pada `src/app/(customer)/[tokenMeja]/page.tsx` dan `src/lib/kategori-icon.ts` yang sudah memberi ikon `LayoutGrid` untuk kategori "Semua" (resto + kafe). Perubahan ini **sudah ada** (bukan dibuat sesi ini) dan menjadi bagian Bagian A.
>
> **Sudah dirapikan pada sesi ini**: indentasi `const Icon = getKategoriIcon(...)` diperbaiki (page.tsx ~717) dan pengecekan `Icon && ...` yang redundan dihapus karena `getKategoriIcon` selalu mengembalikan ikon (fallback `Utensils`).

---

## 1. Tujuan

1. **Ikon kategori "Semua"** tampil konsisten di tab **resto** maupun **kafe** pada menu customer, dan representatif (bukan kosong).
2. **UI/UX owner, kasir, waiter** diseragamkan: judul halaman, container, spacing, warna semantic token, komponen `shadcn/ui` (Card/Table/Button/Tabs) — bukan hand-rolled `div bg-white border`.
3. **Skeleton page (`loading.tsx`) seragam & konsisten** dengan halaman aslinya dan memakai komponen template `shadcn/ui` yang sudah terpasang (`Card`, `Skeleton`, `Table`), bukan ukuran/rounded/кольor acak.
4. **Meminimalkan UI slop** memakai skill `unslop` (audit dulu, lalu redline pass: spacing → color → icons → copy → type → layout → details).

---

## 2. Metode Riset

- Membaca dokumen startup: `AGENTS.md`, `.opencode/DESIGN.md`, `.opencode/CONVENTIONS.md`, `.opencode/plan/SKELETON_PLAN.md`.
- Membaca langsung: `src/components/layout/Sidebar.tsx`, `DashboardClient.tsx`, `Header.tsx`; `src/components/ui/page-skeleton.tsx`, `card.tsx`; `src/components/dashboard/StatGrid.tsx`, `StatCard.tsx`, `menu-tabs.tsx`, `menu-management.tsx` (potongan); page wrapper + client halaman dashboard; seluruh `src/app/dashboard/**/loading.tsx`.
- Query peran & akses: `src/proxy.ts` (`roleRouteAccess`).
- Menghitung kolom tabel asli vs skeleton (`<TableHead` count).

Referensi cepat role → route (dari `src/proxy.ts`):

| Route | owner | cashier | waiter | kitchen | gudang |
|---|---|---|---|---|---|
| `/dashboard` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/dashboard/pesanan` | ✅ | ✅ | ✅ | ✅ | – |
| `/dashboard/kasir` (+`/pesanan-baru`) | ✅ | ✅ | – | – | – |
| `/dashboard/menu` | ✅ | – | – | ✅ | – |
| `/dashboard/meja` | ✅ | ✅ | ✅ | – | – |
| `/dashboard/reservasi` | – | ✅ | – | – | – |
| `/dashboard/users` | ✅ | – | – | – | – |
| `/dashboard/laporan` | ✅ | – | – | – | – |
| `/dashboard/logging` | ✅ | – | – | – | – |
| `/dashboard/shift` | ✅ | ✅ | – | – | – |
| `/dashboard/stok-bahan` | – | – | – | – | ✅ |

**Temuan akses**: `src/app/dashboard/pengaturan/page.tsx` mengizinkan owner, tetapi route ini **tidak ada** di `roleRouteAccess` maupun menu `Sidebar.tsx` → owner tidak punya jalan navigasi ke Pengaturan. Perlu diputuskan: tambahkan ke nav owner + `roleRouteAccess`, atau sembunyikan halaman.

---

## 3. Inventaris Temuan (Slop & Inkonsistensi)

Ditandai dengan lokasi agar mudah dieksekusi.

### 3.1 Layout shell & navigasi
| # | Temuan | Lokasi |
|---|---|---|
| L1 | Sidebar pakai gradient hijau hardcoded + glow aktif `backdrop-blur`/`shadow-2xl`, bukan token `sidebar` | `Sidebar.tsx:77,119-121` |
| L2 | Logo placeholder **"IM"** (bukan brand Pringmoni) | `Sidebar.tsx:82-84`, `DashboardClient.tsx:151-153` |
| L3 | Nav **diduplikasi** penuh: `Sidebar` (desktop) vs `SidebarMobile` (drawer) → dua sumber kebenaran, beda isi | `Sidebar.tsx:36-73` vs `DashboardClient.tsx:109-145` |
| L4 | Menu mobile owner **tidak** memuat "Testing" (desktop ada); owner tidak punya "Pengaturan" di keduanya | `Sidebar.tsx:63-73`, `DashboardClient.tsx:136-145` |
| L5 | Shell pakai `bg-gray-50` hardcoded (bukan `bg-background`/`bg-muted`) | `DashboardClient.tsx:59,82` |
| L6 | Header role pakai `text-gray-500`; avatar `bg-green-100` hardcoded | `Header.tsx:12,17` |

### 3.2 Judul halaman (tidak seragam)
| Halaman | Judul saat ini | Lokasi |
|---|---|---|
| Dashboard | `text-2xl font-bold mb-6 capitalize` | `dashboard/page.tsx:49` |
| Kelola Akun | `text-lg font-bold` | `users/page.tsx:222` |
| Kelola Meja | `text-lg font-bold` | `meja/page.tsx:354` |
| Kelola Menu | `text-lg font-bold` | `menu-management.tsx:797` |
| Logging | `text-2xl font-bold` | `logging/page.tsx:147` |
| Kelola Pesanan | `text-2xl font-bold` | `pesanan/page.tsx:447` |
| Kelola Kasir | `text-2xl font-bold text-foreground` | `kasir/page.tsx:503` |
| Buat Pesanan Baru | `text-2xl font-bold` | `kasir/pesanan-baru/page.tsx:234` |
| Shift | `text-2xl font-bold text-gray-800` | `shift/page.tsx:353` |
| Kelola Reservasi | `text-2xl font-bold text-gray-800` | `reservasi/page.tsx:518` |
| Stok Bahan | `text-xl sm:text-2xl font-bold font-heading` | `stok-bahan/page.tsx:877` |

**Masalah**: ukuran beda (`text-lg` vs `text-2xl` vs `text-xl sm:text-2xl`), sebagian pakai `font-heading` sebagian tidak, sebagian hardcode `text-gray-800`/`text-foreground`. DESIGN.md: heading/Card title wajib `font-heading`.

### 3.3 Container halaman (padding/max-width tidak seragam)
| Halaman | Container |
|---|---|
| users | `p-3 space-y-2` (`users:220`) |
| meja | `p-3 space-y-2` (`meja:352`) |
| menu-management | `p-3 space-y-2` (`menu-management:795`) |
| pesanan | `max-w-6xl mx-auto space-y-6` (`pesanan:444`) |
| kasir | `w-full min-w-0 max-w-6xl mx-auto space-y-6` (`kasir:502`) |
| shift | `mx-auto w-full min-w-0 max-w-6xl space-y-6` (`shift:351`) |
| reservasi | `max-w-6xl mx-auto space-y-6 p-4` (`reservasi:515`) |
| stok-bahan | `p-2 sm:p-4 space-y-4 max-w-7xl mx-auto` (`stok-bahan:873`) |
| logging | `<div>` polos (`logging:145`) |
| pengaturan | `max-w-2xl mx-auto p-6` (`pengaturan:18`) |

**Masalah**: padding halaman berbeda-beda padahal shell sudah memberi `px-4 md:px-6`, sehingga ada double padding; max-width beda (6xl vs 7xl vs none).

### 3.4 Warna hardcoded (bukan semantic token)
- `bg-gray-50`, `bg-white`, `text-gray-400/500/600/700/800` tersebar: `users`, `logging`, `meja`, `shift`, `reservasi`, `pesanan`, `kasir`.
- Status badge warna mentah `purple/violet/amber/emerald`: `pesanan:50,57,708`, `kasir:42,55`, `logging:38`, `users:42`, `reservasi:596`.
- Tab menu aktif hardcode orange `#e78828` / `text-[#9a5a16]` + `bg-white`: `menu-tabs.tsx:22,29,36`.
- Chart/tag pakai `violet`, gradient `from-primary/10 via-emerald-50` : `LaporanClient:732-738,906`, `tag-menu-management:156`.

### 3.5 Emoji sebagai label (slop khas)
- `☕ ${kat.namaKategori}` untuk kategori cafe: `menu-management.tsx:835` dan `2437`.
- Ganti dengan ikon Lucide `Coffee` / `getKategoriIcon(...)` (sudah ada di `src/lib/kategori-icon.ts`).

### 3.6 Interaksi/tombol
- Grup filter/tab dirender sebagai deretan `<Button variant=...>` manual di banyak halaman (`pesanan:452-505`, `kasir:509-563`, `reservasi:528-539`) padahal template sudah punya `Tabs` (`ui/tabs.tsx`) dan `Select`.
- Beberapa tombol pakai `size="lg"` + `text-base px-6` lalu sesekali `size="sm"`/`h-8` → tinggi kontrol tidak konsisten.
- Loading inline di client (`pesanan:414`, `kasir:462`, `pesanan-baru:198`) menduplikasi `loading.tsx` → dua skeleton berbeda untuk halaman sama.

---

## 4. Bagian A — Ikon Kategori "Semua" (Resto & Kafe)

### 4.1 Status
- `src/lib/kategori-icon.ts`: sudah ada `LayoutGrid` di `EXTRA_CATEGORY_ICONS`, dan `suggestKategoriIcon("semua"|"all") → "LayoutGrid"`.
- `src/app/(customer)/[tokenMeja]/page.tsx`: `kategoriPill` untuk `Semua` sudah memakai `icon: "LayoutGrid"`, dan render `const Icon = getKategoriIcon(kat.nama, kat.icon)` (sebelumnya `Semua` dipaksa `null`).
- K arena pil kategori dibangun dari `activeTempat` (resto/cafe), **satu implementasi berlaku untuk kedua tempat** ✅.

### 4.2 Pekerjaan tersisa
1. ✅ ~~Rapikan indentasi baris `const Icon = getKategoriIcon(...)` di `page.tsx` (~717)~~ + hapus cek `Icon &&` redundan (selesai sesi ini).
2. Terapkan ikon yang sama konsisten di tempat lain yang menampilkan kategori:
   - `src/app/dashboard/reservasi/page.tsx`: pill `["Semua", ...]` tanpa ikon → tambahkan `getKategoriIcon` + `LayoutGrid` untuk "Semua".
   - (opsional) `src/app/dashboard/kasir/pesanan-baru/page.tsx:297` & `kasir/page.tsx:545` filter "Semua" — boleh tetap teks (bukan kategori), jangan dipaksa ikon.
3. Ganti emoji `☕` di `menu-management.tsx:835,2437` dengan komponen ikon Lucide `Coffee` (via `getKategoriIcon`).

### 4.3 Acceptance criteria (Bagian A)
- [ ] Tab `Semua` di **resto** menampilkan ikon (LayoutGrid) di samping label.
- [ ] Tab `Semua` di **kafe** menampilkan ikon yang sama.
- [ ] Tidak ada lagi emoji `☕` di dropdown kategori menu.
- [ ] `getKategoriIcon` tetap jadi satu sumber pemetaan ikon.

---

## 5. Bagian B — Audit & Perbaikan UI/UX Owner / Kasir / Waiter

### 5.1 Prinsip (dari DESIGN.md + template terpasang)
- Warna **wajib** semantic token: `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`. Hindari `bg-white`/`text-gray-*`/hex, kecuali status yang memang butuh (idealnya tetap token/`Badge`).
- Judul halaman satu pola: `text-2xl font-heading font-bold text-foreground` (komponen `PageTitle`).
- Container satu pola: wrapper dashboard sudah memberi padding; halaman **tidak** menambah `p-3`/`p-4` sendiri. Pakai `space-y-6`, `max-w` konsisten (mis. `max-w-6xl` untuk halaman form/list; `max-w-7xl` hanya untuk tabel lebar seperti stok bahan — didokumentasikan sebagai pengecualian).
- Gunakan komponen template: `Card` (`rounded-2xl bg-card ring-1 ring-foreground/10`), `Table`, `Tabs`, `Button`, `Badge`, `Select` — bukan `div bg-white rounded-lg border`.

### 5.2 Perubahan per area
1. **Shell & navigasi** (`Sidebar.tsx`, `DashboardClient.tsx`, `Header.tsx`)
   - Satu sumber `navItems` per role (ekstrak ke `src/components/layout/nav-items.ts` atau helper) → hilangkan duplikasi L3.
   - Ganti gradient/glow → token `sidebar` (`bg-sidebar text-sidebar-foreground`, aktif `bg-sidebar-accent`).
   - Brand "Pringmoni" + logo, bukan "IM".
   - Tambahkan "Pengaturan" untuk owner (dan `roleRouteAccess` di `proxy.ts`) **jika** disetujui; sinkronkan menu mobile.
   - `bg-gray-50` → `bg-background`/`bg-muted`; `text-gray-500` → `text-muted-foreground`.
2. **Header halaman**
   - Buat komponen `DashboardPageHeader` (judul + deskripsi opsional + slot aksi) dan/atau `DashboardPage` (container). Pakai di semua halaman.
   - Standarkan ukuran judul & `font-heading`.
3. **Container**
   - Hapus `p-3`/`p-4` lokal; pakai `space-y-6`.
4. **Warna & badge**
   - Ganti `bg-white`/`bg-gray-*`/`text-gray-*` dengan token.
   - Pindahkan peta warna status ke satu util (mis. `src/lib/status-badge.ts`) berbasis varian `Badge`, hindari `purple-100` dsb. tersebar.
5. **Filter/tab**
   - Implementasi `Tabs` (template) untuk grup "Pesanan Aktif/Riwayat", "Belum Bayar/Riwayat" di mana sesuai; atau minimal samakan komponen `SegmentedControl` internal yang memakai `Button` dengan tinggi seragam.
6. **Loading**
   - Hapus skeleton inline di client bila sudah ada `loading.tsx`; atau sebaliknya, satukan ke komponen bersama.

### 5.3 Acceptance criteria (Bagian B)
- [ ] Semua halaman owner/kasir/waiter memakai `DashboardPage`/header yang sama (judul `text-2xl font-heading`).
- [ ] Tidak ada `bg-gray-*`, `bg-white` (kecuali memang `bg-card`), `text-gray-*`, atau hex di file dashboard yang disentuh.
- [ ] Navbar desktop vs mobile identik isinya per role.
- [ ] Tidak ada emoji sebagai label.
- [ ] Owner bisa mencapai Pengaturan (bila diputuskan dipertahankan).
- [ ] `npm run lint -- --quiet` dan `npx tsc --noEmit` bersih.

---

### 5.4 Pengaturan Owner (halaman + navigasi) — rencana

**Kondisi sekarang**
- `src/app/dashboard/pengaturan/page.tsx`: hanya 1 setting (`reservasi_expiry_jam`), form hand-rolled (`input` + `button` polos), render kondisi owner manual, `max-w-2xl mx-auto p-6`.
- `src/app/actions/pengaturan.ts`: model key-value generik (`getPengaturan`, `setPengaturan`, `updateExpiryJam`), tabel `Pengaturan (kunci, nilai)`.
- **Tidak ada** di `roleRouteAccess` (`src/proxy.ts`) dan **tidak ada** di menu `Sidebar.tsx`/`SidebarMobile` → owner tidak bisa menemukannya lewat UI.

**Rencana UI**
1. Pakai `DashboardPage`/`DashboardPageHeader` (dari Fase 1) → judul "Pengaturan", deskripsi singkat, `max-w-3xl`.
2. Kelompokkan setting per **Card section** (pakai `Card`/`CardHeader`/`CardContent`):
   - **Reservasi**: batas konfirmasi (`reservasi_expiry_jam`) dengan `Input` + `Label` + hint (`text-muted-foreground`).
   - **Operasional** (opsional, jika disetujui): default lain yang memang sudah dipakai sistem (mis. refresh notifikasi, batas stale order) — **hanya** key yang benar-benar dibaca kode; jangan menambah setting tanpa konsumen.
3. Ganti elemen polos dengan komponen template: `Input`, `Label`, `Button` (varian primary), `Card`. Tampilkan hasil simpan lewat feedback (toast/inline) dan state disabled saat submit.
4. Validasi input di server (sudah ada di `updateExpiryJam`), plus cegah angka di luar rentang di client.
5. Akses: pertahankan saat ini sebagai **owner-only** (`auth` + role check). Tidak ada perubahan model/schema.

**Rencana navigasi**
- Tambah `{ name: "Pengaturan", icon: Settings, href: "/dashboard/pengaturan" }` ke `navItems` owner (satu sumber `nav-items.ts` hasil Fase 1) untuk desktop **dan** mobile.
- Tambah `"/dashboard/pengaturan": ["owner"]` ke `roleRouteAccess` di `src/proxy.ts`.
- (Alternatif bila user menolak) sembunyikan route dengan menghapus halaman + action, atau gabungkan setting ke halaman Laporan — **perlu keputusan** (lihat §12).

**Acceptance criteria (Pengaturan)**
- [ ] Owner melihat menu "Pengaturan" di desktop & mobile dan bisa membukanya; role lain ditolak (`proxy` + page guard).
- [ ] Form memakai `Card`/`Input`/`Label`/`Button` template, bukan elemen polos.
- [ ] Simpan menampilkan konfirmasi sukses/gagal; nilai invalid ditolak server.
- [ ] Tidak ada setting baru tanpa ada kode yang membacanya.

---

## 6. Bagian C — Skeleton Page Seragam & Konsisten

### 6.1 Temuan
1. **Bentuk tidak cocok dengan Card asli**: `page-skeleton.tsx` generic memakai `border` + `rounded-xl`; `Card` asli `rounded-2xl bg-card ring-1 ring-foreground/10`. Sebagian skeleton dashboard sudah benar (`ring-1 ring-foreground/10`), sebagian tidak.
2. **Ukuran judul tidak seragam**: `titleClassName="text-lg"` (menu, meja, users), `text-xl sm:text-2xl` (stok-bahan), default `text-2xl` (logging, laporan, pesanan, shift, kasir, testing). Harus sama dengan judul halaman asli (`text-2xl font-heading font-bold`).
3. **Jumlah kolom tabel skeleton ≠ tabel asli** (hasil hitung `<TableHead`):
   | Skeleton | Kolom skeleton | Kolom tabel asli | Lokasi |
   |---|---|---|---|
   | menu | 8 | 10 | `menu/loading.tsx` vs `menu-management.tsx` |
   | meja | 7 | 8 | `meja/loading.tsx` vs `meja/page.tsx` |
   | users | 6 | 7 | `users/loading.tsx` vs `users/page.tsx` |
   | logging | 6 | 7 | `logging/loading.tsx` vs `logging/page.tsx` |
   | stok-bahan | 8 | 14 | `stok-bahan/loading.tsx` vs `stok-bahan/page.tsx` |
   | shift | 5 | 5 | ✅ |
   > Catatan: angka `<TableHead` bisa mencakup tabel di dialog; saat eksekusi hitung ulang **tabel utama** saja lalu samakan.
4. **Container skeleton ≠ container asli**: mis. `meja/users/menu` skeleton tanpa `p-3`/`max-w` yang dipakai halaman; `pesanan` skeleton `max-w-6xl` sudah sesuai.
5. **Duplikasi skeleton** antara `loading.tsx` dan loading inline di client.

### 6.2 Rencana perbaikan
1. Refactor `page-skeleton.tsx` agar komponen visual memakai **Card shape**: `rounded-2xl bg-card ring-1 ring-foreground/10` (atau render `Card`/`CardHeader`/`CardContent` bila praktis), sehingga skeleton = bayangan halaman asli.
2. Tambah `DashboardPageSkeleton` yang meniru header + container standar (setelah Bagian B punya `DashboardPage`), supaya `loading.tsx` semua memakai shell identik.
3. Samakan `titleClassName` default ke judul halaman (hapus override `text-lg`/`text-xl`). `PageTitle` skeleton memakai `text-2xl font-heading font-bold`.
4. Perbaiki jumlah kolom tiap `TableSkeleton` sesuai tabel utama asli (menu, meja, users, logging, stok-bahan).
5. Samakan perilaku skeleton untuk judul dinamis: judul tetap teks (bukan bar) sesuai keputusan `SKELETON_PLAN.md`.
6. Hapus skeleton inline di `pesanan/page.tsx`, `kasir/page.tsx`, `kasir/pesanan-baru/page.tsx` bila `loading.tsx` sudah menutup; atau ekstrak ke komponen bersama.

### 6.3 Acceptance criteria (Bagian C)
- [ ] Semua `loading.tsx` dashboard memakai container & radius & ring Card yang sama dengan halaman asli.
- [ ] Semua judul skeleton = `text-2xl font-heading font-bold`, teks asli (bukan bar), sama dengan judul halaman.
- [ ] Jumlah kolom `TableSkeleton` = jumlah kolom tabel utama asli.
- [ ] Tidak ada dua definisi skeleton berbeda untuk satu halaman.

---

## 7. Bagian D — Skill `unslop`

- **Lokasi install**: `.opencode/skill/unslop/` (dari `skills/unslop` repo upstream).
- **Cara pakai**: setelah eksekusi dimulai, muat skill lalu jalankan alur `unslop`: **audit → tentukan arah (direction) → redline pass** dengan urutan *spacing → color → icons → copy → type → layout → details → visuals → motion*.
- **Aturan khusus proyek**:
  - Jangan redesign total; pertahankan fitur, konten, dan alur.
  - Arah visual diambil dari brand Pringmoni (hijau emerald, resto + kafe, hangat) — bukan estetika generik.
  - Chrome dibuat tenang (semantic token), kekayaan visual ditaruh di 1–2 momen (mis. angka statistik / chart), sesuai DESIGN.md.
  - Jalankan audit lebih dulu dan tulis temuannya sebelum menyentuh kode (sudah sebagian tercatat di Bagian 3 dokumen ini).

---

## 7.1 Bagian E — Animasi Ringan tapi Halus (Customer + Semua Role)

> Prinsip: **CSS-first, tanpa library JS berat.** Jangan menambah `framer-motion`/GSAP. Manfaatkan `tw-animate-css` (sudah terpasang, dipakai komponen shadcn) + `transition-*` Tailwind + keyframes `cafe-*` yang sudah ada. Hanya animasi `transform` & `opacity` (GPU-friendly), durasi pendek, dan **selalu** di balik `motion-safe:` agar `prefers-reduced-motion` dihormati.

### 7.1.1 Baseline yang sudah ada (jangan dirombak, cukup diseragamkan)
- Komponen shadcn sudah beranimasi sendiri via `data-open`/`data-closed` + `animate-in`/`animate-out` (`fade-in-0`, `zoom-in-95`, `slide-in-from-*`): `dialog.tsx`, `sheet.tsx`, `dropdown-menu.tsx`, `select.tsx`, `tabs.tsx`. **Jangan menimpa** animasi bawaan ini.
- `Skeleton` → `animate-pulse`; loader → `animate-spin`.
- Customer `cafe-spotlight.tsx` → `animate-cafe-float/steam/shimmer/pop/pulse-ring` (`globals.css:142-227`) + guard reduced-motion.
- `KasirOrderNotifications` → `animate-in fade-in slide-in-from-top duration-200`.
- Discount/tag/hero pakai gradient + infinite animation → dikurangi saat unslop (lihat §3).

### 7.1.2 Aturan animasi (dipakai semua halaman)
| Aspek | Aturan |
|---|---|
| Properti | Hanya `transform` + `opacity`. Hindari animasi `width/height/top/left` (kecuali collapse sidebar yang sudah ada, turunkan durasi). |
| Durasi | Mikro-interaksi 120–180ms; enter konten 200–300ms; overlay mengikuti shadcn (≤300ms). |
| Easing | Enter `ease-out`, exit `ease-in`; hindari bounce berlebihan. |
| Stagger | Maksimal 6 item berurutan, delay 30–60ms; jangan stagger pada list panjang (>20 baris). |
| Infinite | Hanya untuk dekorasi kecil (steam/shimmer cafe) dan **wajib** `motion-safe:`; status/skeleton pakai `animate-pulse` bawaan. |
| Aksesibilitas | Semua animasi non-esensial di balik `motion-safe:`; fokus keyboard tidak dianimasikan; tidak ada animasi yang menahan interaksi. |
| Konsistensi | Pakai utility hasil token (`animate-in fade-in-0 slide-in-from-bottom-1 duration-300`) atau kelas baru `.animate-enter` (lihat 7.1.4), bukan campuran ad-hoc. |

### 7.1.3 Rencana per area

**Customer**
- Masuk halaman/section menu: `motion-safe:animate-in fade-in-0 slide-in-from-bottom-1 duration-300` sekali saat mount.
- Grid menu: crossfade ringan saat filter/kategori berubah (opacity), **bukan** animasi per-kartu yang mahal; opsional stagger delay 40ms untuk 12 item pertama.
- Pill kategori (termasuk "Semua"): transisi `background-color/color/border` 150ms (sudah near); ikon tidak beranimasi.
- Tambah ke keranjang: feedback singkat `zoom-in-95`/`cafe-pop` pada badge/panel (200ms), angka pakai `tabular-nums` agar tidak menggeser layout; **hindari** pulse infinite.
- Hover kartu menu (desktop): `md:transition-transform md:duration-200 md:hover:-translate-y-0.5` + `transition-opacity` gambar.
- Sheet keranjang/checkout/pembayaran: andalkan animasi shadcn Sheet/Dialog; jangan tambah wrapper animasi.
- Cafe spotlight: pertahankan `cafe-*`, cukup batasi jumlah elemen infinite dan pastikan guard reduced-motion.
- Voice order listening: `animate-pulse` hanya saat `listening` (sudah).

**Dashboard (owner / kasir / waiter / kitchen / gudang)**
- Transisi konten halaman: `motion-safe:animate-in fade-in-0 duration-200` di wrapper `DashboardPage` (Fase 1) — sekali per mount, ringan.
- Stat card / grid: stagger `fade-in slide-in-from-bottom-1` maks 4–6 kartu (delay 40ms).
- Tabel: **tidak** animasi per-baris; cukup `transition-colors` hover (sudah) + crossfade skeleton→konten.
- Notifikasi realtime (Pusher): kartu/ toast masuk `animate-in fade-in slide-in-from-top-2 duration-200`, keluar `animate-out fade-out slide-out-to-top-2`; highlight ring baru pakai `transition-colors` 1s (bukan glow).
- Dialog konfirmasi/pembayaran: pakai bawaan shadcn; jangan override `duration`/`zoom`.
- Tombol: `active:translate-y-px` sudah ada di `Button`; tambah `transition-colors` (kebanyakan sudah).
- Chart (recharts): `isAnimationActive` + `animationDuration={300-400}`; matikan untuk dataset besar.
- Collapse sidebar: pertahankan `transition-all` yang ada tetapi targetkan `transition-[margin] duration-200` agar lebih halus; jangan animasi `width` sidebar itu sendiri bila bisa.

### 7.1.4 Implementasi (tanpa dependency baru)
- Tambah sedikit utilitas di `globals.css` `@layer utilities`:
  - `.animate-enter` → `fade-in` + `translateY(4px)`→0, 300ms ease-out.
  - `.animate-enter-fast` → 180ms.
  - `.stagger-1`…`.stagger-6` → `animation-delay` 40–240ms.
  - Semua dibungkus `@media (prefers-reduced-motion: reduce) { animation: none !important }` (pola sama seperti `cafe-*`).
- Alternatif: gunakan kombinasi utility `tw-animate-css` langsung (`animate-in fade-in-0 slide-in-from-bottom-1`) tanpa kelas baru — pilih salah satu agar konsisten.
- **Tidak** membuat komponen animasi pembungkus yang menimpa transisi shadcn.

### 7.1.5 Acceptance criteria (Bagian E)
- [ ] Tidak ada library animasi JS baru; bundle tidak bertambah.
- [ ] Semua animasi non-esensial hilang saat `prefers-reduced-motion: reduce`.
- [ ] Animasi hanya `transform`/`opacity`, durasi ≤ 400ms untuk UI, stagger maks 6 item.
- [ ] Dialog/sheet/select/dropdown tetap memakai animasi shadcn bawaan.
- [ ] Tidak ada animasi infinite pada konten data (hanya dekorasi cafe/skeleton).
- [ ] Tidak ada layout shift saat badge keranjang/notifikasi berubah.

### 7.1.6 Catatan pemakaian komponen shadcn (ditegaskan)
Untuk semua perbaikan UI/UX (Bagian B & C) **wajib memakai komponen shadcn yang sudah dipilih stylenya** di `src/components/ui/` (`Button`, `Card`, `Input`, `Label`, `Select`, `Tabs`, `Table`, `Badge`, `Dialog`, `Sheet`, `Skeleton`, `Switch`, `Checkbox`) — termasuk varian & ukurannya. Dilarang membuat ulang komponen setara dengan `div`/`button`/`input` polos, dan dilarang menimpa gaya/animasi bawaan komponen tersebut.

---

## 8. Rencana Eksekusi (bertahap, belum dijalankan)

> Urutan sengaja: fondasi dulu (shell + komponen pembagi), baru halaman, lalu skeleton, lalu polish unslop. Setiap fase harus lolos `npm run lint -- --quiet` + `npx tsc --noEmit`.

### Fase 0 — Persiapan (tanpa ubah UI)
- [ ] Konfirmasi ke user: (a) pertahankan halaman Pengaturan + tambah nav? (b) apakah max-width standar `max-w-6xl` dengan pengecualian `max-w-7xl` untuk stok bahan disetujui?
- [ ] Rapikan sisa perubahan "Semua" icon (indentasi) dan commit terpisah.

### Fase 1 — Fondasi komponen bersama
- [ ] `src/components/layout/nav-items.ts` → satu sumber menu per role (dipakai `Sidebar` + `SidebarMobile`).
- [ ] `DashboardPage` + `DashboardPageHeader` di `src/components/ui/` (container + judul standar).
- [ ] Util `status-badge` untuk warna status.
- [ ] Refactor `Sidebar.tsx` (token sidebar, brand Pringmoni, hapus gradient/glow) & `Header.tsx` (token).

### Fase 2 — Halaman owner
- [ ] `dashboard/page.tsx`, `users`, `meja`, `menu` (+`menu-management`), `logging`, `laporan`, `shift`, `testing` → pakai `DashboardPage` + token + `Card`/`Table`/`Tabs`.
- [ ] **Pengaturan**: refactor `pengaturan/page.tsx` ke `Card`/`Input`/`Label`/`Button`, tambah nav owner + `roleRouteAccess` (lihat §5.4).
- [ ] Hilangkan emoji `☕`; pakai `getKategoriIcon`.

### Fase 3 — Halaman kasir
- [ ] `kasir/page.tsx`, `kasir/pesanan-baru/page.tsx`, `kasir/pesanan-baru/[id]`, `reservasi`, `shift` (bagian kasir) → header/container/token; tab via `Tabs`.
- [ ] Hapus skeleton inline ganda.

### Fase 4 — Halaman waiter
- [ ] `dashboard` (kondisi waiter), `pesanan`, `meja` → pastikan tampilan tanpa elemen owner-only, header/container konsisten.

### Fase 5 — Skeleton page
- [ ] Refactor `page-skeleton.tsx` (Card shape + `DashboardPageSkeleton`).
- [ ] Update semua `loading.tsx`: judul seragam, kolom tabel benar, container benar.
- [ ] Hapus duplikasi skeleton inline.

### Fase 6 — Animasi ringan (customer + semua role)
- [ ] Tambah utilitas `.animate-enter`/`.animate-enter-fast`/`.stagger-*` di `globals.css` + guard reduced-motion (lihat §7.1.4).
- [ ] Customer: transisi masuk section menu, crossfade grid saat filter, feedback tambah keranjang, hover kartu (desktop) — tanpa animasi infinite pada data.
- [ ] Dashboard: transisi konten `DashboardPage`, stagger stat card, animasi masuk/keluar notifikasi realtime, chart `animationDuration` ringan.
- [ ] Pastikan dialog/sheet/select/dropdown tetap memakai animasi shadcn bawaan (tidak ditimpa).
- [ ] Verifikasi `prefers-reduced-motion` (matikan animasi dekoratif) dan tidak ada layout shift.

### Fase 7 — Unslop pass & verifikasi
- [ ] Jalankan audit `unslop` & redline pass pada halaman utama per role (dashboard, pesanan, kasir, meja) — perbaiki sisa slop (spacing/color/icons/copy/type/motion).
- [ ] `npm run lint -- --quiet`; `npx tsc --noEmit`.
- [ ] Update `.opencode/PRD.md` / `ARCHITECTURE.md` bila route nav berubah; update `PROGRESS.md`.
- [ ] `npm run graph:update` sebelum commit (sesuai AGENTS.md).

---

## 9. Aturan Desain Ringkas (acuan eksekusi)

| Aspek | Aturan |
|---|---|
| Warna | Semantic token. `bg-background` halaman, `bg-card` kartu, `text-foreground`/`text-muted-foreground`, `border-border`, `bg-primary`. Dilarang `bg-white`, `bg-gray-*`, `text-gray-*`, hex. |
| Judul halaman | `text-2xl font-heading font-bold text-foreground`. |
| Kartu | Komponen `Card` (`rounded-2xl`, `ring-1 ring-foreground/10`), `CardHeader`/`CardContent`. |
| Radius | Ikuti token `--radius` (Card `rounded-2xl`, kontrol `rounded-lg`). |
| Kontrol | `Button`/`Select`/`Input` tinggi konsisten (`h-9` default, `h-8` compact bila satu grup). |
| Ikon | Lucide; kategori via `getKategoriIcon`. Tanpa emoji. |
| Spacing | `space-y-6` halaman, `gap-3/4` grid; wrapper shell sudah memberi padding horizontal. |
| Tipografi | Heading `font-heading`, body `font-sans`; skala sesuai DESIGN.md. |

---

## 10. Verifikasi

- `npm run lint -- --quiet` → bersih.
- `npx tsc --noEmit` → bersih.
- Cek visual (dev server dijalankan user) per role: owner, kasir, waiter; bandingkan tiap halaman & state loading.
- `npm run graph:update` sebelum commit.

---

## 11. Non-Goals / Risiko

- **Bukan** redesign total; tidak mengubah alur bisnis, server action, atau schema.
- Tidak mengubah customer flow di luar ikon kategori.
- Perubahan warna/layout bisa memengaruhi snapshot visual — lakukan per role & verifikasi bertahap.
- `SKELETON_PLAN.md` masih mencatat `npm run graph:update` gagal karena executable `graphify`; jika masih terjadi, catat di handoff.

---

## 12. Keputusan Konfirmasi

**Terkunci (jawaban user, 2026-12-08):**

| # | Topik | Keputusan |
|---|---|---|
| 1 | Pengaturan owner | **Pertahankan + tambah menu** owner + `roleRouteAccess`; refactor ke `Card`/`Input`/`Label`/`Button` (§5.4). |
| 2 | Animasi | **CSS-only & halus** (`tw-animate-css` + transition, tanpa dependency baru), hormati `prefers-reduced-motion` (§7.1). |
| 3 | Sidebar | **Emerald via token `--sidebar`** (chrome tenang, dukung dark mode), bukan gradient/glow. |
| 4 | Max-width | **`max-w-6xl`** default, pengecualian **`max-w-7xl`** khusus stok bahan. |
| 5 | Menu "Testing" | **Sembunyikan dari nav** produksi (route tetap ada), owner. |
| 6 | Komponen | Wajib memakai komponen **shadcn terpilih** di `src/components/ui/`; dilarang membuat ulang `div`/`input`/`button` polos. |
| 7 | Cakupan/eksekusi | **Belum dieksekusi** ("nanti aja"). Rencana ini menunggu perintah mulai. |

**Masih terbuka (jawab sebelum Fase 2):**
1. **Isi Pengaturan**: cukup `reservasi_expiry_jam` saja dulu, atau tambah setting lain yang benar-benar sudah dipakai kode?
2. **Transisi halaman dashboard**: aktifkan `fade-in` singkat saat pindah halaman, atau cukup hover/feedback? (default rencana: aktif, 200ms, `motion-safe`)

# PRD - Pringmoni Resto POS & Monitoring

## 1. Product Overview

**Pringmoni** adalah sistem **Resto POS & Monitoring** untuk **Restoran Pringsewu**. Dibangun sebagai proyek **Project Based Learning (PBL)**.

### Tech Stack
| Kategori | Library | Versi |
|----------|---------|-------|
| Framework | Next.js | 16.2.1 |
| UI Library | React | 19.2.4 |
| Database ORM | Prisma | 5.22.0 |
| Auth | NextAuth | 5.0.0-beta.30 |
| CSS | Tailwind CSS | v4 |
| UI Components | shadcn/ui | v4.1.1 |
| PDF | jsPDF | v4.2.1 |
| Realtime | Pusher | v5.3.3 |
| Upload | UploadThing | v7.7.4 |
| Payment | QRIS statis + tunai (verifikasi manual) | - |

## 2. Core Features

### Customer Self-Order
- Customer scan QR code di meja (token unik per meja)
- Akses halaman menu tanpa login
- Pilih menu, tambah ke keranjang, kirim pesanan
- Lihat status pesanan real-time

### Dashboard Admin
- Statistik overview (pendapatan, pesanan, grafik)
- Manajemen pesanan (lihat, proses, selesai, batalkan)
- Manajemen menu (tambah, edit, hapus, kategori, foto)
- Manajemen meja (tambah, edit, status, token QR)
- Manajemen user (tambah, edit, hapus, role)
- Laporan (filter tanggal, export PDF/Excel)
- Logging aktivitas

### Kasir System
- Pesanan baru (input manual)
- Proses pembayaran (tunai, QRIS statis) + verifikasi manual kasir
- Hitung kembalian otomatis
- Cetak struk PDF
- Riwayat transaksi

### Manajemen Stok
- **Stok harian per menu** diatur dari **Menu Management** (`menu.stokManual`) dan menjadi sumber ketersediaan di customer
- Master bahan dengan dua lokasi: **Gudang** & **Dapur** (monitoring internal)
- Restock, koreksi/limbah, dan **transfer Gudang -> Dapur**
- Riwayat pergerakan stok per bahan
- Stok bahan **tidak** menentukan tampilan customer — hanya untuk pemantauan aliran bahan internal
- Pemotongan stok dapur otomatis saat pesanan selesai berjalan bila data resep tersedia (tanpa UI rakit resep)

## 3. Product Backlog (PBI)

### Modul 1: User Management
| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-1.1 | Login & Logout (role-based) | Done |
| PBI-1.2 | CRUD User | Done |
| PBI-1.3 | CRUD Meja (token unik) | Done |
| PBI-1.4 | CRUD Menu (kategori, foto) | Done |
| PBI-1.5 | Ambil alih sesi login antar perangkat (satu konfirmasi saat login) | Done |

> Catatan PBI-1.4: Ketersediaan menu diatur lewat **stok harian** (`menu.stokManual`) di Menu Management (lihat Modul 6).
>
> Catatan PBI-1.5: Saat menekan Masuk, bila sesi akun masih aktif di perangkat
> lain (`users.last_seen_at` < 15 menit & `cookie pm_device` berbeda), tampil
> **satu dialog konfirmasi** "Ambil alih sesi?". Setelah dikonfirmasi, login
> membuat sesi baru dan menaikkan `users.session_version`; JWT lama otomatis
> ditandai `takenOver`, cookie sesinya dihapus **proxy**, dan perangkat lama
> diarahkan ke `/login?takenOver=1` yang menampilkan **dialog sekali** "Sesi
> diambil alih" (URL lalu dibersihkan agar tidak berulang saat refresh).
> Menekan **Batal** pada dialog tidak dihitung sebagai percobaan gagal — rate
> limit login hanya mencatat username/password yang salah. Sumber:
> `src/lib/sesi.ts`, `src/lib/auth.ts`, `src/app/actions/login.ts`, `src/lib/rate-limiter.ts`,
> `src/proxy.ts`.

### Modul 2: Pesanan
| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-2.1 | Buat Pesanan (QR scan / manual) | Done |
| PBI-2.2 | Kelola Item Pesanan | Done |
| PBI-2.3 | Status & Pembatalan | Done |

> Catatan PBI-2.1: Pemesanan tunduk pada validasi stok harian — menu harus `tersedia` dan `stokManual` mencukupi; jika tidak, ditolak server (lihat Modul 6). Angka sisa stok ditampilkan sebagai pill **Sisa N** di sebelah harga pada kartu menu dan **Sisa N porsi** di detail menu; menu dengan stok 0 tetap muncul dengan label **Habis** / **Sisa 0** agar jelas, bukan menghilang dari daftar. Tampilan **Habis** memakai state netral (bukan error merah) dengan badge berikon, keterangan "Stok habis", dan tombol detail **Lihat menu lain** agar customer bisa langsung memilih menu lain.
>
> Catatan UX menu dine-in: filter (cari + mikrofon + tab Resto/Cafe + kategori) kini berupa kartu sticky di bawah header yang **selalu tampil**, dengan versi ringkas (search `h-9` di HP; tab Resto/Cafe dan kategori satu baris scroll di semua breakpoint, grup Resto/Cafe punya wadah berborder + pemisah vertikal yang jelas di HP dengan jarak internal tetap sama seperti kategori biasa) agar tidak banyak memakan ruang. Nomor meja ada di header; jumlah item, voucher, dan total hanya tampil di panel keranjang `xl` / sheet keranjang mobile — bukan di bar search. Mobile/tablet memakai bar keranjang ringkas di bawah berisi foto menu bulat (maks 3 + `+N`), ringkasan item/total, dan ikon keranjang yang membuka keranjang samping. Header responsif (brand, badge meja, ikon keranjang); kartu voucher di halaman menu dihapus — voucher dipilih/dilepas dari panel/sheet keranjang; peringatan "Meja Sedang Digunakan" hanya muncul saat meja benar-benar punya pesanan aktif. Tombol mic bersifat opsional dan kini tampil sebagai ikon ber-ring primary yang jelas (tanpa label teks), dengan penjelasan kuota AI terbatas di sheet; hasil hanya bisa diulang lewat **Cari lagi**.
 Rencana & detail: `.opencode/plan/DINE_IN_UX_PLAN.md`.
>
> Catatan varian suhu: pilihan **Panas / Dingin** hanya muncul untuk kategori yang mengaktifkan `pilihanSuhu`. Varian ikut tersimpan di `DetailPesanan.catatanItem` sebagai tag `[Varian: ...]`, ditampilkan sebagai badge di keranjang, checkout, detail pesanan customer/dashboard, kasir, dan struk (copy pelanggan + kitchen) tanpa menampilkan tag mentah.

### Modul 3: Pembayaran
| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-3.1 | Hitung Total (subtotal, pajak) | Done |
| PBI-3.2 | Pembayaran (tunai/QRIS/transfer) | Done |
| PBI-3.3 | Struk & Riwayat | Done |

> Catatan PBI-3.3: Baris struk customer (copy pelanggan) diurutkan **Subtotal → Diskon → Total → Tunai → Kembalian**. `Subtotal` = `total_harga + diskon_voucher` (karena `total_harga` di DB sudah setelah diskon), `Diskon` hanya tampil bila > 0, label `Tunai` dipakai untuk metode tunai (`Dibayar` untuk QRIS/transfer), dan `Kembalian` tetap tampil walau Rp 0 untuk pembayaran tunai pas. Nama menu panjang dipotong dengan akhiran `..`. Sumber: `src/lib/print-struk.ts`.

### Modul 4: Sistem
| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-4.1 | Logging Activity | Done |

### Modul 5: Laporan & Analitik
| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-5.1 | Laporan (harian/bulanan) | Done |
| PBI-5.2 | Analitik (menu terlaris) | Done |

### Modul 6: Stok Bahan & Stok Harian
*Gabungan eks Modul 6–8. Detail user story & spesifikasi teknis menyusul.*

| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-6.1 | CRUD Bahan + klasifikasi lokasi (Gudang/Dapur) | Done |
| PBI-6.2 | Restock, koreksi/limbah, transfer Gudang → Dapur | Done |
| PBI-6.3 | Riwayat pergerakan stok per bahan | Done |
| PBI-6.4 | ~~Rakit resep menu (BOM)~~ — dihapus dari UI; data resep lama tetap dipakai untuk pemotongan stok internal bila ada | Dihapus |
| PBI-6.5 | Stok harian per menu diatur dari Menu Management | Done |
| PBI-6.6 | Gate pemesanan berdasarkan stok harian + pemotongan stok harian otomatis | Done |
| PBI-6.7 | Tampilkan sisa porsi di menu customer (pill **Sisa N** di samping harga & di detail) + status "Stok Habis" | Done |

> Catatan Modul 6: ketersediaan menu untuk customer sepenuhnya mengacu pada **stok harian (`menu.stokManual`)** di Menu Management. Stok bahan (Gudang/Dapur) adalah monitoring internal dan tidak memengaruhi tampilan customer. UI "Rakit Resep" dihapus bersama route `/dashboard/resep`.
>
> Catatan akses stok bahan: halaman `/dashboard/stok-bahan` dan seluruh action `stok-bahan.ts` hanya untuk role **GUDANG**. **OWNER tidak punya akses** (menu sidebar disembunyikan, route diblokir proxy, action menolak). Role GUDANG hanya melihat Dashboard + Stok Bahan; notifikasi "stok menipis/habis" hanya untuk GUDANG.

### Modul 7: Reservasi & Operasional Meja
*Fitur prioritas. Detail user story & spesifikasi menyusul.*

| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-7.1 | Reservasi pesanan (offline) | Done |
| PBI-7.2 | Ganti meja (pindah pesanan antar meja) | Done |
| PBI-7.3 | Pergantian shift kasir | Done |
| PBI-7.4 | Auto-kosongkan meja + pesanan (pesanan selesai / pesanan lama dibayar) | Done |
| PBI-7.5 | Refund + bukti foto | Done |

> Catatan PBI-7.1: Reservasi offline dikelola dari `/dashboard/reservasi` **hanya oleh CASHIER** (owner/waiter tidak punya akses). Meja di-hold dengan status `dipesan` tanpa memotong stok. Konfirmasi kedatangan membuat pesanan dan memotong `menu.stokManual` dalam satu transaksi. Reservasi yang melewati `batasKonfirmasi` otomatis menjadi `expired` dan meja dikembalikan ke `kosong`. Detail teknis: `.opencode/plan/RESERVASI_PLAN.md` dan `.opencode/RESERVASI_IMPLEMENTATION.md`.
>
> Catatan penandaan meja: `/dashboard/meja` menampilkan tanda/status pada meja ber-token QR — badge mark di kolom QR (`Dipesan`/`Terpakai`) saat status bukan `kosong`, serta dialog QR menampilkan badge status dan frame berwarna (hijau `kosong` → merah `terpakai` / amber `dipesan`). Server action `getMeja` kini mengembalikan `reservasiAktif` terbaru per meja.
>
> Catatan UI tipe meja: istilah "kriteria" di UI `/dashboard/meja` disederhanakan menjadi **Tipe Meja**. Pengelolaan tipe cukup nama (mis. Kursi, Lesehan, Camping) + dua checkbox mutual eksklusif: **"1 meja 1 customer"** (otomatis tercentang untuk tipe baru) atau **"Bebas"** (pool Meja Bebas, hanya 1 tipe aktif — validasi tetap di server). Token & prefix nomor tetap dibuat otomatis oleh server tanpa ditampilkan sebagai penjelasan panjang di UI. Filter & kolom tabel digabung jadi satu "Tipe" (dengan opsi "Tanpa tipe").
>
> Catatan tampilan meja/reservasi: label mode tipe ("1 customer", "Bebas", "Meja QR", "Bersamaan") sengaja **tidak ditampilkan** di tabel `/dashboard/meja` maupun pilihan meja form reservasi customer — cukup nama tipe. Mode tetap diatur di dialog Kelola Tipe dan dipakai server; tombol pilih meja otomatis diberi label "Resto pilihkan meja".
>
> Catatan rename schema: model **`KriteriaMeja` → `TipeMeja`** (tabel `kriteria_meja` → `tipe_meja`, kolom `nama_kriteria`/`token_kriteria` → `nama_tipe`/`token_tipe`, FK `meja.kriteria_meja_id` → `meja.tipe_meja_id`, enum log `MANAGE_KRITERIA_MEJA` → `MANAGE_TIPE_MEJA`) lewat migration `20261124000000_ganti_kriteria_ke_tipe`. Migration yang sama men-seed tipe bawaan **Kursi (K), Lesehan (L), Camping (C)** — semua `khususSatuCustomer = true` — di samping tipe **"Meja Bebas"** (pool, `modeBebas`). Tipe bawaan lama **"Meja Khusus 1 Customer"** (seed migration `20261120000001`) dihapus kembali oleh migration `20261124000001_hapus_tipe_meja_khusus_1_customer` karena digantikan tipe Kursi/Lesehan/Camping. Server action pindah ke `src/app/actions/tipe-meja.ts` (dulu `kriteria-meja.ts`).
>
> Catatan alias token tipe: **hanya tipe Bebas** yang boleh punya alias token (`tokenTipeAlias`, migration `20261124000002_alias_token_tipe_bebas`, unik, nullable). Token asli (`tokenTipe`) dibuat otomatis saat pertama buat dan **tidak pernah berubah/terhapus** — alias hanya pengganti tampilan & matching (mis. `BEBAS12`). Alur: UI edit tipe → input "Alias token" muncul saat checkbox Bebas dicentang → server memvalidasi format (2–24 karakter, `A-Z0-9-_`), unik antar tipe, dan tidak sama dengan token asli mana pun. Reservasi customer mencocokkan pool Bebas dengan `OR: [tokenTipe, tokenTipeAlias]`, lalu menampilkan/mengirim token efektif (alias jika ada, kalau tidak token asli). Form tipe baru default nama "Kursi"; tidak ada tipe yang dihapus saat perubahan ini.
>
> Jadwal reservasi saat ini **tetap** (belum dapat diatur owner): jam buka 13:00, kedatangan terakhir 20:30, jam tutup 21:00, slot tiap 30 menit, maksimal 7 hari ke depan. `batasKonfirmasi` DP dihitung dari waktu kedatangan + expiry (default 3 jam) tetapi **di-cap pada jam tutup 21:00** hari yang sama. Rencana pengaturan jam oleh owner ada di `.opencode/plan/RESERVASI_PLAN.md` §8 (status: rencana, belum diimplementasi).
>
> Reservasi customer memakai **link umum** `/reservasi/PRINGSEWU26` (kode akses publik di `src/lib/reservasi-akses.ts`, bukan token meja). Customer memilih sendiri meja yang masih kosong — termasuk meja yang belum punya QR — lalu server memvalidasi ulang status meja secara transaksional. Rentang tanggal = hari ini s/d H+7 (**8 tanggal**, dihitung ulang saat melewati tengah malam). Pemilih bulan/tahun manual dihapus; cukup chip tanggal. Link lama per meja (`/reservasi/<tokenMeja>`) tidak dipakai lagi.
>
> Tampilan **Reservasi Berhasil** dipisah dari form ke halaman `/reservasi/<kodeAkses>/cek`. Setelah reservasi dibuat, customer diarahkan ke halaman ini dan detailnya diambil dari `sessionStorage` (`src/lib/reservasi-hasil.ts`). Untuk melihat reservasi lagi (mis. di perangkat lain), halaman ini memakai **popup** "Cek Reservasi" — input kode reservasi + nomor HP via `cekStatusReservasi` — bukan halaman cek status tersendiri. Tombol kembali memunculkan dialog peringatan ("kode tidak akan tampil lagi") lalu mengarahkan ke form reservasi. Route lama `/reservasi/status` kini hanya **redirect** ke halaman cek.
>
> Semua meja dengan status `kosong` ditampilkan di form customer, baik yang punya QR maupun **Tanpa QR**; ringkasan jumlah keduanya ditampilkan di atas pilihan meja. Reservasi yang sudah lewat `batasKonfirmasi` tidak lagi mengunci meja: yang masih `menunggu_kedatangan` menjadi `expired`, yang sudah `dikonfirmasi` tetapi tidak datang menjadi `no_show` (kecuali sudah memiliki pesanan). Filter aktif di customer/owner/dashboard reservasi juga memakai `batasKonfirmasi >= sekarang`, sehingga meja kosong tidak tersembunyi oleh reservasi lama.
>
> Halaman reservasi customer juga menyediakan: tombol **Unduh QRIS** pada langkah bayar DP (menyimpan gambar QRIS statis ke perangkat), opsi **Meja Bebas** yang bisa dipilih (sistem otomatis memilih meja kosong paling pas, termasuk meja Tanpa QR; grup yang lebih besar dari kapasitas satu meja tetap bisa — resto menggabungkan meja, dan server melewati cek kapasitas untuk mode ini), serta pratinjau keranjang pre-order berupa **panel melayang di kanan** pada desktop (maks 5 item + tombol lihat menu lain, tiap item bisa ditambah/dikurangi langsung) dan sheet bawah pada mobile (maks 5 item + tombol lihat menu lain).
>
> Catatan PBI-7.5: Kasir mengajukan refund (wajib minimal 1 bukti foto, batas **3 hari sejak `createdAt`**). Pengajuan ditandai `pending` (`[PENDING]` pada `pesanan.refundCatatan`, `refundedAt = null`) dan **menunggu persetujuan owner**. Setelah disetujui, status menjadi `refund` & dana dianggap dikembalikan; jika ditolak, catatan disimpan `[DITOLAK]` dan status pembayaran tetap lunas. Di halaman Pesanan (Pesanan Aktif & Riwayat), tombol refund hanya muncul untuk pesanan `berhasil`, bukan pending, dan dibatasi 3 hari; di halaman Kasir, refund hanya dapat diakses dari detail pesanan aktif, bukan dari tabel Riwayat. Tab Pesanan Aktif hanya menampilkan pesanan 24 jam terakhir. Sumber: `src/app/actions/refund.ts`, `src/lib/refund.ts`, `src/components/pesanan/refund-approval-card.tsx`.
>
> Catatan PBI-7.4: Meja otomatis dikosongkan saat pesanan selesai, dibatalkan, atau pesanan kedaluwarsa (tidak dibayar 60 menit). Selain itu tersedia tombol "Kosongkan Meja" manual untuk OWNER, CASHIER, dan WAITER (pesanan yang belum dibayar ikut dibatalkan). Ditambah lagi, saat lewat tengah malam (00:00) sisa pesanan aktif yang belum dibayar ikut dibatalkan otomatis oleh `getNotifikasiTerlambat()` — lihat PBI-8.4.
>
> Catatan PBI-7.3 (pembagian hak akses shift):
> - **CASHIER** — hanya boleh **buka/tutup shift sendiri** dan **melihat riwayat shift sendiri** (read-only). Tidak bisa mengatur jadwal shift maupun melihat/mengubah shift kasir lain.
> - **OWNER** — configuring jadwal shift (tambah/edit/hapus slot) + monitoring seluruh riwayat shift (read-only, termasuk filter per kasir). Tidak membuka/menutup shift kasir.
> - **WAITER** — **tidak punya akses shift sama sekali** (menu disembunyikan, route `/dashboard/shift` diblokir proxy, aksi shift menolak role ini). Alasan: shift melacak uang awal/akhir kas (drawer) yang dipegang kasir.
> - Jadwal per kasir, atur jadwal, & riwayat shift berada di satu halaman `/dashboard/shift` memakai **tab**. Menu sidebar owner: "Shift" (mobile & desktop) — sebelumnya ada link `/dashboard/jadwal-shift` yang **404**.
> - Tampilan shift (`2026-11-30`, revisi feedback; diperbarui `2026-12-27`): owner melihat 3 tab di `/dashboard/shift`: **Riwayat shift** (default, pantau seluruh shift kasir + filter per kasir/periode), **Jadwal per kasir** (penempatan kasir ke slot waktu shift + mode transaksi), dan **Atur jadwal** (tambah/edit/hapus jam slot shift). Kasir yang membuka menu Shift (`/dashboard/shift`) melihat halaman **Riwayat Shift** saja tanpa tab (hanya riwayat miliknya, dibatasi juga di `getRiwayatShift`); kasir tetap buka/tutup shift lewat panel di `/dashboard/kasir`. Role untuk render halaman kasir/owner diambil dari `useUserRole()` (role server dari `DashboardLayout`), bukan cache `useSession()` yang bisa tertinggal setelah login/logout server action. Dialog menggantikan `alert`/`confirm`/`prompt`; riwayat memakai satu daftar kartu responsif dengan ringkasan 4 angka, status berikon/teks, dan label tombol aksesibel.
> - **Jadwal & mode per kasir** (`JadwalKasir` + `Users.bisaTransaksi`, migrasi `20261225000000_tambah_jadwal_kasir` dan `20261225000001_tambah_bisa_transaksi`): lewat tab **Jadwal per kasir**, owner menempatkan kasir aktif ke waktu shift yang ditentukan dan mengatur: (1) centang **Bisa buka shift & transaksi** vs mode **cuma lihat**, dan (2) slot shift yang diizinkan untuk kasir tersebut. Aturan penempatan dua arah (non-owner): jika kasir punya minimal satu slot terpilih, kasir hanya bisa `bukaShift()` pada slot tersebut; dan jika sebuah slot punya minimal satu kasir terdaftar, hanya kasir terdaftar yang boleh membuka slot itu. Kasir/slot yang tidak diatur sama sekali tetap terbuka seperti semula. Kasir yang tidak dijadwalkan pada slot berjalan melihat tombol **Buka Shift** dinonaktifkan + pesan penjelasan. Owner tetap bisa `override` aturan slot saat membuka shift untuk kasir target, **tetapi tidak untuk kasir mode cuma lihat** (`bisaTransaksi = false`) — `requireShiftAktif()` dan `bukaShift()` menolaknya dengan `HANYA_LIHAT`. Flag `bisaTransaksi` default `true` (backward compatible). Sumber: `src/app/actions/shift.ts`, `src/app/dashboard/shift/page.tsx`, `src/lib/shift.ts`, `src/components/kasir/ShiftKasirPanel.tsx`.

### Modul 8: Notifikasi, QR & Backup
*Fitur prioritas. Detail user story & spesifikasi menyusul.*

| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-8.1 | Download & cetak QR meja | Done |
| PBI-8.2 | Notifikasi perubahan status pesanan ke customer | Done |
| PBI-8.3 | Backup data otomatis (Supabase Storage, mingguan/bulanan/tahunan) | Done |
| PBI-8.4 | Notifikasi pesanan terlambat di dashboard (lonceng + badge) | Done |

> Catatan PBI-8.1: Dialog QR di `/dashboard/meja` kini berupa **kartu meja** (brand Pringmoni, nomor meja, QR besar, instruksi scan, tipe & kapasitas). Tombol **Cetak QR** memakai `@media print` sehingga hanya kartu yang tercetak (chrome dialog, status, token, tombol, dan info reservasi disembunyikan); tombol **Unduh PNG** menyimpan QR berikut label nomor meja. Sumber: `src/app/dashboard/meja/page.tsx`, `src/app/globals.css`.
>
> Catatan PBI-8.2: Halaman pesanan customer (`/dashboard` → `(customer)/[tokenMeja]/pesanan`) memperbarui status pesanan secara real-time lewat `useOrdersRealtime` (`src/hooks/use-orders-realtime.ts`) yang mendengarkan event Pusher `new_order`, `order_updated`, `order_paid` pada channel `orders`, dengan fallback polling 30 detik. Sumber: `src/lib/pusher.ts`, `src/app/actions/pesanan.ts`.
>
> Catatan PBI-8.4: Lonceng notifikasi **selalu tampil** di header dashboard untuk
> **OWNER, CASHIER, WAITER, KITCHEN, dan GUDANG** (semua halaman dashboard). Badge menampilkan jumlah
> pesanan yang **sudah >30 menit belum ditangani** — status `menunggu` (belum di-acknowledge)
> maupun `diproses` (sudah bayar, belum diantar). Klik lonceng untuk melihat daftar
> pesanan terlambat + tautan ke detail pesanan; bunyi/voice alert baru saat ada pesanan
> terlambat **baru** terdeteksi. **Reset tiap tengah malam (00:00):** notifikasi hanya
> berlaku untuk pesanan yang dibuat **hari ini**, dan sisa pesanan yang **belum dibayar**
> otomatis dibatalkan + mejanya dikosongkan (`CANCEL_ORDER_EXPIRED`), sehingga tidak
> menggantung selamanya seperti sebelumnya. Pesanan yang **sudah dibayar** tidak
> dibatalkan otomatis (perlu refund manual) — hanya dikeluarkan dari daftar notifikasi.
> Sumber data tunggal: `src/app/actions/notifikasi.ts` → `getNotifikasiDashboard()`,
> ditampilkan lewat lonceng header (`StaleNotificationBell`). Banner terpisah di
> `/dashboard` sudah dihapus agar tidak duplikat.
>
> Catatan scope notifikasi: daftar pesanan (aktif maupun refund) hanya untuk yang dibuat **hari ini** (`createdAt >= awal hari`); pesanan lebih dari 1 hari tidak muncul di dropdown lonceng. Notifikasi stok menipis/habis hanya untuk **GUDANG**, bukan OWNER.

> Catatan PBI-8.3: backup data otomatis ke **Supabase Storage bucket privat** via `GET /api/cron/backup?type=weekly|monthly|yearly` (auth `Authorization: Bearer <CRON_SECRET>`, dijadwalkan lewat cron-job.org). Snapshot `.json.gz` berisi seluruh tabel bisnis + `Logs` per tipe: **weekly 7 hari terakhir**, **monthly 90 hari terakhir**, **yearly 365 hari terakhir**; rotasi retensi: mingguan 7, bulanan 12, tahunan 5. Membutuhkan `SUPABASE_SERVICE_ROLE_KEY` (server-side) + `SUPABASE_BACKUP_BUCKET`. Restore manual oleh dev (prosedur di `.opencode/plan/BACKUP_DATA_PLAN.md`), tanpa pengosongan DB otomatis. Sumber: `src/lib/backup.ts`, `src/app/api/cron/backup/route.ts`.

### Modul 9: Non-Fungsional & Pengujian
*Fitur prioritas. Detail user story & spesifikasi menyusul.*

| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-9.1 | Caching | Done |
| PBI-9.2 | Realtime | Done |
| PBI-9.3 | Pengujian Ramadhan (50 orang) | Todo |
| PBI-9.4 | Data uji menu (contoh: Abi Coffee) | Done |
| PBI-9.5 | Peringatan koneksi terputus via popup global (semua role & customer) | Done |

> Catatan PBI-9.5: popup **Koneksi Terputus** tampil otomatis di semua halaman saat browser offline (`online`/`offline`) maupun saat server action gagal karena jaringan. Berlaku untuk seluruh role dashboard (OWNER/CASHIER/WAITER/KITCHEN/GUDANG), customer dine-in, dan reservasi. Tombol **Coba Lagi** memuat ulang halaman; **Tutup Sementara** menyembunyikan popup (muncul lagi saat berpindah halaman selagi offline). Error tak tertangani kini memakai fallback ramah pengguna (`error.tsx` root + dashboard, `global-error.tsx`) bukan halaman error Next.js. Token meja tidak valid dan gagal memuat reservasi ditampilkan sebagai dialog, bukan kartu inline. Sumber: `src/components/layout/ConnectionGuard.tsx`, `src/lib/koneksi.ts`, `src/components/layout/KoneksiErrorFallback.tsx`.

> Catatan PBI-9.1: caching data read-heavy di server actions memakai `src/lib/cache.ts` — L1 React `cache()` untuk dedup per-request (mis. `getCustomerMenuData`), L2 `unstable_cache` lintas-request per-instance, dan L3 Upstash Redis opsional untuk lintas-instance/cold start. Invalidasi memakai versi domain (`bumpVersi`) + TTL pendek untuk data volatil; tanpa env Upstash tetap berjalan (fail-open).
>
> Catatan PBI-9.2: Realtime memakai **Pusher** (`src/lib/pusher.ts` → `triggerPusher`, `src/hooks/use-orders-realtime.ts` → `useOrdersRealtime`). Event `new_order` / `order_updated` / `order_paid` di-trigger dari server action pesanan, kasir, refund, reservasi, dan auto-cancel; dashboard (kasir, pesanan, laporan, logging, lonceng notifikasi) dan halaman pesanan customer langsung refresh saat event masuk, dengan fallback polling 30 detik bila Pusher tidak aktif.
>
> Catatan PBI-9.4: data uji menu Cafe bergaya Abi Coffee di `prisma/seed-menu.ts` (`npm run seed-menu`, UPSERT only tanpa DELETE/truncate) — 26 menu Cafe (espresso, latte, kopi susu gula aren, matcha, teh, milk tea, pastry, camilan) + 4 Paket Ramadhan, tiap item memuat `detailMenu` (bahan/rasa/karakter) dan `stokManual` untuk uji stok harian & CBF. Tema warna Cafe diperdalam ke gradasi `amber-200/100` + aksen `amber-800/900` (`src/components/customer/cafe-spotlight.tsx`, tab/pill Cafe di `(customer)/[tokenMeja]/page.tsx`, `cafe-pulse-ring` di `src/app/globals.css`).

### Modul 10: Voucher & Diskon
*Fitur prioritas. Detail user story & spesifikasi menyusul.*

| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-10.1 | Voucher: buat, edit, non-aktifkan (oleh OWNER) | Done |
| PBI-10.2 | Voucher diskon % per total pembelian | Done |
| PBI-10.3 | Voucher dengan minimal pembelian tertentu | Done |
| PBI-10.4 | Pilih voucher di panel/sheet keranjang customer | Done |

> Catatan PBI-10.x: Management voucher berada sebagai tab **Voucher** di halaman Menu (`/dashboard/menu`) — tidak menambah menu sidebar. Customer memilih voucher lewat pemilih kartu di panel keranjang `xl` / sheet keranjang mobile (nama, kode, diskon, minimal belanja, status "Belum cukup"/"Dipakai", input kode opsional); kartu voucher di halaman menu sudah dihapus agar tidak memakan ruang. Diskon hanya untuk voucher berstatus aktif, minimal belanja & kode voucher divalidasi ulang di server saat pesanan dibuat (client tidak dipercaya). Nilai diskon disimpan di `pesanan.diskon_voucher` dan `pesanan.voucher_id`.

### Modul 11: Rekomendasi Menu Berbasis Tag & Detail Masakan

| PBI | Deskripsi | Status |
|-----|----------|--------|
| PBI-11.1 | Master tag menu global (bahan/rasa/karakter/lainnya) dikelola OWNER via tombol Tambah Tag di Menu Management / tab Tag Menu | Done |
| PBI-11.2 | Menu punya `detailMenu` bebas + relasi many-to-many ke tag; dipilih OWNER/KITCHEN saat buat/edit menu | Done |
| PBI-11.3 | Customer memilih chip tag + ucapan; sistem menghitung 8 kandidat dan menampilkan 4 kartu | Done |
| PBI-11.4 | Panel statistik terpisah menampilkan ke-8 skor + rata-rata CBF/CF/Stok (tanpa angka sisa stok) | Done |
| PBI-11.5 | Tag & detail masakan ikut memperkaya CBF; bobot hybrid tetap 60/30/10 | Done |

> Migration additive `20261129000000_tambah_tag_detail_menu` sudah di-apply ke database.

## 4. Definition of Done

- [ ] Semua PBI Modul 1-11 selesai
- [x] Database schema dengan 18 model + relasi
- [x] Auth system dengan NextAuth v5
- [x] Server Actions untuk semua operasi CRUD
- [x] Customer self-order flow end-to-end
- [x] Export PDF (jsPDF) dan Excel
- [x] Real-time update dengan Pusher
- [x] Image upload dengan UploadThing
- [x] Pembayaran QRIS statis + verifikasi manual kasir
- [x] Logging untuk semua aksi penting

## 5. Future Plans

### Technical Debt
- [x] Unit test (vitest) untuk server actions
- [ ] Integration test untuk flow pesanan + pembayaran
- [ ] CI/CD (GitHub Actions) untuk auto lint + test
- [ ] Deploy ke Vercel + database production

### Fitur Baru
- [x] QR Generator untuk cetak QR meja
- [ ] Multi-outlet support
- [ ] Dark mode untuk dashboard
- [ ] Mobile responsive lebih baik

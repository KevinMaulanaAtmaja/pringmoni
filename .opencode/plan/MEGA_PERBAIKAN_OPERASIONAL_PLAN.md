# Rencana Mega Perbaikan Operasional (2026-12-20)

Branch: `feature/fe-mega-operasional` (dibuat dari `develop`).

## 1. Keputusan Produk

| Topik | Keputusan |
|---|---|
| Stok bahan | Enum `KategoriBahan` ditambah `kondimen`. `bahan_utama` untuk nasi/ayam/daging sapi; `bumbu` untuk bumbu nasgor/bumbu sate; `kondimen` untuk satuan siap pakai (timun, bawang goreng, daun kemangi). Nama seed diselaraskan dengan menu yang ada. |
| Stok customer | Angka sisa `stokManual` ditampilkan di kartu & detail menu customer. Status habis tetap jelas. |
| Hasil speech | Hanya transkrip teks + metadata yang disimpan. Tidak menyimpan audio. Akses hanya developer via env `DEVELOPER_EMAILS` (email NextAuth yang diizinkan). |
| Loading global | Spinner universal muncul saat aksi/navigasi dan baru hilang setelah pathname berubah atau aksi selesai. Berlaku login, logout, dan transisi dashboard/customer. |
| QR meja | Kartu persegi 1:1 dengan QR + dua logo di atas (logo kelompok + logo restoran). Rekomendasi cetak: kartu 60x90 mm, QR 50x50 mm, 9 kartu per A4 (3 kolom x 3 baris), siap dipotong & dilaminasi. Placeholder `public/logo-kelompok.svg` dipakai sampai file final tersedia. |
| Bug customer | Pelanggan tidak boleh diarahkan ke login dari route `(customer)`; route publik tetap terbuka. |
| Pindah meja | Tombol pindah meja tetap tersedia di halaman status pesanan setelah metode QRIS/tunai dipilih. |
| Struk | Satu kali cetak menghasilkan 3 copy: pelanggan, dapur, dan bar/minuman hanya jika ada item kategori ber-flag. `Printed at` hanya di copy pelanggan. Spasi bawah dipangkas. Flag kategori hanya bisa diatur OWNER dan tidak dikirim ke customer. |
| Jam operasional | OWNER saja yang mengatur. Reservasi ditolak di luar jam buka–tutup, tetapi halaman reservasi tetap bisa dibuka. Jam istirahat mengosongkan meja otomatis. Order dine-in di luar jam tetap diizinkan (scan di restoran). Staff lain tidak melihat/mengatur halaman ini. |

## 2. Matriks Role

| Fitur | OWNER | CASHIER | WAITER | KITCHEN | GUDANG | CUSTOMER | DEVELOPER |
|---|---|---|---|---|---|---|---|
| Kategori stok & stok bahan | - | - | - | - | CRUD | - | - |
| Lihat sisa stok di menu | - | - | - | - | - | Ya | - |
| Hasil speech | - | - | - | - | - | - | Ya (allowlist) |
| Loading global | Ya | Ya | Ya | Ya | Ya | Ya | Ya |
| QR meja | Lihat/cetak | - | - | - | - | Scan | - |
| Pindah meja customer | - | - | - | - | - | Ya | - |
| Cetak struk 3 copy | - | Ya | - | - | - | - | - |
| Flag copy bar kategori | Atur | Tidak tampil | Tidak tampil | Tidak tampil | Tidak tampil | Tidak tampil | - |
| Jam operasional | Atur | Tidak tampil | Tidak tampil | Tidak tampil | Tidak tampil | Lihat lewat ketersediaan reservasi | - |

## 3. Acceptance Criteria

### A. Stok bahan & kondimen
1. `KategoriBahan` memiliki `bahan_utama`, `bumbu`, `kondimen`; filter UI menampilkan ketiganya.
2. Seed/additive migration mengisi bahan utama, bumbu, dan kondimen dengan nama yang mengacu pada menu aktif.
3. Customer melihat "Sisa X" pada menu yang tersedia; menu stok 0 tetap tampil dengan label Habis.
4. Server tetap memvalidasi stok; angka tidak bisa dimanipulasi dari client.

### B. Hasil speech
1. Transkrip dari `/api/transcribe` dan/atau voice order tersimpan di tabel baru tanpa audio.
2. Hanya email di `DEVELOPER_EMAILS` yang bisa membaca; selain itu ditolak proxy & action.
3. Data minimal: transkrip, sumber, token meja/sesi anonim, panjang teks, waktu.
4. Tidak ada audio mentah, credential, atau teks sensitif lain di UI.

### C. Loading universal
1. Spinner berputar saat login/logout dan server action yang ditandai.
2. Spinner tidak hilang sebelum navigasi selesai; hilang setelah pathname berubah.
3. Tidak memakai `useSearchParams` di root layout (Suspense/prerender aman).
4. Tidak menutup halaman ketika error; error ditampilkan.

### D. QR meja
1. QR kartu berbentuk persegi 1:1, logo kelompok + restoran di bagian atas.
2. Cetak A4 menghasilkan 9 kartu 60x90 mm per lembar, margin & gap konsisten.
3. Unduh PNG tetap tersedia dengan perbandingan 1:1.
4. Logo placeholder bisa diganti tanpa mengubah kode.

### E. Bug customer & pindah meja
1. Route `(customer)` tidak redirect ke `/login` saat token valid.
2. Tombol "Pindah meja" muncul di halaman status pesanan pada tahap memilih pembayaran QRIS/tunai.
3. Perpindahan tetap tervalidasi server.

### F. Struk
1. Satu cetak menghasilkan copy pelanggan, dapur, dan bar jika ada item kategori ber-flag.
2. Copy bar hanya berisi item bar/minuman, tanpa harga.
3. `Printed at` hanya di copy pelanggan; spasi bawah dipangkas.
4. Flag kategori tidak dikirim ke payload customer dan tidak terlihat oleh staff non-owner.

### G. Jam operasional
1. OWNER mengatur jam buka, tutup, istirahat mulai/selesai.
2. Reservasi di luar jam buka–tutup ditolak server dengan pesan jelas; halaman tetap dibuka.
3. Saat jam istirahat, cron/action sweep mengosongkan meja yang masih kosong/terpakai sesuai aturan PBI-7.4.
4. Order dine-in tidak diblokir oleh jam.

## 4. Tahap Commit (inkremental)

1. `docs(plan)`: rencana baru, hapus rencana selesai, sinkron referensi dokumen.
2. `feat(db)`: schema/migration untuk kondimen, hasil speech, flag copy bar, pengaturan jam.
3. `feat(stok)`: kategori kondimen + tampilan sisa stok customer.
4. `feat(speech)`: penyimpanan transkrip & halaman developer.
5. `feat(loading)`: spinner universal lintas navigasi/aksi.
6. `feat(qr)`: QR 1:1, logo, cetak A4 9 kartu, placeholder logo kelompok.
7. `fix(customer)`: perbaikan redirect login & tombol pindah meja saat pembayaran.
8. `feat(struk)`: 3 copy, printed-at customer-only, spasi rapat.
9. `feat(jam)`: pengaturan owner + gate reservasi + auto-kosongkan saat istirahat.
10. `docs`: PRD/ARCHITECTURE/PROGRESS + graph update + verifikasi akhir.

## 5. Verifikasi

- `npx prisma validate` + `npx prisma generate` saat schema berubah (dev server mati).
- `npx tsc --noEmit --pretty false`.
- `npm run lint -- --quiet`.
- `npm run graph:update`.
- `npm run build` hanya saat dev server mati; `.next` dibersihkan setelah build.

## 6. Catatan

- DILARANG `npm run dev`, mengosongkan DB, atau membuat/menjalankan test tanpa permintaan eksplisit.
- Semua perubahan schema bersifat additive; tidak ada delete data.
- File rencana lama yang dihapus: `CACHING_PLAN.md`, `REKOMENDASI_TAG_PLAN.md`, `SKELETON_PLAN.md`, `VOICE_ORDER_PLAN.md`.

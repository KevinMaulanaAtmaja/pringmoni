# Rencana: UI/UX Jadwal & Riwayat Shift yang Ringkas dan Aksesibel

> Status: selesai diimplementasikan 2026-11-30. `lint` + `tsc` lolos; `build` dilewati karena dev server aktif.
> Fokus: perbaikan tampilan dan interaksi `/dashboard/shift` + `ShiftKasirPanel`.
> Tidak mengubah logika bisnis atau schema; hak akses diselaraskan dengan PRD (OWNER hanya atur jadwal + monitoring).

## 1. Masalah

- Halaman `/dashboard/shift` punya tab berlabel panjang dan duplikasi daftar riwayat (kartu mobile + tabel desktop).
- Konfirmasi masih memakai `alert`, `confirm`, dan `prompt` sehingga tidak konsisten, sulit diakses pembaca layar, dan mengganggu alur.
- Banyak teks penjelas berulang di jadwal, penugasan, buka/tutup shift, dan ringkasan kas.
- Tombol ikon belum semuanya punya nama aksesibel; status hanya mengandalkan warna.

## 2. Keputusan

1. Pakai komponen shadcn yang sudah ada (`Tabs`, `Dialog`, `Badge`, `Select`, `Button`) — tidak menambah dependency.
2. Tab disingkat menjadi **Jadwal**, **Riwayat** (owner) dan **Riwayat** (kasir) dengan `aria` dari Radix Tabs. Owner tidak membuka/menutup shift kasir.
3. `alert` / `confirm` / `prompt` diganti `Dialog`. Notifikasi error/sukses memakai teks ringkas dengan `role="status"` / `role="alert"`.
4. Riwayat ditampilkan sebagai **satu daftar kartu responsif** (tidak ada duplikat tabel). Header memuat 4 angka: aktif, transaksi, tunai, selisih.
5. Status memakai **ikon + teks** (bukan warna saja). Setiap tombol ikon punya `aria-label`.
6. Teks dipangkas ke informasi yang dibutuhkan untuk keputusan: siapa, kapan, berapa, dan apa tindakannya.

## 3. Acceptance criteria

1. Owner melihat tab Jadwal/Riwayat; kasir hanya melihat Riwayat; perpindahan tab bisa dengan keyboard.
2. Tidak ada lagi `alert`, `confirm`, atau `prompt` di halaman shift maupun panel kasir.
3. Riwayat hanya satu daftar, mudah dipindai di mobile dan desktop, serta menampilkan status secara tekstual.
4. Tambah/edit/hapus jadwal tetap berfungsi; buka/tutup shift kasir tetap lewat panel Kasir.
5. Hak akses sesuai PRD dan verifikasi `lint`, `tsc --noEmit`, `graph:update` lolos (`build` menyusul setelah dev server mati).

## 4. Matriks role

| Role | Jadwal | Riwayat | Buka/tutup shift |
|---|---|---|---|
| OWNER | Ya | Semua kasir | Tidak (hanya monitoring) |
| CASHIER | Tidak | Milik sendiri | Ya, lewat halaman Kasir |
| WAITER | Tidak | Tidak (route diblokir) | Tidak |
| KITCHEN | Tidak | Tidak (route diblokir) | Tidak |

## 5. File yang disentuh

- `src/app/dashboard/shift/page.tsx`
- `src/components/kasir/ShiftKasirPanel.tsx`
- `.opencode/PRD.md`, `.opencode/ARCHITECTURE.md`, `.opencode/PROGRESS.md`
- `.opencode/AI-PLAN.md` dan `.opencode/AI-RESEARCH.md` dihapus (usang).

## 6. Di luar lingkup

- Perubahan `src/app/actions/shift.ts`, `src/lib/shift.ts`, `src/lib/jadwal.ts`, schema Prisma, dan database.
- Pembuatan atau pelaksanaan test (butuh permintaan eksplisit sesuai `AGENTS.md`).

# Rencana Perbaikan Bertahap - /dashboard/menu (Feedback Masalah UX + Audit Pagination)

Cabang: `feature/fe-mega-operasional`
Tujuan: eksekusi perbaikan UX `/dashboard/menu` secara bertahap (Perbaikan 1, 2, ...), agar tidak terlewat.

## 0. Audit Pagination Owner (masalah waktu render/pindah menu)

### Pertanyaan
"tiap menu pada owner coba cek maks/paling lama berapa detik untuk render/pindah ke suatu menu misal meja, dst, dan apa sudah cukup cuma render/ambil 5 per pagination atau langsung ambil smua saat tekan halaman itu juga?"

### Temukan dari kode (bukan ukuran detik nyata karena dev server dijalankan user; SECURITY.md melarang `npm run dev`)
- Semua 9 halaman list owner memakai `useHalaman` (`src/hooks/use-halaman.ts`) dengan default `UKURAN_HALAMAN = 5` (`src/lib/paginasi.ts:1`).
- Tidak ada halaman owner yang memanggil `useHalaman` tanpa `ukuran` override, jadi semua = 5 item/halaman.
- Fetch on-demand: setiap perpindahan halaman / mount / filter berubah memanggil server action 1x → query `LIMIT`/`OFFSET` + `count` (bukan ambil semua data).
- Contoh: `getMeja` (`src/app/actions/meja.ts:59`) `cachedJSON` TTL 15 detik, domain `meja`, query raw + reservasi aktif; `getMenus` (`src/app/actions/menu.ts:92`) TTL 60 detik, `findMany` + `count` parallel.
- Cache L1/L2/L3 aktif (`cachedJSON`), jadi halaman yang sudah pernah dibuka biasanya hit cache (L2 memori / L3 Redis).
- Pengecualian kecil: `src/app/dashboard/developer/speech` pakai `UKURAN_HALAMAN` secara manual (bukan `useHalaman`).

### Kesimpulan
Sudah cukup **5 item per pagination, on-demand** saat tombol halaman ditekan. Tidak perlu ambil semua data saat halaman dibuka — justru lebih berat (khususnya `menu-management.tsx` yang memuat `menuFoto` + `menuTags` + `kategori`, serta `logging`/`kasir`/`pesanan` yang bisa ribuan baris). Tidak ada pengukuran detik nyata karena agent tidak diizinkan menjalankan dev server; user dapat mengukur di browser bila diperlukan.

## 1. Perbaikan 1: Select Kategori tidak "geser ke bawah" saat dipilih

Masalah: `SelectContent` pakai default `position="item-aligned"`, viewport terbatas, jadi dropdown terpaksa geser ke bawah / scroll saat memilih.

File: `src/components/dashboard/menu-management.tsx` (Select Kategori, 2 `SelectGroup` Resto/Cafe) + `src/components/ui/select.tsx`.

Perubahan:
- Ganti `SelectContent position="item-aligned"` → `position="popper"`, tambahkan `sideOffset` dan `max-h-[300px]` overflow-auto agar viewport selalu terlihat penuh tanpa mendorong konten ke bawah.
- Pastikan `SelectGroup` 2 tetap satu blok visual, tidak terpecah.

Acceptance Criteria:
- Saat memilih kategori Resto/Cafe, dropdown tidak menggeser/scroll halaman ke bawah.
- Semua item dalam kedua `SelectGroup` tetap klik-able dan terlihat.

## 2. Perbaikan 2: Susun ulang langkah form menjadi 3 (hapus Detail Masakan)

Masalah dari user:
- "bagian 3 itu jdi 2 dan bagian 2 itu hapus aja detail masakan udah dari pilih tag aja ga sih?" → hapus langkah 2 `Detail` (Detail Masakan / `detailMenu`), pindahkan langkah 3 `Bahan & Rasa` ke posisi 2.
- "pada stok dan foto itu jangan langsung kirim saat pindah ke bagian stok dan foto" → jangan auto-submit form; hanya tombol `Simpan` eksplisit.
- "jdikan plan dulu misal perbaikan 1 gtu biar ga lupa kmu" → sudah tercantum di dokumen ini.

File: `src/components/dashboard/menu-management.tsx`.

Langkah baru (3 langkah): `['Info dasar', 'Bahan & Rasa', 'Stok & Foto']`.

Perubahan kode:
1. Step indicator baris ~1281: ganti array jadi 3 item; konektor `nomor < 3`.
2. Hapus blok `{formStep === 2 && (...detailMenu textarea...)}` baris ~1403-1425 (Detail Masakan); blok `formStep === 3` (Bahan & Rasa) jadi `formStep === 2`.
3. Blok `formStep === 4` (Stok & Foto) baris ~1679 jadi `formStep === 3`.
4. `lanjutStep` baris ~449: `Math.min(prev + 1, 3)`.
5. `handleSubmit` baris ~508: `if (formStep !== 3) lanjutStep();` baru submit di step 3.
6. `onKeyDown` Enter baris ~1313: `if (formStep < 3) lanjutStep();`
7. Footer baris ~1955: `formStep < 3` tombol Lanjut / selainnya Simpan.
8. Jangan auto-submit saat pindah ke step Stok & Foto; validasi tetap saat tombol Simpan.

Acceptance Criteria:
- Dialog hanya 3 langkah: Info dasar → Bahan & Rasa → Stok & Foto.
- Tidak ada input Detail Masakan / `detailMenu` di layanan (tag tetap dipakai untuk rekomendasi CBF).
- Saat pindah ke step terakhir, form tidak otomatis terkirim; hanya klik `Simpan` yang menyimpan.

## 3. Verifikasi
- `npx tsc --noEmit`: 0 error.
- `npm run lint -- --quiet`: 0 error.
- `npm run graph:update`: dijalankan setelah perubahan kode.
- Cek manual di browser (user): pilih kategori, pindah langkah form, klik Simpan.

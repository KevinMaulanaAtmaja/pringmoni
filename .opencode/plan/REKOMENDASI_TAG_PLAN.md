# Rencana: Rekomendasi 8/Tampil 4 + Statistik + Detail Menu Berbasis Tag

> Disepakati di sesi 2026-11-29 (plan mode). Dieksekusi setelah user meminta "eksekusi sesuai rencana".
> Mesin tetap CBF + CF hybrid 60/30/10; LLM (Gemini Flash-Lite) hanya NLU.
> **Status: selesai diimplementasikan 2026-11-29** (lint 0 error, `tsc --noEmit` lolos). Migration sudah di-apply ke DB; `prisma migrate status` = up to date.

## 1. Keputusan

- Hitung **8 kandidat**, tampilkan **4 kartu** di sheet customer; ke-8 kandidat dipakai panel statistik.
- Panel statistik terpisah dari kartu menu, tetap berada di dalam sheet, di bawah kartu.
- Tag menu bersifat global (master) dipilih saat buat/edit menu; customer bisa memilih chip tag sebagai kueri tambahan.
- Teks bebas `detailMenu` (mis. "petai, udang, berkuah") ikut memperkaya CBF dan tampil di detail menu customer.
- Tag juga menjadi sinyal CBF (`tag:<slug>`), bukan pengganti mood/CF.
- Role: OWNER mengelola tag + menu; KITCHEN menambah/edit menu & memilih tag; role lain tidak menulis.

## 2. Data (Prisma)

- `Menu.detailMenu String?` (`detail_menu`).
- Model `TagMenu`: `id`, `namaTag` unik, `slug` unik, `jenis` (`bahan|rasa|karakter|lainnya`), `aktif`, `deletedAt` (soft delete).
- Model `MenuTag` join `@@unique([menuId, tagId])`.
- Migration additive `20261129000000_tambah_tag_detail_menu`, seed awal (petai, udang, ayam, sapi, pedas, manis, gurih, segar, berkuah, dll.) dengan `ON CONFLICT DO NOTHING`. Tidak ada DELETE/reset data.
- Migration lanjutan `20261129000001_tambah_tag_bahan_umum`: menambah tag bahan seperti **Timun, Cabai, Tomat, Kopi, Teh**, dll., lalu memasangkan otomatis ke menu lama yang menyebut nama tag di `nama_menu`/`deskripsi`/`detail_menu`. Kini 40 tag aktif & 61 relasi menu-tag.

## 3. Backend

- `src/app/actions/menu.ts`: `CreateMenuInput` tambah `tagIds`, `detailMenu`; validasi tag aktif; tulis join + detail dalam satu transaksi create/update; `getMenus` mengembalikan tag.
- `src/app/actions/menu.ts`: CRUD tag (OWNER, soft delete) + `getTagMenus` (baca).
- `src/components/dashboard/menu-tabs.tsx` + `tag-menu-management.tsx`: tab **Tag Menu** (CRUD OWNER). `src/components/dashboard/menu-management.tsx`: tombol **Tambah Tag** di header seperti **Tambah Kategori** (hanya OWNER), pemilih tag/chips dan textarea detail di form menu (OWNER/KITCHEN).
- `src/app/actions/pesanan.ts`: `getMenusForCustomer()` / `getCustomerMenuData()` mengembalikan `tagIds`, `namaTag`/`slug`, `detailMenu`, serta daftar tag aktif untuk chip customer.
- `src/types/index.ts`: `CustomerMenu` field tag/detail; `KriteriaSaran.tags`; `RekomendasiMenu.alasanSingkat`; `VoiceRecommendation.statistik`.

## 4. Mesin rekomendasi

- `src/app/api/rekomendasi/route.ts`: payload opsional `tagIds` (maks 10, divalidasi terhadap tag aktif); tag diteruskan ke kriteria; `rankingHybrid(..., { topN: 8 })`.
- `src/lib/spk/cbf.ts`: `KEY_TAG`, `buildVektorKriteria` memetakan chip tag, `buildVektorMenu` menambah bobot `tag:<slug>` dan token dari `detailMenu`/nama tag.
- `src/lib/spk/scoring.ts`: bobot 60/30/10 tetap; kembalikan 8 hasil + ringkasan `statistik` (rata-rata CBF/CF/ketersediaan, jumlah kandidat, flag CF aktif). Angka stok mentah tidak dikirim ke customer.
- `alasanSingkat` deterministik: dominan mood/tag/CF, mis. "Cocok dengan udang", "Mirip dengan menu populer".

## 5. UI customer

- `src/components/customer/voice-order-sheet.tsx`: kartu diredesain (judul + peringkat, foto thumbnail, kategori, harga, alasan singkat, CTA), hanya `slice(0, 4)`; ubin CBF/CF/Stok dipindah ke panel terpisah.
- Panel terpisah di bawah kartu: judul "Kenapa rekomendasi ini?", penjelasan CBF/CF/Ketersediaan + 8 bar skor kandidat. Empty state ramah.
- `src/app/(customer)/[tokenMeja]/page.tsx`: teruskan daftar tag aktif ke `VoiceOrderSheet`; chip tag bisa diketuk/dibatalkan sebelum "Lihat Rekomendasi".
- `src/components/customer/menu-card.tsx`: badge tag + bagian "Detail masakan" (`detailMenu`) di dialog detail; mengikuti `DESIGN.md` (font-heading, token warna).

## 6. Acceptance criteria

- 8 kandidat dihitung, maksimal 4 kartu tampil, panel menampilkan ke-8 skor.
- Tag terpilih memengaruhi hasil dan tampil di detail customer; menu tanpa tag tetap normal.
- Rekomendasi gagal/API mati → halaman menu dan sheet tetap usable.
- Role sesuai bagian 1; tidak ada angka sisa stok yang bocor ke UI.

## 7. Verifikasi & dokumen

- `npx prisma validate` + `npx prisma generate` (dev server mati), `npm run lint -- --quiet`, `npx tsc --noEmit`, `npm run graph:update`.
- Test yang sudah ada (`route.test.ts`, `scoring.test.ts`, `cbf.test.ts`) terdampak oleh `topN=8` dan field baru; **tidak dibuat/dijalankan tanpa permintaan eksplisit** (sesuai `AGENTS.md`).
- Dokumen terkait diperbarui: `PRD.md` (PBI baru Modul 11), `ARCHITECTURE.md` (schema/route), `VOICE_ORDER_PLAN.md` (8/4 + sinyal tag), `PROGRESS.md`.

## 8. Ringkasan implementasi

- Schema + migration additive selesai; `npx prisma validate` dan `npx prisma generate` berhasil (port 3000 tidak aktif saat generate).
- Backend action/tag, tipe, payload API, CBF, scoring, UI customer, form admin, dan tab Tag Menu selesai.
- Kolom **Detail Menu** di tabel dihapus sesuai feedback; detail tetap diisi lewat textarea dialog menu. Tag Menu kini dikelompokkan per jenis dengan warna dan contoh penggunaan agar lebih mudah dipahami.
- Tab aktif Menu/Tag/Voucher dibedakan visual; Voucher langsung menampilkan tabel saat pertama dibuka.
- `npx tsc --noEmit` lolos; `npm run lint -- --quiet` 0 error (hanya warning lama yang sudah ada).
- `npx prisma migrate deploy` berhasil untuk kedua migration; `npx prisma migrate status` melaporkan database up to date.
- `npm run build` sukses saat dev server mati; `.next` dibersihkan setelahnya.
- Tests tidak dijalankan/dibuat sesuai batasan `AGENTS.md`; fixture `route.test.ts` disesuaikan agar tidak merusak typecheck.

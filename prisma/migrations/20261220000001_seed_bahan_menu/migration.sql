INSERT INTO "stok_bahan" (
  "nama_bahan", "tipe", "kategori", "stok_qty", "satuan",
  "stok_minimum", "harga_per_satuan", "status_stok", "keterangan"
)
VALUES
  ('Nasi', 'dapur', 'bahan_utama', 0, 'pcs', 10, 0, 'habis', 'Bahan utama menu nasi'),
  ('Ayam', 'dapur', 'bahan_utama', 0, 'kg', 2, 0, 'habis', 'Bahan utama menu ayam'),
  ('Daging Sapi', 'dapur', 'bahan_utama', 0, 'kg', 2, 0, 'habis', 'Bahan utama menu sapi'),
  ('Bumbu Nasgor', 'dapur', 'bumbu', 0, 'pack', 5, 0, 'habis', 'Bumbu siap pakai nasi goreng'),
  ('Bumbu Sate', 'dapur', 'bumbu', 0, 'pack', 5, 0, 'habis', 'Bumbu siap pakai sate'),
  ('Timun', 'dapur', 'kondimen', 0, 'pcs', 10, 0, 'habis', 'Kondimen siap saji'),
  ('Bawang Goreng', 'dapur', 'kondimen', 0, 'bungkus', 10, 0, 'habis', 'Kondimen siap saji'),
  ('Daun Kemangi', 'dapur', 'kondimen', 0, 'bungkus', 10, 0, 'habis', 'Kondimen siap saji')
ON CONFLICT ("nama_bahan", "tipe") DO NOTHING;

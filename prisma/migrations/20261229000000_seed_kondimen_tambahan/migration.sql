INSERT INTO "stok_bahan" (
  "nama_bahan", "tipe", "kategori", "stok_qty", "satuan",
  "stok_minimum", "harga_per_satuan", "status_stok", "keterangan"
)
VALUES
  ('Tahu', 'dapur', 'kondimen', 0, 'pcs', 10, 0, 'habis', 'Kondimen siap saji'),
  ('Tempe', 'dapur', 'kondimen', 0, 'pcs', 10, 0, 'habis', 'Kondimen siap saji'),
  ('Hiasan Cabe', 'dapur', 'kondimen', 0, 'bungkus', 5, 0, 'habis', 'Kondimen hiasan siap saji')
ON CONFLICT ("nama_bahan", "tipe") DO NOTHING;

-- Tag bahan umum tambahan + pasangkan otomatis ke menu lama yang menyebutnya.
-- Additive only: ON CONFLICT DO NOTHING, tidak menghapus data/menu/tag lama.
INSERT INTO "tag_menu" ("nama_tag", "slug", "jenis", "aktif") VALUES
    ('Timun', 'timun', 'bahan', true),
    ('Cabai', 'cabai', 'bahan', true),
    ('Cabe', 'cabe', 'bahan', true),
    ('Bawang', 'bawang', 'bahan', true),
    ('Tomat', 'tomat', 'bahan', true),
    ('Wortel', 'wortel', 'bahan', true),
    ('Kentang', 'kentang', 'bahan', true),
    ('Tahu', 'tahu', 'bahan', true),
    ('Tempe', 'tempe', 'bahan', true),
    ('Jamur', 'jamur', 'bahan', true),
    ('Daun Jeruk', 'daun-jeruk', 'bahan', true),
    ('Sereh', 'sereh', 'bahan', true),
    ('Lengkuas', 'lengkuas', 'bahan', true),
    ('Kunyit', 'kunyit', 'bahan', true),
    ('Kemiri', 'kemiri', 'bahan', true),
    ('Santan', 'santan', 'bahan', true),
    ('Keju', 'keju', 'bahan', true),
    ('Cokelat', 'cokelat', 'bahan', true),
    ('Kopi', 'kopi', 'bahan', true),
    ('Teh', 'teh', 'bahan', true),
    ('Jeruk', 'jeruk', 'bahan', true),
    ('Lemon', 'lemon', 'bahan', true),
    ('Nanas', 'nanas', 'bahan', true),
    ('Pisang', 'pisang', 'bahan', true),
    ('Mangga', 'mangga', 'bahan', true),
    ('Alpukat', 'alpukat', 'bahan', true)
ON CONFLICT DO NOTHING;

INSERT INTO "menu_tag" ("menu_id", "tag_id")
SELECT m."id", t."id"
FROM "menu" m
JOIN "tag_menu" t
  ON lower(t."nama_tag") IN (
    'petai', 'timun', 'udang', 'ayam', 'sapi', 'telur', 'cabai', 'cabe',
    'bawang', 'tomat', 'wortel', 'kentang', 'tahu', 'tempe', 'jamur',
    'daun jeruk', 'sereh', 'lengkuas', 'kunyit', 'kemiri', 'santan',
    'keju', 'cokelat', 'kopi', 'teh', 'jeruk', 'lemon', 'nanas',
    'pisang', 'mangga', 'alpukat'
  )
WHERE m."deleted_at" IS NULL
  AND t."aktif" = true
  AND t."deleted_at" IS NULL
  AND lower(
    coalesce(m."nama_menu", '') || ' ' ||
    coalesce(m."deskripsi", '') || ' ' ||
    coalesce(m."detail_menu", '')
  ) LIKE '%' || lower(t."nama_tag") || '%'
ON CONFLICT DO NOTHING;

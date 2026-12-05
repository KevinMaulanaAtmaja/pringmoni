-- Detail masakan bebas + tagmaster menu (additive; tidak menghapus data lama)
ALTER TABLE "menu" ADD COLUMN "detail_menu" TEXT;

CREATE TABLE "tag_menu" (
    "id" SERIAL NOT NULL,
    "nama_tag" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "jenis" TEXT NOT NULL DEFAULT 'lainnya',
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tag_menu_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "menu_tag" (
    "id" SERIAL NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "tag_id" INTEGER NOT NULL,

    CONSTRAINT "menu_tag_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tag_menu_nama_tag_key" ON "tag_menu"("nama_tag");
CREATE UNIQUE INDEX "tag_menu_slug_key" ON "tag_menu"("slug");
CREATE INDEX "tag_menu_aktif_deleted_at_idx" ON "tag_menu"("aktif", "deleted_at");
CREATE UNIQUE INDEX "menu_tag_menu_id_tag_id_key" ON "menu_tag"("menu_id", "tag_id");
CREATE INDEX "menu_tag_tag_id_idx" ON "menu_tag"("tag_id");

ALTER TABLE "menu_tag" ADD CONSTRAINT "menu_tag_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menu"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "menu_tag" ADD CONSTRAINT "menu_tag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tag_menu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed tag awal yang umum dipakai; aman dijalankan ulang.
INSERT INTO "tag_menu" ("nama_tag", "slug", "jenis", "aktif") VALUES
    ('Petai', 'petai', 'bahan', true),
    ('Udang', 'udang', 'bahan', true),
    ('Ayam', 'ayam', 'bahan', true),
    ('Sapi', 'sapi', 'bahan', true),
    ('Telur', 'telur', 'bahan', true),
    ('Pedas', 'pedas', 'rasa', true),
    ('Manis', 'manis', 'rasa', true),
    ('Gurih', 'gurih', 'rasa', true),
    ('Asam', 'asam', 'rasa', true),
    ('Segar', 'segar', 'rasa', true),
    ('Berkuah', 'berkuah', 'karakter', true),
    ('Dingin', 'dingin', 'karakter', true),
    ('Hangat', 'hangat', 'karakter', true),
    ('Ringan', 'ringan', 'karakter', true)
ON CONFLICT ("nama_tag") DO NOTHING;

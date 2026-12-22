-- Stok Bahan v2: lokasi stok (gudang/dapur), resep menu, dan pemotongan stok otomatis.
--
-- Catatan: tabel stok_bahan & riwayat_stok sudah ada di database (dibuat lewat prisma db push,
-- belum punya migration). Migration ini hanya mengubahnya, tidak membuat ulang.

-- Pastikan enum & tabel dasar stok_bahan / riwayat_stok ada pada fresh database
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'KategoriBahan') THEN
        CREATE TYPE "KategoriBahan" AS ENUM ('bahan_utama', 'bumbu');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SatuanStok') THEN
        CREATE TYPE "SatuanStok" AS ENUM ('kg', 'gram', 'liter', 'ml', 'pcs', 'pack', 'bungkus', 'sachet');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StatusStok') THEN
        CREATE TYPE "StatusStok" AS ENUM ('tersedia', 'menipis', 'habis');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'JenisPerubahanStok') THEN
        CREATE TYPE "JenisPerubahanStok" AS ENUM ('restock', 'penggunaan', 'koreksi', 'limbah', 'transfer');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "stok_bahan" (
    "id" SERIAL NOT NULL,
    "nama_bahan" TEXT NOT NULL,
    "kategori" "KategoriBahan" NOT NULL,
    "stok_qty" DECIMAL(10,2) NOT NULL,
    "satuan" "SatuanStok" NOT NULL,
    "stok_minimum" DECIMAL(10,2) NOT NULL,
    "harga_per_satuan" DECIMAL(10,2) NOT NULL,
    "status_stok" "StatusStok" NOT NULL DEFAULT 'tersedia',
    "keterangan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "stok_bahan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "stok_bahan_nama_bahan_key" ON "stok_bahan"("nama_bahan");

CREATE TABLE IF NOT EXISTS "riwayat_stok" (
    "id" SERIAL NOT NULL,
    "stok_bahan_id" INTEGER NOT NULL,
    "stok_sebelum" DECIMAL(10,2) NOT NULL,
    "stok_sesudah" DECIMAL(10,2) NOT NULL,
    "jumlah_perubahan" DECIMAL(10,2) NOT NULL,
    "jenis_perubahan" "JenisPerubahanStok" NOT NULL,
    "keterangan" TEXT,
    "user_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "riwayat_stok_pkey" PRIMARY KEY ("id")
);

-- CreateEnum
CREATE TYPE "LokasiStok" AS ENUM ('gudang', 'dapur');

-- AlterEnum
ALTER TYPE "JenisPerubahanStok" ADD VALUE 'otomatis';

-- AlterTable: tambah kolom tipe secara nullable dulu supaya aman kalau sudah ada data
ALTER TABLE "stok_bahan" ADD COLUMN "tipe" "LokasiStok";

-- Backfill: bahan yang sudah ada sebelumnya dianggap berada di gudang
UPDATE "stok_bahan" SET "tipe" = 'gudang' WHERE "tipe" IS NULL;

ALTER TABLE "stok_bahan" ALTER COLUMN "tipe" SET NOT NULL;

-- Ganti unique constraint lama (nama_bahan) menjadi gabungan (nama_bahan, tipe),
-- karena satu nama bahan bisa ada di gudang sekaligus dapur.
DROP INDEX "stok_bahan_nama_bahan_key";

CREATE UNIQUE INDEX "stok_bahan_nama_bahan_tipe_key" ON "stok_bahan"("nama_bahan", "tipe");

-- CreateTable
CREATE TABLE "resep_menu" (
    "id" SERIAL NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "stok_bahan_id" INTEGER NOT NULL,
    "jumlah" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resep_menu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resep_menu_menu_id_stok_bahan_id_key" ON "resep_menu"("menu_id", "stok_bahan_id");

-- AddForeignKey
ALTER TABLE "resep_menu" ADD CONSTRAINT "resep_menu_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resep_menu" ADD CONSTRAINT "resep_menu_stok_bahan_id_fkey" FOREIGN KEY ("stok_bahan_id") REFERENCES "stok_bahan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable: penanda idempotensi pemotongan stok per pesanan
ALTER TABLE "pesanan" ADD COLUMN "stok_deducted" BOOLEAN NOT NULL DEFAULT false;

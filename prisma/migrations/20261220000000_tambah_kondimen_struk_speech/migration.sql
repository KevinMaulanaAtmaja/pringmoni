ALTER TYPE "KategoriBahan" ADD VALUE IF NOT EXISTS 'kondimen';

ALTER TABLE "kategori_menu"
  ADD COLUMN IF NOT EXISTS "cetak_copy_minuman" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "hasil_speech" (
  "id" SERIAL NOT NULL,
  "transkrip" TEXT NOT NULL,
  "sumber" TEXT NOT NULL,
  "fitur" TEXT NOT NULL,
  "token_meja" TEXT,
  "panjang_kata" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hasil_speech_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "hasil_speech_created_at_idx" ON "hasil_speech"("created_at");

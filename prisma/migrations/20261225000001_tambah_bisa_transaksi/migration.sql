-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bisa_transaksi" BOOLEAN NOT NULL DEFAULT true;

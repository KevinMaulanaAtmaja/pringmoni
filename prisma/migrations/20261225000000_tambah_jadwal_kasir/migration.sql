CREATE TABLE IF NOT EXISTS "jadwal_kasir" (
    "id" SERIAL NOT NULL,
    "jadwal_shift_id" INTEGER NOT NULL,
    "kasir_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "jadwal_kasir_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "jadwal_kasir_jadwal_shift_id_fkey" FOREIGN KEY ("jadwal_shift_id") REFERENCES "jadwal_shift"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "jadwal_kasir_kasir_id_fkey" FOREIGN KEY ("kasir_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "jadwal_kasir_jadwal_shift_id_kasir_id_key" ON "jadwal_kasir"("jadwal_shift_id", "kasir_id");
CREATE INDEX IF NOT EXISTS "jadwal_kasir_kasir_id_idx" ON "jadwal_kasir"("kasir_id");

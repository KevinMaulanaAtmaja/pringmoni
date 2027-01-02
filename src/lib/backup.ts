import { gzipSync } from "node:zlib"
import prisma from "@/lib/prisma"

export type JenisBackup = "weekly" | "monthly" | "yearly"

interface AturanBackup {
  retensi: number
  hariLog: number
  awalPrefix: (acuan: Date) => string
  namaFile: (acuan: Date) => string
}

const ATURAN: Record<JenisBackup, AturanBackup> = {
  weekly: {
    retensi: 7,
    hariLog: 7,
    awalPrefix: () => "weekly/",
    namaFile: (acuan) => `weekly/backup-weekly-${isoTahunMinggu(acuan)}.json.gz`,
  },
  monthly: {
    retensi: 12,
    hariLog: 90,
    awalPrefix: () => "monthly/",
    namaFile: (acuan) =>
      `monthly/backup-monthly-${acuan.getUTCFullYear()}-${pad(acuan.getUTCMonth() + 1)}.json.gz`,
  },
  yearly: {
    retensi: 5,
    hariLog: 365,
    awalPrefix: () => "yearly/",
    namaFile: (acuan) => `yearly/backup-yearly-${acuan.getUTCFullYear()}.json.gz`,
  },
}

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

function isoTahunMinggu(acuan: Date): string {
  const d = new Date(Date.UTC(acuan.getUTCFullYear(), acuan.getUTCMonth(), acuan.getUTCDate()))
  const hari = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - hari)
  const awalTahun = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const minggu = Math.ceil(((d.getTime() - awalTahun.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${pad(minggu)}`
}

function konfigurasiStorage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "")
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const bucket = process.env.SUPABASE_BACKUP_BUCKET || "pringmoni-backups"
  if (!url || !serviceKey) return null
  return { url, serviceKey, bucket }
}

async function eksporData(hariLog: number): Promise<{
  data: Record<string, unknown>
  rowCounts: Record<string, number>
}> {
  const batasLog = new Date(Date.now() - hariLog * 86400000)

  const tabel: Array<[string, () => Promise<unknown[]>]> = [
    ["Users", () => prisma.users.findMany()],
    ["JadwalShift", () => prisma.jadwalShift.findMany()],
    ["JadwalKasir", () => prisma.jadwalKasir.findMany()],
    ["ShiftKasir", () => prisma.shiftKasir.findMany()],
    ["KasKeluar", () => prisma.kasKeluar.findMany()],
    ["Meja", () => prisma.meja.findMany()],
    ["TipeMeja", () => prisma.tipeMeja.findMany()],
    ["KategoriMenu", () => prisma.kategoriMenu.findMany()],
    ["Menu", () => prisma.menu.findMany()],
    ["TagMenu", () => prisma.tagMenu.findMany()],
    ["MenuTag", () => prisma.menuTag.findMany()],
    ["MenuFoto", () => prisma.menuFoto.findMany()],
    ["Pesanan", () => prisma.pesanan.findMany()],
    ["DetailPesanan", () => prisma.detailPesanan.findMany()],
    ["RefundBukti", () => prisma.refundBukti.findMany()],
    ["Voucher", () => prisma.voucher.findMany()],
    ["Reservasi", () => prisma.reservasi.findMany()],
    ["DetailReservasi", () => prisma.detailReservasi.findMany()],
    ["StokBahan", () => prisma.stokBahan.findMany()],
    ["RiwayatStok", () => prisma.riwayatStok.findMany()],
    ["ResepMenu", () => prisma.resepMenu.findMany()],
    ["Pengaturan", () => prisma.pengaturan.findMany()],
    ["Logs", () => prisma.logs.findMany({ where: { createdAt: { gte: batasLog } } })],
  ]

  const data: Record<string, unknown> = {}
  const rowCounts: Record<string, number> = {}
  for (const [nama, ambil] of tabel) {
    const baris = await ambil()
    data[nama] = baris
    rowCounts[nama] = baris.length
  }
  return { data, rowCounts }
}

async function unggahObjek(
  cfg: NonNullable<ReturnType<typeof konfigurasiStorage>>,
  path: string,
  isi: Buffer
): Promise<void> {
  const res = await fetch(`${cfg.url}/storage/v1/object/${cfg.bucket}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.serviceKey}`,
      apikey: cfg.serviceKey,
      "Content-Type": "application/gzip",
      "x-upsert": "true",
    },
    body: new Uint8Array(isi),
  })
  if (!res.ok) {
    throw new Error(`Upload gagal (${res.status}): ${await res.text()}`)
  }
}

async function daftarObjek(
  cfg: NonNullable<ReturnType<typeof konfigurasiStorage>>,
  prefix: string
): Promise<string[]> {
  const res = await fetch(`${cfg.url}/storage/v1/object/list/${cfg.bucket}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.serviceKey}`,
      apikey: cfg.serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prefix,
      limit: 1000,
      sortBy: { column: "name", order: "asc" },
    }),
  })
  if (!res.ok) {
    throw new Error(`List gagal (${res.status}): ${await res.text()}`)
  }
  const json = (await res.json()) as Array<{ name?: string }>
  return json
    .map((item) => item.name ?? "")
    .filter((name) => name.endsWith(".json.gz"))
    .map((name) => (name.startsWith(prefix) ? name : `${prefix}${name}`))
}

async function hapusObjek(
  cfg: NonNullable<ReturnType<typeof konfigurasiStorage>>,
  paths: string[]
): Promise<void> {
  if (paths.length === 0) return
  const res = await fetch(`${cfg.url}/storage/v1/object/${cfg.bucket}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${cfg.serviceKey}`,
      apikey: cfg.serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prefixes: paths }),
  })
  if (!res.ok) {
    throw new Error(`Hapus gagal (${res.status}): ${await res.text()}`)
  }
}

export async function jalankanBackup(jenis: JenisBackup) {
  const cfg = konfigurasiStorage()
  if (!cfg) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_URL belum dikonfigurasi")
  }

  const aturan = ATURAN[jenis]
  const acuan = new Date()
  const path = aturan.namaFile(acuan)

  const { data, rowCounts } = await eksporData(aturan.hariLog)
  const payload = {
    jenis,
    generatedAt: acuan.toISOString(),
    aplikasi: "pringmoni",
    batasLogHari: aturan.hariLog,
    rowCounts,
    data,
  }
  const terkompresi = gzipSync(Buffer.from(JSON.stringify(payload), "utf8"))

  await unggahObjek(cfg, path, terkompresi)

  const semua = await daftarObjek(cfg, aturan.awalPrefix(acuan))
  const berlebih = semua.length > aturan.retensi ? semua.slice(0, semua.length - aturan.retensi) : []
  await hapusObjek(cfg, berlebih)

  return {
    ok: true,
    jenis,
    path,
    sizeBytes: terkompresi.length,
    rowCounts,
    deletedOld: berlebih,
    ranAt: new Date().toISOString(),
  }
}

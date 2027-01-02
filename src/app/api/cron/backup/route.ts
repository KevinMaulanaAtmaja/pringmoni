import { jalankanBackup, type JenisBackup } from "@/lib/backup"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 30

const JENIS_VALID: JenisBackup[] = ["weekly", "monthly", "yearly"]

function terotentikasi(request: Request): boolean {
  const rahasia = process.env.CRON_SECRET
  if (!rahasia) return false
  return request.headers.get("authorization") === `Bearer ${rahasia}`
}

export async function GET(request: Request) {
  if (!terotentikasi(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const jenis = new URL(request.url).searchParams.get("type") as JenisBackup | null
  if (!jenis || !JENIS_VALID.includes(jenis)) {
    return Response.json(
      { error: "type wajib salah satu: weekly | monthly | yearly" },
      { status: 400 }
    )
  }

  try {
    const hasil = await jalankanBackup(jenis)
    return Response.json(hasil)
  } catch (error) {
    console.error("Backup gagal:", error)
    return Response.json(
      { error: "Backup gagal", detail: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}

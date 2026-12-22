import { NextResponse } from "next/server"
import { autoCancelStaleUnpaid } from "@/app/actions/dashboard"
import { sweepMejaIstirahat } from "@/app/actions/pengaturan"
import { sweepTengahMalam } from "@/app/actions/notifikasi"
import { expireReservasiLazy } from "@/lib/reservasi"
import { awalHariJakarta } from "@/lib/waktu"

const CRON_SECRET = process.env.CRON_SECRET

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 30

interface HasilTugas {
  tugas: string
  ok: boolean
  hasil?: unknown
  error?: string
}

export async function GET(req: Request) {
  const secret = req.headers.get("authorization")
  const expected = CRON_SECRET ? `Bearer ${CRON_SECRET}` : undefined
  if (!CRON_SECRET || secret !== expected) {
    return new Response("Unauthorized", { status: 401 })
  }

  const hariIni = awalHariJakarta()

  const tugas: Array<{ nama: string; jalankan: () => Promise<unknown> }> = [
    { nama: "autoCancelStaleUnpaid", jalankan: () => autoCancelStaleUnpaid() },
    { nama: "sweepTengahMalam", jalankan: () => sweepTengahMalam(hariIni) },
    { nama: "expireReservasiLazy", jalankan: () => expireReservasiLazy() },
    { nama: "sweepMejaIstirahat", jalankan: () => sweepMejaIstirahat() },
  ]

  const hasil = await Promise.all(
    tugas.map(async (t): Promise<HasilTugas> => {
      try {
        const value = await t.jalankan()
        return { tugas: t.nama, ok: true, hasil: value }
      } catch (error) {
        return { tugas: t.nama, ok: false, error: String(error) }
      }
    })
  )

  const gagal = hasil.filter((h) => !h.ok)
  if (gagal.length > 0) {
    console.error("cron: sebagian tugas gagal:", gagal)
  }

  return NextResponse.json(
    {
      ok: gagal.length === 0,
      hasil,
      ranAt: new Date().toISOString(),
    },
    { status: gagal.length === 0 ? 200 : 500 }
  )
}

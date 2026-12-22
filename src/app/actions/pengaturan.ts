"use server"

import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { cachedJSON, bumpVersi } from "@/lib/cache"
import type { RoleUser } from "@/types"
import { formatJam, jamDariTeks, menitHariIni } from "@/lib/jadwal"
import {
  DEFAULT_JAM_OPERASIONAL,
  jamDalamIstirahat,
  type JamOperasionalReservasi,
} from "@/lib/reservasi-jadwal"
import { createLog } from "@/lib/log"
import { triggerPusher, ORDERS_CHANNEL, PESANAN_EVENTS } from "@/lib/pusher"
import {
  StatusBayar,
  StatusMeja,
  StatusPesanan,
  StatusReservasi,
} from "@prisma/client"

const KUNCI_JAM = {
  buka: "jam_buka",
  tutup: "jam_tutup",
  istirahatMulai: "jam_istirahat_mulai",
  istirahatSelesai: "jam_istirahat_selesai",
} as const

async function ambilNilaiPengaturan(kunci: string): Promise<string | null> {
  try {
    const row = await prisma.pengaturan.findUnique({ where: { kunci } })
    return row?.nilai ?? null
  } catch {
    return null
  }
}

export async function getPengaturan(kunci: string): Promise<string | null> {
  const session = await auth()
  if (!session?.user) return null

  return cachedJSON(
    { domain: 'pengaturan', key: kunci, ttl: 300 },
    () => ambilNilaiPengaturan(kunci)
  )
}

export async function setPengaturan(kunci: string, nilai: string) {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined
  if (role !== "owner") return { error: "Unauthorized" }

  try {
    await prisma.pengaturan.upsert({
      where: { kunci },
      update: { nilai },
      create: { kunci, nilai },
    })
    revalidatePath("/dashboard/pengaturan")
    await bumpVersi('pengaturan')
    return { success: true }
  } catch (error) {
    return { error: String(error) }
  }
}

export async function updateExpiryJam(formData: FormData) {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined
  if (role !== "owner") return { error: "Unauthorized" }

  const raw = formData.get("expiryJam")
  const nilai = String(raw ?? "").trim()
  const parsed = Number(nilai)
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 48) {
    return { error: "Masukkan angka 1-48 jam" }
  }

  return await setPengaturan("reservasi_expiry_jam", nilai)
}

export async function getJamOperasional(): Promise<JamOperasionalReservasi> {
  const [buka, tutup, istirahatMulai, istirahatSelesai] = await Promise.all([
    ambilNilaiPengaturan(KUNCI_JAM.buka),
    ambilNilaiPengaturan(KUNCI_JAM.tutup),
    ambilNilaiPengaturan(KUNCI_JAM.istirahatMulai),
    ambilNilaiPengaturan(KUNCI_JAM.istirahatSelesai),
  ])

  const ubah = (nilai: string | null, fallback: number) => {
    const hasil = nilai ? jamDariTeks(nilai) : null
    return hasil ?? fallback
  }

  return {
    buka: ubah(buka, DEFAULT_JAM_OPERASIONAL.buka),
    tutup: ubah(tutup, DEFAULT_JAM_OPERASIONAL.tutup),
    istirahatMulai: ubah(istirahatMulai, DEFAULT_JAM_OPERASIONAL.istirahatMulai),
    istirahatSelesai: ubah(istirahatSelesai, DEFAULT_JAM_OPERASIONAL.istirahatSelesai),
  }
}

export async function updateJamOperasional(formData: FormData) {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined
  if (role !== "owner") return { error: "Unauthorized" }

  const buka = jamDariTeks(String(formData.get("jamBuka") ?? ""))
  const tutup = jamDariTeks(String(formData.get("jamTutup") ?? ""))
  const istirahatMulai = jamDariTeks(String(formData.get("istirahatMulai") ?? ""))
  const istirahatSelesai = jamDariTeks(String(formData.get("istirahatSelesai") ?? ""))

  if (buka === null || tutup === null || istirahatMulai === null || istirahatSelesai === null) {
    return { error: "Semua jam harus diisi dengan format HH:MM" }
  }
  if (buka >= tutup || tutup - buka < 60) {
    return { error: "Jam tutup harus minimal 1 jam setelah jam buka" }
  }
  if (istirahatMulai < buka || istirahatSelesai > tutup || istirahatMulai >= istirahatSelesai) {
    return { error: "Jam istirahat harus berada di dalam jam buka–tutup" }
  }

  const nilai = [
    [KUNCI_JAM.buka, formatJam(buka)],
    [KUNCI_JAM.tutup, formatJam(tutup)],
    [KUNCI_JAM.istirahatMulai, formatJam(istirahatMulai)],
    [KUNCI_JAM.istirahatSelesai, formatJam(istirahatSelesai)],
  ] as const

  try {
    await prisma.$transaction(
      nilai.map(([kunci, isi]) =>
        prisma.pengaturan.upsert({
          where: { kunci },
          update: { nilai: isi },
          create: { kunci, nilai: isi },
        })
      )
    )
    revalidatePath("/dashboard/pengaturan")
    await bumpVersi('pengaturan')
    return { success: true }
  } catch (error) {
    return { error: String(error) }
  }
}

export async function sweepMejaIstirahat(now: Date = new Date()) {
  const jam = await getJamOperasional()
  if (!jamDalamIstirahat(menitHariIni(now), jam)) {
    return { kosongkan: 0, skipped: true }
  }

  const mejas = await prisma.meja.findMany({
    where: {
      deletedAt: null,
      statusMeja: { in: [StatusMeja.dipesan, StatusMeja.terpakai] },
    },
    include: {
      reservasi: {
        where: {
          statusReservasi: {
            in: [StatusReservasi.menunggu_kedatangan, StatusReservasi.dikonfirmasi],
          },
          batasKonfirmasi: { gte: now },
        },
        select: { id: true },
        take: 1,
      },
      pesanan: {
        where: {
          statusPesanan: { in: [StatusPesanan.menunggu, StatusPesanan.diproses] },
          statusPembayaran: { not: StatusBayar.berhasil },
          deletedAt: null,
        },
        select: { id: true },
        take: 1,
      },
    },
  })

  let kosongkan = 0
  for (const meja of mejas) {
    if (meja.reservasi.length > 0 || meja.pesanan.length > 0) continue
    await prisma.meja.update({
      where: { id: meja.id },
      data: { statusMeja: StatusMeja.kosong },
    })
    kosongkan += 1
  }

  if (kosongkan > 0) {
    await createLog(
      "EMPTY_TABLE",
      `Auto-kosongkan ${kosongkan} meja saat jam istirahat`,
      null
    )
    await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})
    await bumpVersi('meja', 'dashboard')
  }

  return { kosongkan }
}

"use server"

import prisma from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { opsiHalaman, type OpsiHalaman } from "@/lib/paginasi"

function canViewSpeech(email?: string | null) {
  const raw = process.env.DEVELOPER_EMAILS ?? ""
  const allow = raw
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)
  if (allow.length === 0) return false
  return allow.includes((email ?? "").toLowerCase())
}

export async function getHasilSpeech(limit = 200, halaman?: OpsiHalaman) {
  const session = await auth()
  if (!session?.user || !canViewSpeech(session.user.email)) {
    return { error: "Unauthorized", data: [] as never[] }
  }

  const p = opsiHalaman(halaman)
  const [data, total] = await Promise.all([
    prisma.hasilSpeech.findMany({
      orderBy: { createdAt: "desc" },
      ...(halaman ? { skip: p.skip, take: p.take } : { take: Math.min(Math.max(limit, 1), 500) }),
    }),
    halaman ? prisma.hasilSpeech.count() : Promise.resolve(0),
  ])

  return {
    data: data.map((item) => ({
      id: item.id,
      transkrip: item.transkrip,
      sumber: item.sumber,
      fitur: item.fitur,
      tokenMeja: item.tokenMeja,
      panjangKata: item.panjangKata,
      createdAt: item.createdAt.toISOString(),
    })),
    ...(halaman ? { total, punyaLebih: p.halaman * p.ukuran < total } : {}),
  }
}

export async function canAccessSpeech() {
  const session = await auth()
  return canViewSpeech(session?.user?.email)
}

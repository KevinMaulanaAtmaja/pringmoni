"use server"

import prisma from "@/lib/prisma"
import { auth } from "@/lib/auth"

function canViewSpeech(email?: string | null) {
  const raw = process.env.DEVELOPER_EMAILS ?? ""
  const allow = raw
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)
  if (allow.length === 0) return false
  return allow.includes((email ?? "").toLowerCase())
}

export async function getHasilSpeech(limit = 200) {
  const session = await auth()
  if (!session?.user || !canViewSpeech(session.user.email)) {
    return { error: "Unauthorized", data: [] as never[] }
  }

  const data = await prisma.hasilSpeech.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 500),
  })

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
  }
}

export async function canAccessSpeech() {
  const session = await auth()
  return canViewSpeech(session?.user?.email)
}

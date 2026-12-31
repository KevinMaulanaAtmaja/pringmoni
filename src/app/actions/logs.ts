"use server"

import prisma from "@/lib/prisma"
import { JenisAksiLog, Prisma } from "@prisma/client"
import { auth } from "@/lib/auth"
import { cachedJSON, bumpVersi } from "@/lib/cache"
import { opsiHalaman, type OpsiHalaman } from "@/lib/paginasi"

const KATEGORI_AKSI: Record<string, string[]> = {
  Auth: ['LOGIN', 'LOGOUT', 'RESET_PASSWORD'],
  Pesanan: ['CREATE_ORDER', 'UPDATE_ORDER_STATUS'],
  Pembatalan: ['CANCEL_ORDER_KASIR', 'CANCEL_ORDER_EXPIRED', 'CANCEL_ORDER_STALE'],
  Pembayaran: ['PROCESS_PAYMENT'],
  Meja: ['EMPTY_TABLE'],
  Shift: ['OPEN_SHIFT', 'CLOSE_SHIFT'],
}

const VALID_AKSI = Object.values(JenisAksiLog)

export interface LogItem {
  id: number
  userId: number | null
  userName: string
  aksi: string
  keterangan: string | null
  ipAddress: string | null
  createdAt: string
}

export async function getLogs(filters?: {
  aksi?: string
  search?: string
  limit?: number
  halaman?: OpsiHalaman
}): Promise<{ data: LogItem[]; error?: string; total?: number; punyaLebih?: boolean }> {
  const session = await auth()
  if (!session?.user || session.user.role !== 'owner') {
    return { error: "Unauthorized", data: [] }
  }

  const p = opsiHalaman(filters?.halaman)
  const f = filters?.halaman?.filter
  return cachedJSON(
    {
      domain: 'logs',
      key: filters?.halaman
        ? `list:${f?.kategori ?? filters?.aksi ?? 'all'}:${f?.search ?? filters?.search ?? '-'}:${f?.userName ?? 'all'}:p${p.halaman}:${p.ukuran}`
        : `list:${filters?.aksi ?? 'all'}:${filters?.search ?? '-'}:${filters?.limit ?? 200}`,
      ttl: 30,
    },
    () => ambilLogs(filters)
  )
}

async function ambilLogs(filters?: {
  aksi?: string
  search?: string
  limit?: number
  halaman?: OpsiHalaman
}): Promise<{ data: LogItem[]; total?: number; punyaLebih?: boolean }> {
  const f = filters?.halaman?.filter
  const where: Prisma.LogsWhereInput = {
    aksi: { in: [...VALID_AKSI] },
  }

  const kategori = f?.kategori ?? filters?.aksi
  if (kategori && kategori !== 'Semua' && kategori !== 'all') {
    const selected = KATEGORI_AKSI[kategori]
    if (selected?.length === 1) {
      where.aksi = selected[0] as Prisma.EnumJenisAksiLogFilter
    } else if (selected?.length) {
      where.aksi = { in: selected as JenisAksiLog[] }
    }
  }

  const kataKunci = f?.search ?? filters?.search
  if (kataKunci) {
    where.OR = [
      { keterangan: { contains: kataKunci, mode: 'insensitive' } },
      { ipAddress: { contains: kataKunci, mode: 'insensitive' } },
      { user: { username: { contains: kataKunci, mode: 'insensitive' } } },
    ]
  }

  if (f?.userName && f.userName !== 'all') {
    where.user = { username: f.userName }
  }

  const p = opsiHalaman(filters?.halaman)
  const [logs, total] = await Promise.all([
    prisma.logs.findMany({
      where,
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      ...(filters?.halaman
        ? { skip: p.skip, take: p.take }
        : { take: filters?.limit || 200 }),
    }),
    filters?.halaman ? prisma.logs.count({ where }) : Promise.resolve(0),
  ])

  return {
    data: logs.map(log => ({
      id: log.id,
      userId: log.userId,
      userName: log.user?.username || 'System',
      aksi: log.aksi,
      keterangan: log.keterangan,
      ipAddress: log.ipAddress || '-',
      createdAt: log.createdAt.toISOString().replace('T', ' ').substring(0, 19),
    })),
    ...(filters?.halaman ? { total, punyaLebih: p.halaman * p.ukuran < total } : {}),
  }
}

export async function getUniqueUsers() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'owner') return []

  return cachedJSON(
    { domain: 'logs', key: 'unique-users', ttl: 60 },
    async () => {
      const logs = await prisma.logs.findMany({
        select: { user: { select: { username: true } } },
        distinct: ['userId'],
        where: { userId: { not: null } },
      })

      const usernames = logs.map(l => l.user?.username).filter(Boolean) as string[]
      return [...new Set(usernames)]
    }
  )
}

export async function getLogCount() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'owner') return 0

  return cachedJSON(
    { domain: 'logs', key: 'count', ttl: 30 },
    () => prisma.logs.count({
      where: { aksi: { in: [...VALID_AKSI] } },
    })
  )
}

export async function clearLogs() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'owner') {
    return { error: "Unauthorized" }
  }

  await prisma.logs.deleteMany()
  await bumpVersi('logs')
  return { success: true }
}

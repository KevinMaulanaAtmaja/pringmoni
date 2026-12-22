"use server"

import prisma from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { cachedJSON, bumpVersi } from "@/lib/cache"
import { createLog } from "@/lib/log"
import { finalizeReservasiUntukMeja } from "@/lib/reservasi"
import { triggerPusher, ORDERS_CHANNEL, PESANAN_EVENTS } from "@/lib/pusher"
import { getNotifikasiTerlambat } from "@/app/actions/notifikasi"
import { kembalikanStokPesanan } from "@/app/actions/pesanan"
import type { RoleUser } from "@/types"

const AUTO_CANCEL_THROTTLE_MS = 60_000
let lastAutoCancelRun = 0

export async function getDashboardStats() {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined

  return cachedJSON(
    { domain: 'dashboard', key: `stats:${role ?? 'guest'}`, ttl: 30 },
    () => hitungDashboardStats(role)
  )
}

async function hitungDashboardStats(role: RoleUser | undefined) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  try {
    const [pesananHariIni, totalPendapatan] = await Promise.all([
      prisma.pesanan.count({
        where: { createdAt: { gte: today } },
      }),
      prisma.pesanan.aggregate({
        where: { 
          createdAt: { gte: today },
          statusPembayaran: 'berhasil',
        },
        _sum: { totalHarga: true },
      }),
    ])
    const [mejaStats, pesananMenunggu] = await Promise.all([
      prisma.meja.findMany({
        select: { statusMeja: true },
      }),
      prisma.pesanan.count({
        where: { statusPesanan: 'menunggu' },
      }),
    ])

  const mejaKosong = mejaStats.filter(m => m.statusMeja === 'kosong').length
  const mejaTerpakai = mejaStats.filter(m => m.statusMeja === 'terpakai').length

  const itemTerjualHariIni = await prisma.detailPesanan.aggregate({
    where: {
      pesanan: {
        createdAt: { gte: today },
        statusPembayaran: 'berhasil',
        deletedAt: null,
      },
    },
    _sum: { jumlah: true },
  })

  const stats = {
    pesananHariIni,
    totalPendapatan: Number(totalPendapatan._sum.totalHarga || 0),
    mejaKosong,
    mejaTerpakai,
    pesananMenunggu,
    itemTerjual: Number(itemTerjualHariIni._sum.jumlah || 0),
  }

    if (role === 'cashier') {
      return {
        ...stats,
        showMeja: false,
      }
    }

    if (role === 'waiter') {
      const pesananDiproses = await prisma.pesanan.count({
        where: { statusPesanan: 'diproses' },
      })
      return {
        pesananHariIni: stats.pesananHariIni,
        pesananMenunggu: stats.pesananMenunggu,
        pesananDiproses,
        showPendapatan: false,
        showMeja: false,
        showPesananDiproses: true,
      }
    }

    if (role === 'gudang') {
      return {
        pesananHariIni: stats.pesananHariIni,
        pesananMenunggu: stats.pesananMenunggu,
        showPendapatan: false,
        showMeja: false,
      }
    }

    return {
      ...stats,
      showMeja: true,
    }
  } catch (error) {
    console.error('Dashboard stats error:', error)
    return {
      pesananHariIni: 0,
      totalPendapatan: 0,
      mejaKosong: 0,
      mejaTerpakai: 0,
      pesananMenunggu: 0,
      itemTerjual: 0,
      showMeja: role !== 'cashier',
    }
  }
}

export async function getDashboardCharts() {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined

  return cachedJSON(
    { domain: 'dashboard', key: `charts:${role ?? 'guest'}`, ttl: 30 },
    () => hitungDashboardCharts(role)
  )
}

async function hitungDashboardCharts(role: RoleUser | undefined) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const result: Record<string, unknown> = {}

  try {
    if (role === 'owner') {
      const sevenDaysAgo = new Date(today)
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6)

      const weeklyPesanan = await prisma.pesanan.findMany({
        where: { createdAt: { gte: sevenDaysAgo }, statusPembayaran: 'berhasil', deletedAt: null },
        select: { totalHarga: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      })

      const dailyMap = new Map<string, number>()
      for (let i = 0; i < 7; i++) {
        const d = new Date(sevenDaysAgo)
        d.setDate(d.getDate() + i)
        dailyMap.set(d.toISOString().split('T')[0], 0)
      }
      for (const p of weeklyPesanan) {
        const key = p.createdAt.toISOString().split('T')[0]
        if (dailyMap.has(key)) {
          dailyMap.set(key, dailyMap.get(key)! + Number(p.totalHarga))
        }
      }
      result.pendapatan7Hari = Array.from(dailyMap.entries()).map(([date, value]) => ({
        label: new Date(date).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' }),
        value,
      }))

      const mejaList = await prisma.meja.findMany({ select: { statusMeja: true } })
      result.meja = {
        terpakai: mejaList.filter(m => m.statusMeja === 'terpakai').length,
        kosong: mejaList.filter(m => m.statusMeja === 'kosong').length,
      }

      const ownerTodayPesanan = await prisma.pesanan.findMany({
        where: { createdAt: { gte: today }, deletedAt: null },
        select: { totalHarga: true, statusPembayaran: true, metodePembayaran: true },
      })
      const metodeMap = new Map<string, number>()
      const berhasil = ownerTodayPesanan.filter(p => p.statusPembayaran === 'berhasil')
      for (const p of berhasil) {
        const metode = p.metodePembayaran || 'unknown'
        metodeMap.set(metode, (metodeMap.get(metode) || 0) + Number(p.totalHarga))
      }
      result.metodePembayaran = Array.from(metodeMap.entries()).map(([label, value]) => ({ label, value }))

      const todayItems = await prisma.detailPesanan.findMany({
        where: {
          pesanan: { createdAt: { gte: today }, statusPembayaran: 'berhasil', deletedAt: null },
        },
        include: { menu: true },
      })
      const menuMap = new Map<string, number>()
      for (const item of todayItems) {
        menuMap.set(item.menu.namaMenu, (menuMap.get(item.menu.namaMenu) || 0) + item.jumlah)
      }
      result.topMenu = Array.from(menuMap.entries())
        .map(([nama, total]) => ({ nama, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5)
    }

    if (role === 'cashier') {
      const todayPesanan = await prisma.pesanan.findMany({
        where: { createdAt: { gte: today }, deletedAt: null },
        select: { createdAt: true, totalHarga: true, statusPembayaran: true, metodePembayaran: true },
        orderBy: { createdAt: 'asc' },
      })

      const statusBayarMap = new Map<string, number>()
      for (const p of todayPesanan) {
        statusBayarMap.set(p.statusPembayaran, (statusBayarMap.get(p.statusPembayaran) || 0) + 1)
      }
      result.statusPembayaran = Array.from(statusBayarMap.entries()).map(([label, value]) => ({ label, value }))

      const perJamMetode = new Map<string, Map<string, number>>()
      for (let h = 0; h < 24; h++) {
        perJamMetode.set(`${String(h).padStart(2, '0')}:00`, new Map())
      }
      const berhasil = todayPesanan.filter(p => p.statusPembayaran === 'berhasil')
      for (const p of berhasil) {
        const hour = `${String(p.createdAt.getHours()).padStart(2, '0')}:00`
        const metode = p.metodePembayaran || 'unknown'
        const inner = perJamMetode.get(hour)!
        inner.set(metode, (inner.get(metode) || 0) + Number(p.totalHarga))
      }
      result.perbandinganMetode = Array.from(perJamMetode.entries())
        .map(([label, metodeMap]) => ({
          label,
          tunai: metodeMap.get('tunai') || 0,
          qris: metodeMap.get('qris') || 0,
          transfer: metodeMap.get('transfer') || 0,
        }))
        .filter(h => h.tunai > 0 || h.qris > 0 || h.transfer > 0)
    }

    if (role === 'waiter') {
      const todayPesanan = await prisma.pesanan.findMany({
        where: { createdAt: { gte: today }, deletedAt: null },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      })

      const hourlyMap = new Map<string, number>()
      for (let h = 0; h < 24; h++) {
        hourlyMap.set(`${String(h).padStart(2, '0')}:00`, 0)
      }
      for (const p of todayPesanan) {
        const hour = `${String(p.createdAt.getHours()).padStart(2, '0')}:00`
        hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1)
      }
      result.pesananPerJam = Array.from(hourlyMap.entries())
        .map(([label, value]) => ({ label, value }))
        .filter(h => h.value > 0)

      const antarMap = new Map<string, number>()
      const todayItemStatus = await prisma.detailPesanan.findMany({
        where: {
          pesanan: { createdAt: { gte: today }, deletedAt: null },
        },
        select: { statusAntar: true, jumlah: true },
      })
      for (const item of todayItemStatus) {
        const status = item.statusAntar === 'diantar' ? 'diantar' : 'belum'
        antarMap.set(status, (antarMap.get(status) || 0) + item.jumlah)
      }
      result.statusAntarItem = Array.from(antarMap.entries()).map(([label, value]) => ({ label, value }))
    }

    return result
  } catch (error) {
    console.error('Dashboard charts error:', error)
    return result
  }
}

export interface StaleOrder {
  id: number
  nomorMeja: string
  statusPesanan: string
  lamaMenit: number
  createdAt: Date
}

export async function getStaleOrders(): Promise<StaleOrder[]> {
  const { orders } = await getNotifikasiTerlambat()
  return orders.map((o) => ({
    id: o.id,
    nomorMeja: o.nomorMeja,
    statusPesanan: o.statusPesanan,
    lamaMenit: o.lamaMenit,
    createdAt: new Date(o.createdAt),
  }))
}

export async function autoCancelStaleUnpaid() {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000)

  try {
    const stale = await prisma.pesanan.findMany({
      where: {
        statusPembayaran: 'menunggu',
        statusPesanan: { notIn: ['dibatalkan', 'selesai'] },
        createdAt: { lte: cutoff },
        deletedAt: null,
      },
      select: { id: true, mejaId: true, metodePembayaran: true },
    })

    if (stale.length === 0) return { cancelled: 0 }

    let cancelled = 0
    for (const p of stale) {
      const dibatalkan = await prisma.$transaction(async (tx) => {
        const updated = await tx.pesanan.updateMany({
          where: { id: p.id, statusPembayaran: 'menunggu', deletedAt: null },
          data: {
            statusPesanan: 'dibatalkan',
            statusPembayaran: 'dibatalkan',
            catatan: 'Auto-cancel: tidak dibayar dalam 60 menit',
            updatedAt: new Date(),
          },
        })
        if (updated.count === 0) return false

        await kembalikanStokPesanan(tx, p.id)
        await finalizeReservasiUntukMeja(p.mejaId, 'batal', { client: tx })
        await tx.meja.updateMany({
          where: { id: p.mejaId, statusMeja: 'terpakai' },
          data: { statusMeja: 'kosong' },
        })
        return true
      })
      if (dibatalkan) cancelled++
    }

    if (cancelled === 0) return { cancelled: 0 }

    const byMethod = stale.reduce<Record<string, number>>((acc, p) => {
      const key = p.metodePembayaran || 'tanpa_metode'
      acc[key] = (acc[key] || 0) + 1
      return acc
    }, {})

    const rincian = Object.entries(byMethod).map(([k, v]) => `${k}: ${v}`).join(', ')
    await createLog('CANCEL_ORDER_EXPIRED', `Auto-cancel ${cancelled} pesanan tidak dibayar 60 menit (${rincian})`)

    await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})
    await bumpVersi('pesanan', 'dashboard', 'meja')

    return { cancelled }
  } catch (error) {
    console.error('Auto-cancel error:', error)
    return { cancelled: 0 }
  }
}

export async function cekAutoCancelOtomatis() {
  const now = Date.now()
  if (now - lastAutoCancelRun < AUTO_CANCEL_THROTTLE_MS) {
    return { cancelled: 0, skipped: true }
  }
  lastAutoCancelRun = now
  return await autoCancelStaleUnpaid()
}

export interface PaidStaleOrder {
  id: number
  nomorMeja: string
  namaPelanggan: string | null
  lamaMenit: number
}

export async function getPaidStaleWarnings() {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined
  if (!role || role === 'owner') return []

  return cachedJSON(
    { domain: 'dashboard', key: `paid-stale:${role}`, ttl: 10 },
    ambilPaidStaleWarnings
  )
}

async function ambilPaidStaleWarnings() {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

  try {
    const paidStale = await prisma.pesanan.findMany({
      where: {
        statusPembayaran: 'berhasil',
        statusPesanan: 'diproses',
        createdAt: { lte: oneHourAgo },
        deletedAt: null,
      },
      select: { id: true, createdAt: true, mejaId: true, namaPelanggan: true },
      orderBy: { createdAt: 'asc' },
    })

    const mejaIds = [...new Set(paidStale.map(p => p.mejaId))]
    const mejaList = await prisma.meja.findMany({
      where: { id: { in: mejaIds } },
      select: { id: true, nomorMeja: true },
    })
    const mejaMap = new Map(mejaList.map(m => [m.id, m.nomorMeja]))

    const now = Date.now()
    return paidStale.map(p => ({
      id: p.id,
      nomorMeja: mejaMap.get(p.mejaId) || `Meja #${p.mejaId}`,
      namaPelanggan: p.namaPelanggan,
      lamaMenit: Math.round((now - p.createdAt.getTime()) / 60000),
    }))
  } catch (error) {
    console.error('Paid stale warning error:', error)
    return []
  }
}

"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { cachedJSON, bumpVersi } from "@/lib/cache"
import { opsiHalaman, type OpsiHalaman } from "@/lib/paginasi"
import { auth } from "@/lib/auth"
import { createLog } from "@/lib/log"
import { getQrisStaticUrl } from "@/lib/qris-static"
import { requireShiftAktif } from "@/lib/shift"
import { finalizeReservasiUntukMeja } from "@/lib/reservasi"
import { triggerPusher, ORDERS_CHANNEL, PESANAN_EVENTS } from "@/lib/pusher"
import { MetodePembayaran } from "@/types"
import { StatusPesanan, Prisma } from "@prisma/client"

export interface KasirPesananItem {
  id: number
  mejaId: number
  nomorMeja: string
  statusPesanan: string
  statusPembayaran: string
  totalHarga: number
  diskonVoucher: number
  dpNominal: number
  biayaAdmin: number | null
  ppn: number | null
  metodePembayaran: string | null
  jumlahBayar: number | null
  kembalian: number
  midtransOrderId: string | null
  createdAt: string
  updatedAt?: string
  waiterUsername: string | null
  kasirUsername?: string | null
  namaPelanggan?: string | null
  items: Array<{
    id: number
    menuId: number
    namaMenu: string
    jumlah: number
    hargaSaatPesan: number
    catatanItem: string | null
    cetakCopyMinuman?: boolean
  }>
}

export async function getPesananBelumBayar() {
  const session = await auth()
  if (!session?.user || (session.user.role !== 'owner' && session.user.role !== 'cashier')) {
    return { error: "Unauthorized" }
  }

  return cachedJSON(
    { domain: 'pesanan', key: 'kasir:belum-bayar', ttl: 10 },
    ambilPesananBelumBayar
  )
}

async function ambilPesananBelumBayar() {
  const pesanan = await prisma.pesanan.findMany({
    where: {
      OR: [
        { statusPembayaran: 'menunggu', statusPesanan: { in: ['selesai', 'menunggu'] as StatusPesanan[] } },
        { statusPembayaran: 'berhasil', statusPesanan: 'menunggu' as StatusPesanan },
      ],
      // Pesanan baru muncul setelah customer memilih/konfirmasi metode pembayaran
      metodePembayaran: { not: null },
      deletedAt: null,
    },
    include: {
      meja: true,
      waiter: true,
      kasir: true,
      detailPesanan: {
        include: {
          menu: { include: { kategori: { select: { cetakCopyMinuman: true } } } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return pesanan.map(p => ({
    id: p.id,
    mejaId: p.mejaId,
    nomorMeja: p.meja.nomorMeja,
    statusPesanan: p.statusPesanan,
    statusPembayaran: p.statusPembayaran,
    refundCatatan: p.refundCatatan,
    refundedAt: p.refundedAt?.toISOString() ?? null,
    totalHarga: Number(p.totalHarga),
    diskonVoucher: Number(p.diskonVoucher),
    dpNominal: Number(p.dpNominal),
    biayaAdmin: p.biayaAdmin ? Number(p.biayaAdmin) : null,
    ppn: p.ppn ? Number(p.ppn) : null,
    metodePembayaran: p.metodePembayaran,
    jumlahBayar: p.jumlahBayar ? Number(p.jumlahBayar) : null,
    kembalian: Number(p.kembalian),
    midtransOrderId: p.midtransOrderId,
    createdAt: p.createdAt.toISOString(),
    waiterUsername: p.waiter?.username || null,
    namaPelanggan: p.namaPelanggan || null,
    items: p.detailPesanan.map(item => ({
      id: item.id,
      menuId: item.menuId,
      namaMenu: item.menu.namaMenu,
      jumlah: item.jumlah,
      hargaSaatPesan: Number(item.hargaSaatPesan),
      catatanItem: item.catatanItem,
      cetakCopyMinuman: item.menu.kategori?.cetakCopyMinuman ?? false,
    })),
  }))
}

/**
 * Pesanan yang baru saja dibayar (dipakai notifier kasir untuk notif suara + toast).
 */
export async function getPaidOrdersForNotification() {
  const session = await auth()
  if (!session?.user || (session.user.role !== 'owner' && session.user.role !== 'cashier')) {
    return { error: "Unauthorized" }
  }

  return cachedJSON(
    { domain: 'pesanan', key: 'notifikasi:paid', ttl: 5 },
    ambilPaidOrdersForNotification
  )
}

async function ambilPaidOrdersForNotification() {
  const windowStart = new Date(Date.now() - 10 * 60 * 1000)

  const pesanan = await prisma.pesanan.findMany({
    where: {
      deletedAt: null,
      statusPembayaran: 'berhasil',
      updatedAt: { gte: windowStart },
    },
    include: { meja: true },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  })

  return pesanan.map(p => ({
    id: p.id,
    nomorMeja: p.meja.nomorMeja,
    namaPelanggan: p.namaPelanggan || null,
    totalHarga: Number(p.totalHarga),
    biayaAdmin: p.biayaAdmin ? Number(p.biayaAdmin) : null,
    ppn: p.ppn ? Number(p.ppn) : null,
  }))
}

export async function getPesananRiwayatKasir(filter?: {
  period?: 'today' | 'week' | 'month' | 'all'
  halaman?: OpsiHalaman
}) {
  const session = await auth()
  if (!session?.user || (session.user.role !== 'owner' && session.user.role !== 'cashier')) {
    return { error: "Unauthorized" }
  }

  const whereClause: Prisma.PesananWhereInput = {
    statusPembayaran: { in: ['berhasil', 'dibatalkan', 'refund'] },
    deletedAt: null,
  }

  const f = filter?.halaman?.filter
  // Date filter
  const period = f?.period ?? filter?.period ?? 'all'
  if (period !== 'all') {
    const now = new Date()
    let startDate: Date
    
    if (period === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    } else if (period === 'week') {
      startDate = new Date(now)
      startDate.setDate(now.getDate() - 7)
    } else if (period === 'month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1)
    } else {
      startDate = new Date(0) // all time
    }
    
    whereClause.createdAt = { gte: startDate }
  }

  if (f?.search) {
    const kata = f.search.replace(/^#/, '')
    const angka = Number(kata)
    whereClause.OR = [
      ...(Number.isInteger(angka) ? [{ id: angka }] : []),
      { meja: { nomorMeja: { contains: kata, mode: 'insensitive' as const } } },
    ]
  }

  const p = opsiHalaman(filter?.halaman)
  return cachedJSON(
    {
      domain: 'pesanan',
      key: filter?.halaman
        ? `kasir:riwayat:${period}:${f?.search ?? '-'}:p${p.halaman}:${p.ukuran}`
        : `kasir:riwayat:${period}`,
      ttl: 10,
    },
    () => ambilPesananRiwayatKasir(whereClause, filter?.halaman ? p : undefined)
  )
}

async function ambilPesananRiwayatKasir(
  whereClause: Prisma.PesananWhereInput,
  p?: ReturnType<typeof opsiHalaman>
) {
  const [pesanan, kasirUsers, total] = await Promise.all([
    prisma.pesanan.findMany({
      where: whereClause,
      include: {
        meja: true,
        waiter: true,
        kasir: true,
        detailPesanan: {
          include: {
            menu: { include: { kategori: { select: { cetakCopyMinuman: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: p?.skip,
      take: p ? p.take : 300,
    }),
    prisma.users.findMany({
      where: { role: 'cashier', status: true },
      select: { username: true },
      orderBy: { username: 'asc' },
    }),
    p ? prisma.pesanan.count({ where: whereClause }) : Promise.resolve(0),
  ])

  return {
    pesanan: pesanan.map(p => ({
      id: p.id,
      mejaId: p.mejaId,
      nomorMeja: p.meja.nomorMeja,
      statusPesanan: p.statusPesanan,
      statusPembayaran: p.statusPembayaran,
      totalHarga: Number(p.totalHarga),
      diskonVoucher: Number(p.diskonVoucher),
      dpNominal: Number(p.dpNominal),
      biayaAdmin: p.biayaAdmin ? Number(p.biayaAdmin) : null,
      ppn: p.ppn ? Number(p.ppn) : null,
      metodePembayaran: p.metodePembayaran as MetodePembayaran,
      jumlahBayar: Number(p.jumlahBayar),
      kembalian: Number(p.kembalian),
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt?.toISOString() ?? p.createdAt.toISOString(),
      waiterUsername: p.waiter?.username || null,
      kasirUsername: p.kasir?.username || null,
      namaPelanggan: p.namaPelanggan || null,
      items: p.detailPesanan.map(item => ({
        id: item.id,
        menuId: item.menuId,
        namaMenu: item.menu.namaMenu,
        jumlah: item.jumlah,
        hargaSaatPesan: Number(item.hargaSaatPesan),
        catatanItem: item.catatanItem,
        cetakCopyMinuman: item.menu.kategori?.cetakCopyMinuman ?? false,
      })),
    })),
    daftarKasir: kasirUsers.map(u => u.username),
    ...(p ? { total, punyaLebih: p.halaman * p.ukuran < total } : {}),
  }
}

export async function prosesPembayaranTunai(
  pesananId: number,
  jumlahBayar: number
) {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'cashier') {
      return { error: "Unauthorized" }
    }

    const shift = await requireShiftAktif()
    if ('error' in shift) {
      return shift
    }

    const pesanan = await prisma.pesanan.findFirst({
      where: { id: pesananId, deletedAt: null },
    })

    if (!pesanan) {
      return { error: "Pesanan tidak ditemukan" }
    }

    if (pesanan.statusPembayaran !== 'menunggu') {
      return { error: "Pesanan sudah dibayar" }
    }

    const totalHarga = Number(pesanan.totalHarga)
    const dpNominal = Number(pesanan.dpNominal)
    const sisaTagihan = Math.max(0, totalHarga - dpNominal)
    const kembalian = jumlahBayar - sisaTagihan

    if (kembalian < 0) {
      return { error: "Jumlah bayar kurang dari sisa tagihan" }
    }

    await prisma.pesanan.update({
      where: { id: pesananId },
      data: {
        metodePembayaran: 'tunai',
        jumlahBayar: jumlahBayar + dpNominal,
        kembalian: kembalian,
        biayaAdmin: 0,
        ppn: 0,
        statusPembayaran: 'berhasil',
        statusPesanan: 'diproses',
        kasirId: parseInt(session.user.id),
        shiftId: shift.shiftId,
        midtransTransactionId: null,
        updatedAt: new Date(),
      },
    })

    await createLog('PROCESS_PAYMENT', `Pembayaran tunai pesanan #${pesananId}: Rp${sisaTagihan.toLocaleString('id-ID')}${dpNominal > 0 ? ` (DP Rp${dpNominal.toLocaleString('id-ID')})` : ''}, kembalian Rp${kembalian.toLocaleString('id-ID')} (shift #${shift.shiftId})`)

    await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderPaid, {})

    revalidatePath("/dashboard/kasir")
    revalidatePath("/dashboard/pesanan")

    return { success: true, kembalian, pending: true }
  } catch (error) {
    console.error("prosesPembayaranTunai error:", error)
    return { error: "Terjadi kesalahan saat memproses pembayaran" }
  }
}

export async function prosesPembayaranQRIS(pesananId: number) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const shift = await requireShiftAktif()
  if ('error' in shift) {
    return shift
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  if (pesanan.statusPembayaran !== 'menunggu') {
    return { error: "Pesanan sudah dibayar" }
  }

  const totalHarga = Number(pesanan.totalHarga)
  const dpNominal = Number(pesanan.dpNominal)
  const adminFee = 0
  const grandTotal = Math.max(0, totalHarga - dpNominal) + adminFee

  // QRIS statis — kasir verifikasi pembayaran secara manual, langsung berhasil
  await prisma.pesanan.update({
    where: { id: pesananId },
    data: {
      metodePembayaran: 'qris',
      jumlahBayar: grandTotal,
      kembalian: 0,
      biayaAdmin: adminFee,
      ppn: 0,
      statusPembayaran: 'berhasil',
      statusPesanan: 'diproses' as StatusPesanan,
      kasirId: parseInt(session.user.id),
      shiftId: shift.shiftId,
      updatedAt: new Date(),
    },
  })

  await createLog('PROCESS_PAYMENT', `Pembayaran QRIS pesanan #${pesananId}: Rp${grandTotal.toLocaleString('id-ID')}${dpNominal > 0 ? ` (DP Rp${dpNominal.toLocaleString('id-ID')})` : ''} (shift #${shift.shiftId})`)

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderPaid, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')

  return { success: true }
}

export async function getPembayaranInfo(pesananId: number) {
  const session = await auth()
  if (!session?.user) return { error: "Unauthorized" }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
    include: { meja: true, detailPesanan: { include: { menu: true } } },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }

  return {
    id: pesanan.id,
    midtransOrderId: pesanan.midtransOrderId,
    nomorMeja: pesanan.meja.nomorMeja,
    namaPelanggan: pesanan.namaPelanggan,
    totalHarga: Number(pesanan.totalHarga),
    dpNominal: Number(pesanan.dpNominal),
    biayaAdmin: pesanan.biayaAdmin ? Number(pesanan.biayaAdmin) : 0,
    ppn: pesanan.ppn ? Number(pesanan.ppn) : 0,
    metodePembayaran: pesanan.metodePembayaran,
    statusPembayaran: pesanan.statusPembayaran,
    jumlahBayar: pesanan.jumlahBayar ? Number(pesanan.jumlahBayar) : 0,
    kembalian: Number(pesanan.kembalian),
    createdAt: pesanan.createdAt.toISOString(),
    items: pesanan.detailPesanan.map(d => ({
      id: d.id,
      namaMenu: d.menu.namaMenu,
      jumlah: d.jumlah,
      hargaSaatPesan: Number(d.hargaSaatPesan),
    })),
    qrUrl: getQrisStaticUrl(),
  }
}

export async function selesaikanPesananKasir(pesananId: number) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }
  if (pesanan.statusPembayaran !== 'berhasil') return { error: "Pesanan belum dibayar" }
  if (pesanan.statusPesanan !== 'diproses') return { error: "Pesanan belum diproses" }

  await prisma.$transaction(async (tx) => {
    await tx.pesanan.update({
      where: { id: pesananId },
      data: {
        statusPesanan: 'selesai' as StatusPesanan,
        updatedAt: new Date(),
      },
    })

    await tx.meja.update({
      where: { id: pesanan.mejaId },
      data: { statusMeja: 'kosong' },
    })

    await finalizeReservasiUntukMeja(pesanan.mejaId, "selesai", { client: tx })
  })

  await createLog('UPDATE_ORDER_STATUS', `Pesanan #${pesananId} ditandai selesai oleh kasir — meja dikosongkan`)

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard', 'meja')

  return { success: true }
}

export async function updatePesananMeja(tokenMeja: string, updates: {
  statusPesanan?: string
  catatan?: string
}) {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  const meja = await prisma.meja.findFirst({
    where: { tokenMeja, deletedAt: null },
  })

  if (!meja) {
    return { error: "Meja tidak ditemukan" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: {
      mejaId: meja.id,
      statusPesanan: { in: ['menunggu', 'selesai'] as StatusPesanan[] },
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  })

  if (!pesanan) {
    return { error: "Pesanan aktif tidak ditemukan untuk meja ini" }
  }

  const updateData: Prisma.PesananUpdateInput = {}
  if (updates.statusPesanan) {
    updateData.statusPesanan = updates.statusPesanan as StatusPesanan
  }
  if (updates.catatan !== undefined) {
    updateData.catatan = updates.catatan
  }

  if (Object.keys(updateData).length > 0) {
    await prisma.pesanan.update({
      where: { id: pesanan.id },
      data: updateData,
    })
  }

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')

  return { success: true }
}

export async function konfirmasiPembayaran(pesananId: number) {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'cashier') {
      return { error: "Unauthorized" }
    }

    const shift = await requireShiftAktif()
    if ('error' in shift) {
      return shift
    }

    const pesanan = await prisma.pesanan.findFirst({
      where: { id: pesananId, deletedAt: null },
    })

    if (!pesanan) {
      return { error: "Pesanan tidak ditemukan" }
    }

    if (pesanan.statusPembayaran !== 'menunggu') {
      return { error: "Pesanan sudah dikonfirmasi atau dibatalkan" }
    }

    await prisma.pesanan.update({
      where: { id: pesananId },
      data: {
        statusPembayaran: 'berhasil',
        statusPesanan: 'diproses' as StatusPesanan,
        jumlahBayar: Math.max(0, Number(pesanan.totalHarga) - Number(pesanan.dpNominal)),
        kembalian: 0,
        kasirId: parseInt(session.user.id),
        shiftId: shift.shiftId,
        updatedAt: new Date(),
      },
    })

    await createLog('PROCESS_PAYMENT', `Konfirmasi pembayaran pesanan #${pesananId}: Rp${Number(pesanan.totalHarga).toLocaleString('id-ID')} (shift #${shift.shiftId})`)

    await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderPaid, {})

    revalidatePath("/dashboard/kasir")
    revalidatePath("/dashboard/pesanan")

    return { success: true }
  } catch (error) {
    console.error("konfirmasiPembayaran error:", error)
    return { error: "Terjadi kesalahan saat konfirmasi pembayaran" }
  }
}

export async function batalkanPesananKasir(pesananId: number) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  if (pesanan.statusPembayaran === 'berhasil' && pesanan.statusPesanan !== 'menunggu') {
    return { error: "Tidak bisa membatalkan pesanan yang sudah dibayar" }
  }

  await prisma.$transaction(async (tx) => {
    await tx.pesanan.update({
      where: { id: pesananId },
      data: {
        statusPembayaran: 'dibatalkan',
        statusPesanan: 'dibatalkan',
        kasirId: parseInt(session.user.id),
        catatan: 'Dibatalkan kasir',
      },
    })

    if (pesanan.mejaId) {
      await finalizeReservasiUntukMeja(pesanan.mejaId, "batal", { client: tx })
      await tx.meja.update({
        where: { id: pesanan.mejaId },
        data: { statusMeja: 'kosong' },
      })
    }
  })

  await createLog('CANCEL_ORDER_KASIR', `Pesanan #${pesananId} dibatalkan oleh kasir (via halaman kasir)`)

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard', 'meja')

  return { success: true }
}

export async function accPesanan(pesananId: number) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }
  if (pesanan.statusPembayaran !== 'berhasil') return { error: "Pesanan belum dibayar" }
  if (pesanan.statusPesanan !== 'menunggu') return { error: "Pesanan sudah diproses" }

  await prisma.pesanan.update({
    where: { id: pesananId },
    data: {
      statusPesanan: 'diproses' as StatusPesanan,
      kasirId: parseInt(session.user.id),
      updatedAt: new Date(),
    },
  })

  await createLog('UPDATE_ORDER_STATUS', `Pesanan #${pesananId} diterima (menunggu → diproses)`)

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')

  return { success: true }
}

export async function generateQRISCode(pesananId: number) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }
  if (pesanan.statusPembayaran !== 'menunggu') return { error: "Pesanan sudah dibayar" }

  const totalHarga = Number(pesanan.totalHarga)

  // QRIS statis — tidak ada transaksi Midtrans; kasir verifikasi manual via confirmQrisPayment
  await prisma.pesanan.update({
    where: { id: pesananId },
    data: {
      metodePembayaran: 'qris',
      biayaAdmin: 0,
      ppn: 0,
      updatedAt: new Date(),
    },
  })

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  return {
    success: true,
    qrUrl: getQrisStaticUrl(),
    totalBayar: Math.max(0, totalHarga - Number(pesanan.dpNominal)),
    adminFee: 0,
    expiryMenit: 60,
  }
}

export async function confirmQrisPayment(pesananId: number) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const shift = await requireShiftAktif()
  if ('error' in shift) {
    return shift
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }
  if (pesanan.statusPembayaran !== 'menunggu') return { error: "Pesanan sudah dikonfirmasi" }

  // QRIS statis — kasir memverifikasi bukti pembayaran secara manual
  await prisma.pesanan.update({
    where: { id: pesananId },
    data: {
      jumlahBayar: Math.max(0, Number(pesanan.totalHarga) - Number(pesanan.dpNominal)),
      kembalian: 0,
      statusPembayaran: 'berhasil',
      statusPesanan: 'diproses',
      kasirId: parseInt(session.user.id),
      shiftId: shift.shiftId,
      updatedAt: new Date(),
    },
  })

  await createLog('PROCESS_PAYMENT', `Konfirmasi QRIS pesanan #${pesananId}: Rp${Number(pesanan.totalHarga).toLocaleString('id-ID')} (shift #${shift.shiftId})`)

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderPaid, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')
  return { success: true }
}

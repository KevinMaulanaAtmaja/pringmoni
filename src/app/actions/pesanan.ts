"use server"

import crypto from "crypto"
import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { cache } from "react"
import { auth } from "@/lib/auth"
import { cachedJSON, bumpVersi } from "@/lib/cache"
import { buatHasilHalaman, opsiHalaman, type HasilHalaman, type OpsiHalaman } from "@/lib/paginasi"
import { createLog } from "@/lib/log"
import { requireShiftAktif, shiftAktifSlotSekarang } from "@/lib/shift"
import { triggerPusher, ORDERS_CHANNEL, PESANAN_EVENTS } from "@/lib/pusher"
import { Prisma, StatusPesanan, StatusBayar, StatusMeja, MetodePembayaran, StatusAntar } from "@prisma/client"
import { getKategoriMenus, getTagMenus } from "./menu"
import { potongStokDapur } from "@/lib/stok"
import { finalizeReservasiUntukMeja } from "@/lib/reservasi"
import { refreshMatriksSimilarity } from "@/lib/spk/refresh-similarity"

import { hitungPotonganDiskon, hitungSubtotalVoucher, type VoucherItem } from "@/lib/voucher"
import { gabungCatatanItem } from "@/lib/catatan-item"
import type { CustomerMenu } from "@/types"

export async function updateStatusPesanan(id: number, status: StatusPesanan) {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  if (session.user.role === 'owner') {
    return { error: "Owner tidak bisa mengubah status pesanan" }
  }

  const validStatuses: StatusPesanan[] = [StatusPesanan.menunggu, StatusPesanan.diproses, StatusPesanan.selesai, StatusPesanan.dibatalkan]
  if (!validStatuses.includes(status)) {
    return { error: "Status tidak valid" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id, deletedAt: null },
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  if (status === StatusPesanan.dibatalkan && pesanan.statusPembayaran === 'berhasil' && pesanan.statusPesanan !== 'menunggu') {
    return { error: "Tidak bisa membatalkan pesanan yang sudah dibayar" }
  }

  await prisma.pesanan.update({
    where: { id },
    data: { statusPesanan: status },
  })

  const finalizeOutcome =
    status === StatusPesanan.selesai
      ? ("selesai" as const)
      : status === StatusPesanan.dibatalkan
        ? ("batal" as const)
        : null
  if (finalizeOutcome && pesanan.mejaId) {
    await finalizeReservasiUntukMeja(pesanan.mejaId, finalizeOutcome, { client: prisma })
  }

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  if (status === StatusPesanan.dibatalkan) {
    await createLog('CANCEL_ORDER_KASIR', `Pesanan #${id} dibatalkan oleh ${session.user.username || 'staff'} (${session.user.role}) — status sebelumnya: ${pesanan.statusPesanan}`)
  } else {
    await createLog('UPDATE_ORDER_STATUS', `Status pesanan #${id} diubah dari ${pesanan.statusPesanan} → ${status} oleh ${session.user.username || 'staff'} (${session.user.role})`)
  }

  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')
  return { success: true }
}

export interface CreatePesananItem {
  menuId: number
  jumlah: number
  catatan?: string | null
  varian?: string | null
}

export interface CreatePesananData {
  tokenMeja: string
  items: CreatePesananItem[]
  namaPelanggan?: string | null
  catatan?: string | null
  metodePembayaran?: string | null
  kodeVoucher?: string | null
}

export async function getMejaByToken(tokenMeja: string) {
  const token = tokenMeja?.trim()
  if (!token) return null
  return await prisma.meja.findFirst({
    where: { tokenMeja: { equals: token, mode: "insensitive" }, deletedAt: null },
  })
}

export async function getMenusForCustomer(): Promise<CustomerMenu[]> {
  return cachedJSON(
    { domain: 'menu', key: 'customer', ttl: 120 },
    ambilMenusForCustomer
  )
}

async function ambilMenusForCustomer(): Promise<CustomerMenu[]> {
  const menus = await prisma.menu.findMany({
    // Menu dengan stok harian 0 tetap dikirim supaya customer melihat label
    // "Habis", bukan menu yang tiba-tiba hilang dari daftar.
    where: { statusMenu: { in: ['tersedia', 'habis'] }, deletedAt: null },
    select: {
      id: true,
      namaMenu: true,
      deskripsi: true,
      harga: true,
      kategoriId: true,
      statusMenu: true,
      stokManual: true,
      detailMenu: true,
      menuTags: {
        select: {
          tag: {
            select: { id: true, namaTag: true, slug: true, aktif: true, deletedAt: true },
          },
        },
      },
      kategori: {
        select: {
          namaKategori: true,
          lokasi: true,
          pilihanSuhu: true,
        },
      },
      menuFoto: {
        select: {
          id: true,
          fotoUrl: true,
        },
        orderBy: { urutan: 'asc' },
      },
    },
    orderBy: { namaMenu: 'asc' },
  })

  return menus.map(menu => {
    const porsiManual = menu.stokManual ?? 0
    return {
      id: menu.id,
      namaMenu: menu.namaMenu,
      deskripsi: menu.deskripsi,
      harga: Number(menu.harga),
      kategoriId: menu.kategoriId,
      kategori: menu.kategori.namaKategori,
      lokasi: menu.kategori.lokasi,
      pilihanSuhu: menu.kategori.pilihanSuhu,
      statusMenu: menu.statusMenu as "tersedia" | "habis" | "nonaktif",
      detailMenu: menu.detailMenu,
      tagIds: menu.menuTags
        .filter((item) => item.tag.aktif && !item.tag.deletedAt)
        .map((item) => item.tag.id),
      tags: menu.menuTags
        .filter((item) => item.tag.aktif && !item.tag.deletedAt)
        .map((item) => ({ id: item.tag.id, namaTag: item.tag.namaTag, slug: item.tag.slug })),
      fotoUrl: menu.menuFoto[0]?.fotoUrl || null,
      menuFoto: menu.menuFoto.map(f => ({ id: f.id, fotoUrl: f.fotoUrl })),
      adaResep: false,
      resepLengkap: true,
      porsiTersedia: porsiManual,
      bahanPembatas: [],
    }
  })
}

export const getCustomerMenuData = cache(async (tokenMeja: string) => {
  const meja = await getMejaByToken(tokenMeja)
  if (!meja) {
    return { meja: null, menus: [], kategoris: [], tags: [] }
  }

  const [menus, kategoris, tags] = await Promise.all([
    getMenusForCustomer(),
    getKategoriMenus(),
    getTagMenus(),
  ])

  return { meja, menus, kategoris, tags }
})

export async function createPesanan(data: CreatePesananData) {
  const { tokenMeja, items, namaPelanggan, catatan, metodePembayaran, kodeVoucher } = data

  const session = await auth()
  const kasirId = session?.user?.id ? Number(session.user.id) : null

  const meja = await prisma.meja.findFirst({
    where: { tokenMeja: { equals: tokenMeja?.trim() ?? "", mode: "insensitive" }, deletedAt: null },
    include: { tipeMeja: { select: { modeBebas: true, khususSatuCustomer: true, namaTipe: true } } },
  })
  if (!meja) {
    return { error: "Token meja tidak valid" }
  }
  if (meja.statusMeja === StatusMeja.dipesan) {
    return { error: "Meja ini sedang direservasi. Silakan pilih meja lain." }
  }

  const mejaBebas = meja.tipeMeja?.modeBebas === true
  const pesananMenungguBayar = await prisma.pesanan.findFirst({
    where: {
      mejaId: meja.id,
      statusPembayaran: StatusBayar.menunggu,
      metodePembayaran: { not: null },
      deletedAt: null,
    },
    select: { id: true, namaPelanggan: true },
  })

  // Meja bebas (QR/kasir universal) boleh dipakai beberapa customer bersamaan,
  // dibedakan dengan nama. Meja biasa (1 QR 1 meja) tetap diblokir sampai
  // pesanan sebelumnya selesai dibayar.
  if (pesananMenungguBayar && !mejaBebas) {
    return { error: "Pesanan Anda masih menunggu pembayaran. Selesaikan pembayaran terlebih dahulu sebelum memesan lagi." }
  }

  if (mejaBebas && !namaPelanggan?.trim()) {
    return { error: "Nama wajib diisi untuk meja bebas agar pesanan bisa dibedakan." }
  }

  if (!items || items.length === 0) {
    return { error: "Item pesanan tidak boleh kosong" }
  }

  let totalHarga = 0
  const itemPrices: Record<number, number> = {}
  const voucherItems: VoucherItem[] = []

  // Gabung jumlah per menu (item dengan catatan berbeda dihitung satu),
  // supaya validasi stok memakai total yang benar.
  const jumlahPerMenu = new Map<number, number>()
  for (const item of items) {
    jumlahPerMenu.set(item.menuId, (jumlahPerMenu.get(item.menuId) ?? 0) + item.jumlah)
  }

  for (const [menuId, jumlahTotal] of jumlahPerMenu) {
    const menu = await prisma.menu.findFirst({
      where: { id: menuId, deletedAt: null },
      include: {
        kategori: { select: { namaKategori: true } },
      },
    })

    if (!menu) {
      return { error: `Menu dengan ID ${menuId} tidak ditemukan` }
    }

    if (menu.statusMenu !== "tersedia") {
      return { error: `${menu.namaMenu} sedang tidak tersedia` }
    }

    const stokManual = menu.stokManual ?? 0
    if (stokManual < jumlahTotal) {
      return { error: `${menu.namaMenu} hanya tersisa ${stokManual} porsi` }
    }

    const harga = Number(menu.harga)
    itemPrices[menuId] = harga
    totalHarga += harga * jumlahTotal
    voucherItems.push({ harga, jumlah: jumlahTotal, kategoriId: menu.kategoriId })
  }

  // Voucher divalidasi ulang di server — nilai dari client tidak pernah dipercaya.
  let voucherTerpakai: { id: number; kode: string; namaVoucher: string; diskonPersen: number } | null = null
  let diskonVoucher = 0

  if (kodeVoucher?.trim()) {
    const kode = kodeVoucher.trim().toUpperCase()
    const voucher = await prisma.voucher.findFirst({
      where: { kode, deletedAt: null },
    })

    if (!voucher) {
      return { error: "Kode voucher tidak ditemukan" }
    }
    if (voucher.statusVoucher !== "aktif") {
      return { error: "Voucher sedang tidak aktif" }
    }
    const kategoriIds = voucher.kategoriIds ?? []
    const subtotalVoucher = hitungSubtotalVoucher(voucherItems, kategoriIds)
    if (subtotalVoucher < Number(voucher.minimalBelanja)) {
      return {
        error: `Minimal belanja ${kategoriIds.length ? 'kategori terpilih' : 'untuk voucher'} ${voucher.kode} adalah Rp ${Number(voucher.minimalBelanja).toLocaleString("id-ID")}`,
      }
    }
    if (subtotalVoucher <= 0) {
      return { error: `Voucher ${voucher.kode} tidak berlaku untuk menu yang dipesan` }
    }

    diskonVoucher = hitungPotonganDiskon(subtotalVoucher, voucher.diskonPersen)
    totalHarga = Math.max(totalHarga - diskonVoucher, 0)
    voucherTerpakai = {
      id: voucher.id,
      kode: voucher.kode,
      namaVoucher: voucher.namaVoucher,
      diskonPersen: voucher.diskonPersen,
    }
  }

  const publicId = crypto.randomUUID()

  const pesanan = await prisma.$transaction(async (tx) => {
    const created = await tx.pesanan.create({
      data: {
        mejaId: meja.id,
        kasirId,
        statusPesanan: StatusPesanan.menunggu,
        totalHarga: totalHarga,
        voucherId: voucherTerpakai?.id ?? null,
        diskonVoucher: diskonVoucher,
        namaPelanggan: namaPelanggan || null,
        catatan: catatan || null,
        metodePembayaran: (metodePembayaran as MetodePembayaran) || null,
        biayaAdmin: 0,
        ppn: 0,
        midtransOrderId: publicId,
        detailPesanan: {
          create: items.map(item => ({
            menuId: item.menuId,
            jumlah: item.jumlah,
            hargaSaatPesan: itemPrices[item.menuId],
            catatanItem: gabungCatatanItem(item.catatan, item.varian),
          })),
        },
      },
    })

    for (const [menuId, jumlahTotal] of jumlahPerMenu) {
      const menuCurrent = await tx.menu.findUnique({
        where: { id: menuId },
        select: { stokManual: true, statusMenu: true },
      })
      if (!menuCurrent) throw new Error('Menu tidak ditemukan')
      const newStok = (menuCurrent.stokManual ?? 0) - jumlahTotal
      if (newStok < 0) throw new Error('Stok tidak mencukupi')
      await tx.menu.update({
        where: { id: menuId },
        data: {
          stokManual: newStok,
          statusMenu: newStok <= 0 ? 'habis' : (menuCurrent.statusMenu === 'nonaktif' ? 'nonaktif' : 'tersedia'),
        },
      })
    }

    return created
  })

  await prisma.meja.update({
    where: { id: meja.id },
    data: { statusMeja: 'terpakai' },
  })

  const itemsSummary = items.map(i => `${i.jumlah}x menu #${i.menuId}`).join(', ')
  const voucherSummary = voucherTerpakai
    ? ` | Voucher ${voucherTerpakai.kode} (${voucherTerpakai.diskonPersen}% - Rp${diskonVoucher.toLocaleString("id-ID")})`
    : ""
  await createLog('CREATE_ORDER', `Pesanan baru #${pesanan.id} dari ${meja.nomorMeja}: ${itemsSummary} (Total: Rp${totalHarga.toLocaleString('id-ID')})${voucherSummary}`)

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.newOrder, {})

  revalidatePath("/dashboard/pesanan")
  revalidatePath(`/${tokenMeja}`)
  await bumpVersi('menu', 'pesanan', 'dashboard', 'meja', 'voucher')

  after(async () => {
    try {
      await refreshMatriksSimilarity({ cooldownMs: 60_000 })
    } catch (error) {
      console.error("Auto refresh matriks CF gagal:", error)
    }
  })

  return { success: true, orderId: pesanan.midtransOrderId, id: pesanan.id }
}

type ArrayItem<T> = T extends Array<infer U> ? U : never
type PesananDashboardItem = ArrayItem<Awaited<ReturnType<typeof ambilPesananDashboard>>>

export async function getPesananForDashboard(filters?: {
  status?: string
  tanggal?: string
  mejaId?: number
}): Promise<PesananDashboardItem[] | { error: string }>
export async function getPesananForDashboard(filters: {
  status?: string
  tanggal?: string
  mejaId?: number
  halaman: OpsiHalaman
}): Promise<HasilHalaman<PesananDashboardItem> | { error: string }>
export async function getPesananForDashboard(filters?: {
  status?: string
  tanggal?: string
  mejaId?: number
  halaman?: OpsiHalaman
}): Promise<PesananDashboardItem[] | HasilHalaman<PesananDashboardItem> | { error: string }> {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  const f = filters?.halaman?.filter
  const whereClause: Prisma.PesananWhereInput = {
    deletedAt: null,
    meja: { statusMeja: { in: Object.values(StatusMeja) } },
    ...(filters?.status && filters.status !== 'all' ? { statusPesanan: filters.status as StatusPesanan } : {}),
    ...(filters?.tanggal ? {
      createdAt: {
        gte: new Date(filters.tanggal),
        lt: (() => { const d = new Date(filters.tanggal); d.setDate(d.getDate() + 1); return d })(),
      },
    } : {}),
    ...(filters?.mejaId ? { mejaId: filters.mejaId } : {}),
  }

  if (f?.status && f.status !== 'all') {
    whereClause.statusPesanan = f.status as StatusPesanan
  }
  if (f?.search) {
    const kata = f.search.replace(/^#/, '')
    const angka = Number(kata)
    whereClause.OR = [
      ...(Number.isInteger(angka) ? [{ id: angka }] : []),
      { meja: { nomorMeja: { contains: kata, mode: 'insensitive' as const } } },
    ]
  }
  if (f?.kategori === 'aktif') {
    if (!f.status || f.status === 'all') {
      whereClause.statusPesanan = {
        in: [StatusPesanan.menunggu, StatusPesanan.diproses],
      }
      whereClause.createdAt = { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    }
  } else if (f?.kategori === 'riwayat') {
    whereClause.statusPesanan = { notIn: [StatusPesanan.menunggu, StatusPesanan.diproses] }
    if (f.period && f.period !== 'all') {
      const now = new Date()
      let startDate: Date
      if (f.period === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      } else if (f.period === 'week') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        startDate.setDate(startDate.getDate() - ((startDate.getDay() + 6) % 7))
      } else {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
      }
      whereClause.createdAt = { gte: startDate }
    }
  }

  const p = opsiHalaman(filters?.halaman)
  return cachedJSON(
    {
      domain: 'pesanan',
      key: filters?.halaman
        ? `dashboard:${session.user.role ?? 'unknown'}:${filters?.status ?? 'all'}:${filters?.tanggal ?? 'all'}:${filters?.mejaId ?? 'all'}:${JSON.stringify(f ?? {})}:p${p.halaman}:${p.ukuran}`
        : `dashboard:${session.user.role ?? 'unknown'}:${filters?.status ?? 'all'}:${filters?.tanggal ?? 'all'}:${filters?.mejaId ?? 'all'}`,
      ttl: 10,
    },
    () => ambilPesananDashboard(whereClause, filters?.halaman ? p : undefined)
  )
}

async function ambilPesananDashboard(
  whereClause: Prisma.PesananWhereInput,
  p?: ReturnType<typeof opsiHalaman>
) {
  const [pesanan, total] = await Promise.all([
    prisma.pesanan.findMany({
      where: whereClause,
      select: {
        id: true,
        mejaId: true,
        statusPesanan: true,
        statusPembayaran: true,
        refundCatatan: true,
        refundedAt: true,
        metodePembayaran: true,
        totalHarga: true,
        dpNominal: true,
        createdAt: true,
        updatedAt: true,
        namaPelanggan: true,
        meja: {
          select: {
            nomorMeja: true,
            tipeMeja: { select: { namaTipe: true } },
          },
        },
        waiter: { select: { username: true } },
        kasir: { select: { username: true } },
        _count: { select: { detailPesanan: true } },
        detailPesanan: {
          take: 3,
          orderBy: { id: 'asc' },
          select: { menu: { select: { namaMenu: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: p?.skip,
      take: p ? p.take : 100,
    }),
    p ? prisma.pesanan.count({ where: whereClause }) : Promise.resolve(0),
  ])

  const data = pesanan.map(p => ({
    id: p.id,
    mejaId: p.mejaId,
    meja: p.meja.nomorMeja,
    tipeMeja: p.meja.tipeMeja?.namaTipe || 'Umum',
    status: p.statusPesanan,
    statusBayar: p.statusPembayaran,
    refundCatatan: p.refundCatatan,
    refundedAt: p.refundedAt?.toISOString() ?? null,
    metodePembayaran: p.metodePembayaran,
    total: Number(p.totalHarga),
    dpNominal: Number(p.dpNominal || 0),
    waktu: p.createdAt.toISOString(),
    updatedAt: p.updatedAt?.toISOString() || p.createdAt.toISOString(),
    items: p._count.detailPesanan,
    itemNames: p.detailPesanan.map(d => d.menu.namaMenu),
    sisaItems: Math.max(0, p._count.detailPesanan - 3),
    waiterUsername: p.waiter?.username || null,
    kasirUsername: p.kasir?.username || null,
    namaPelanggan: p.namaPelanggan || null,
  }))
  return p ? buatHasilHalaman(data, total, p.halaman, p.ukuran) : data
}

export interface RingkasanRiwayatPesanan {
  totalPendapatan: number
  jumlahSelesai: number
  jumlahDibatalkan: number
  jumlahLunas: number
}

export async function getRingkasanRiwayatPesanan(filters?: {
  search?: string
  period?: 'all' | 'today' | 'week' | 'month'
}): Promise<RingkasanRiwayatPesanan | { error: string }> {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  const whereClause: Prisma.PesananWhereInput = {
    deletedAt: null,
    meja: { statusMeja: { in: Object.values(StatusMeja) } },
    statusPesanan: { notIn: [StatusPesanan.menunggu, StatusPesanan.diproses] },
  }

  if (filters?.search) {
    const kata = filters.search.replace(/^#/, '')
    const angka = Number(kata)
    whereClause.OR = [
      ...(Number.isInteger(angka) ? [{ id: angka }] : []),
      { meja: { nomorMeja: { contains: kata, mode: 'insensitive' as const } } },
    ]
  }

  if (filters?.period && filters.period !== 'all') {
    const now = new Date()
    let startDate: Date
    if (filters.period === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    } else if (filters.period === 'week') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      startDate.setDate(startDate.getDate() - ((startDate.getDay() + 6) % 7))
    } else {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1)
    }
    whereClause.createdAt = { gte: startDate }
  }

  return cachedJSON(
    {
      domain: 'pesanan',
      key: `riwayat-ringkasan:${session.user.role ?? 'unknown'}:${filters?.search ?? ''}:${filters?.period ?? 'all'}`,
      ttl: 10,
    },
    async () => {
      const [pendapatanAgg, jumlahSelesai, jumlahDibatalkan, jumlahLunas] = await Promise.all([
        prisma.pesanan.aggregate({
          where: { ...whereClause, statusPembayaran: StatusBayar.berhasil },
          _sum: { totalHarga: true },
        }),
        prisma.pesanan.count({
          where: { ...whereClause, statusPesanan: StatusPesanan.selesai },
        }),
        prisma.pesanan.count({
          where: { ...whereClause, statusPesanan: StatusPesanan.dibatalkan },
        }),
        prisma.pesanan.count({
          where: { ...whereClause, statusPembayaran: StatusBayar.berhasil },
        }),
      ])
      return {
        totalPendapatan: Number(pendapatanAgg._sum.totalHarga ?? 0),
        jumlahSelesai,
        jumlahDibatalkan,
        jumlahLunas,
      }
    }
  )
}

export async function updatePembayaran(
  pesananId: number,
  data: { metodePembayaran: string; jumlahBayar: number | null; kembalian: number }
) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return { error: "Unauthorized" }
  }

  const shift = await requireShiftAktif()
  if ('error' in shift) {
    return shift
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId },
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  await prisma.pesanan.update({
    where: { id: pesananId },
    data: {
      metodePembayaran: data.metodePembayaran as MetodePembayaran,
      jumlahBayar: data.jumlahBayar,
      kembalian: data.kembalian,
      statusPembayaran: StatusBayar.berhasil,
      kasirId: parseInt(session.user.id),
      shiftId: shift.shiftId,
    },
  })

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderPaid, {})

  await createLog('PROCESS_PAYMENT', `Pembayaran pesanan #${pesananId}: Rp${Number(pesanan.totalHarga).toLocaleString('id-ID')} (${data.metodePembayaran}) oleh ${session.user.username || 'staff'} — bayar: Rp${Number(data.jumlahBayar).toLocaleString('id-ID')}, kembalian: Rp${Number(data.kembalian).toLocaleString('id-ID')} (shift #${shift.shiftId})`)

  revalidatePath("/dashboard/pesanan")
  revalidatePath("/dashboard/kasir")
  await bumpVersi('pesanan', 'dashboard')
  return { success: true }
}

export async function getPesananById(id: number) {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  return cachedJSON(
    { domain: 'pesanan', key: `detail:${id}`, ttl: 5 },
    () => ambilPesananById(id)
  )
}

async function ambilPesananById(id: number) {
  const pesanan = await prisma.pesanan.findFirst({
    where: { id, deletedAt: null },
    include: {
      meja: { include: { tipeMeja: { select: { namaTipe: true } } } },
      waiter: true,
      kasir: true,
      voucher: true,
      detailPesanan: {
        include: {
          menu: {
            include: {
              menuFoto: true,
              kategori: { select: { cetakCopyMinuman: true } },
            },
          },
        },
      },
    },
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  return {
    id: pesanan.id,
    meja_id: pesanan.mejaId,
    nomor_meja: pesanan.meja.nomorMeja,
    tipe_meja: pesanan.meja.tipeMeja?.namaTipe || 'Umum',
    status_pesanan: pesanan.statusPesanan,
    status_pembayaran: pesanan.statusPembayaran,
    total_harga: Number(pesanan.totalHarga),
    dp_nominal: Number(pesanan.dpNominal || 0),
    diskon_voucher: Number(pesanan.diskonVoucher || 0),
    voucher_kode: pesanan.voucher?.kode || null,
    voucher_nama: pesanan.voucher?.namaVoucher || null,
    voucher_diskon_persen: pesanan.voucher?.diskonPersen ?? null,
    biaya_admin: pesanan.biayaAdmin ? Number(pesanan.biayaAdmin) : null,
    ppn: pesanan.ppn ? Number(pesanan.ppn) : null,
    metode_pembayaran: pesanan.metodePembayaran,
    jumlah_bayar: pesanan.jumlahBayar ? Number(pesanan.jumlahBayar) : null,
    kembalian: Number(pesanan.kembalian),
    created_at: pesanan.createdAt,
    updated_at: pesanan.updatedAt || pesanan.createdAt,
    waiter_username: pesanan.waiter?.username || null,
    kasir_username: pesanan.kasir?.username || null,
    nama_pelanggan: pesanan.namaPelanggan || null,
    catatan: pesanan.catatan || null,
    refund_catatan: pesanan.refundCatatan || null,
    refunded_at: pesanan.refundedAt?.toISOString() ?? null,
    items: pesanan.detailPesanan.map(item => ({
      id: item.id,
      menu_id: item.menuId,
      nama_menu: item.menu.namaMenu,
      jumlah: item.jumlah,
      harga_saat_pesan: Number(item.hargaSaatPesan),
      catatan_item: item.catatanItem,
      foto_urls: item.menu.menuFoto.map(f => f.fotoUrl),
      cetak_copy_minuman: item.menu.kategori?.cetakCopyMinuman ?? false,
      status_antar: item.statusAntar,
    })),
  }
}

export async function getPesananForCheckout(publicId: string) {
  return cachedJSON(
    { domain: 'pesanan', key: `checkout:${publicId}`, ttl: 10 },
    () => ambilPesananForCheckout(publicId)
  )
}

async function ambilPesananForCheckout(publicId: string) {
  const pesanan = await prisma.pesanan.findFirst({
    where: { midtransOrderId: publicId, deletedAt: null },
    include: {
      detailPesanan: {
        include: { menu: true },
      },
      voucher: true,
    },
  })

  if (!pesanan) {
    return null
  }

  const diskon = Number(pesanan.diskonVoucher || 0)

  return {
    id: pesanan.id,
    items: pesanan.detailPesanan.map(item => ({
      id: item.menuId,
      namaMenu: item.menu.namaMenu,
      harga: Number(item.hargaSaatPesan),
      jumlah: item.jumlah,
      catatan: item.catatanItem,
    })),
    subtotal: Number(pesanan.totalHarga) + diskon,
    diskon,
    total: Number(pesanan.totalHarga),
    voucher: pesanan.voucher
      ? {
          kode: pesanan.voucher.kode,
          namaVoucher: pesanan.voucher.namaVoucher,
          diskonPersen: pesanan.voucher.diskonPersen,
        }
      : null,
    biayaAdmin: pesanan.biayaAdmin ? Number(pesanan.biayaAdmin) : null,
    ppn: pesanan.ppn ? Number(pesanan.ppn) : null,
    waktu: pesanan.createdAt.toISOString(),
    namaPelanggan: pesanan.namaPelanggan,
    statusPembayaran: pesanan.statusPembayaran,
  }
}

export async function getCustomerPaymentStatus(publicId: string) {
  return cachedJSON(
    { domain: 'pesanan', key: `customer-payment:${publicId}`, ttl: 5 },
    () => ambilCustomerPaymentStatus(publicId)
  )
}

async function ambilCustomerPaymentStatus(publicId: string) {
  const pesanan = await prisma.pesanan.findFirst({
    where: { midtransOrderId: publicId, deletedAt: null },
    select: { statusPembayaran: true, metodePembayaran: true },
  })

  if (!pesanan) {
    return null
  }

  return {
    statusPembayaran: pesanan.statusPembayaran,
    metodePembayaran: pesanan.metodePembayaran,
  }
}

export async function markPesananSelesai(id: number) {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  if (session.user.role !== 'waiter') {
    return { error: "Hanya waiter yang bisa menandai pesanan selesai" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id, deletedAt: null },
    include: { detailPesanan: true, meja: true }
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  if (pesanan.statusPesanan !== StatusPesanan.menunggu && pesanan.statusPesanan !== StatusPesanan.diproses) {
    return { error: "Pesanan belum diproses" }
  }

  await prisma.$transaction(async (tx) => {
    await tx.pesanan.update({
      where: { id },
      data: {
        statusPesanan: StatusPesanan.selesai,
        waiterId: parseInt(session.user.id),
        updatedAt: new Date(),
      },
    })

    await tx.meja.update({
      where: { id: pesanan.mejaId },
      data: { statusMeja: 'kosong' },
    })

    await finalizeReservasiUntukMeja(pesanan.mejaId, "selesai", { client: tx })

    await potongStokDapur(tx, id, parseInt(session.user.id))
  })

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  await createLog('UPDATE_ORDER_STATUS', `Pesanan #${id} ditandai selesai oleh ${session.user.username || 'waiter'} — meja ${pesanan.mejaId} dikosongkan`)

  revalidatePath("/dashboard/pesanan")
  revalidatePath("/dashboard/kasir")
  await bumpVersi('pesanan', 'dashboard', 'meja')
  return { success: true, message: "Pesanan berhasil ditandai selesai" }
}

export async function cancelPesanan(id: number) {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  if (session.user.role === 'owner') {
    return { error: "Owner tidak bisa membatalkan pesanan" }
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: { id, deletedAt: null },
  })

  if (!pesanan) {
    return { error: "Pesanan tidak ditemukan" }
  }

  if (pesanan.statusPembayaran === 'berhasil') {
    return { error: "Tidak bisa membatalkan pesanan yang sudah dibayar" }
  }

  await prisma.$transaction(async (tx) => {
    await tx.pesanan.update({
      where: { id },
      data: {
        statusPesanan: StatusPesanan.dibatalkan,
        statusPembayaran: StatusBayar.dibatalkan,
        deletedAt: new Date(),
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

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  await createLog('CANCEL_ORDER_KASIR', `Pesanan #${id} dibatalkan oleh ${session.user.username || 'staff'} (${session.user.role}) via detail pesanan — status: ${pesanan.statusPesanan}, total: Rp${Number(pesanan.totalHarga).toLocaleString('id-ID')}`)

  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard', 'meja')
  return { success: true }
}

export async function getActivePesananByToken(tokenMeja: string) {
  return cachedJSON(
    { domain: 'pesanan', key: `active-token:${tokenMeja}`, ttl: 5 },
    () => ambilActivePesananByToken(tokenMeja)
  )
}

async function ambilActivePesananByToken(tokenMeja: string) {
  const meja = await getMejaByToken(tokenMeja)
  if (!meja) {
    return null
  }

  const pesanan = await prisma.pesanan.findFirst({
    where: {
      mejaId: meja.id,
      statusPesanan: { in: [StatusPesanan.menunggu] },
      deletedAt: null,
    },
    include: {
      detailPesanan: { include: { menu: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  if (!pesanan) {
    return null
  }

  return {
    id: pesanan.id,
    items: pesanan.detailPesanan.map(item => ({
      id: item.menuId,
      namaMenu: item.menu.namaMenu,
      harga: Number(item.hargaSaatPesan),
      jumlah: item.jumlah,
      catatan: item.catatanItem,
    })),
    total: Number(pesanan.totalHarga),
    status: pesanan.statusPesanan,
    waktu: pesanan.createdAt.toISOString(),
    namaPelanggan: pesanan.namaPelanggan || null,
  }
}

export async function getPesananByTokenAndId(tokenMeja: string, publicId: string) {
  return cachedJSON(
    { domain: 'pesanan', key: `token-id:${tokenMeja}:${publicId}`, ttl: 5 },
    () => ambilPesananByTokenAndId(tokenMeja, publicId)
  )
}

async function ambilPesananByTokenAndId(tokenMeja: string, publicId: string) {
  const meja = await getMejaByToken(tokenMeja)
  if (!meja) return null

  const pesanan = await prisma.pesanan.findFirst({
    where: {
      midtransOrderId: publicId,
      mejaId: meja.id,
      deletedAt: null,
    },
    include: {
      detailPesanan: { include: { menu: true } },
      meja: true,
    },
  })

  if (!pesanan) return null

  const subtotal = Number(pesanan.totalHarga)
  const adminFee = 0
  const ppn = 0

  return {
    id: pesanan.id,
    midtransOrderId: pesanan.midtransOrderId,
    items: pesanan.detailPesanan.map(item => ({
      id: item.menuId,
      detailId: item.id,
      namaMenu: item.menu.namaMenu,
      harga: Number(item.hargaSaatPesan),
      jumlah: item.jumlah,
      catatan: item.catatanItem,
      statusAntar: item.statusAntar,
      fotoUrl: null,
    })),
    subtotal,
    adminFee,
    ppn,
    total: subtotal + adminFee + ppn,
    status: pesanan.statusPesanan,
    statusPembayaran: pesanan.statusPembayaran,
    waktu: pesanan.createdAt.toISOString(),
    namaPelanggan: pesanan.namaPelanggan || null,
    metodePembayaran: pesanan.metodePembayaran,
    nomorMeja: pesanan.meja.nomorMeja,
  }
}

export async function konfirmasiPembayaranCustomer(
  publicId: string,
  tokenMeja: string,
  metode: string
) {
  const meja = await getMejaByToken(tokenMeja)
  if (!meja) return { error: "Token meja tidak valid" }

  const pesanan = await prisma.pesanan.findFirst({
    where: { midtransOrderId: publicId, mejaId: meja.id, deletedAt: null },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }
  if (pesanan.statusPembayaran !== StatusBayar.menunggu) {
    return { error: "Pesanan sudah dikonfirmasi" }
  }
  if (!['tunai', 'qris'].includes(metode)) {
    return { error: "Metode pembayaran tidak valid" }
  }

  const BATAS_MENIT = 60
  const waktuDibuat = new Date(pesanan.createdAt).getTime()
  const waktuSekarang = Date.now()
  const selisihMenit = (waktuSekarang - waktuDibuat) / 1000 / 60
  if (selisihMenit > BATAS_MENIT) {
    return { error: `Waktu konfirmasi pembayaran telah habis (lebih dari ${BATAS_MENIT} menit). Silakan hubungi kasir.` }
  }

  const data: Prisma.PesananUncheckedUpdateInput = {
    metodePembayaran: metode as MetodePembayaran,
  }

  if (metode === 'qris') {
    // Klaim "Saya Sudah Bayar" (QRIS) → tandai sebagai Sudah Dibayar (berhasil)
    // tapi statusPesanan tetap menunggu, sehingga muncul konfirmasi untuk kasir
    // di halaman kasir (badge "Sudah Dibayar" + tombol "Konfirmasi Pembayaran").
    data.statusPembayaran = StatusBayar.berhasil
    data.jumlahBayar = pesanan.totalHarga
    data.kembalian = 0

    // Rekap shift: tempel ke shift kasir yang sedang berjalan pada slot jam ini
    // supaya masuk rekap pendapatan shift. Bila tidak ada shift aktif (di luar
    // jadwal), biarkan null → masuk laporan "tanpa shift".
    data.shiftId = await shiftAktifSlotSekarang()
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.pesanan.update({
      where: { id: pesanan.id },
      data,
    })

    if (!updated) {
      throw new Error("Gagal mengupdate pesanan")
    }
  })

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/kasir")
  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')

  return { success: true }
}

export async function markItemDiantar(detailId: number) {
  const session = await auth()
  if (!session?.user) {
    return { error: "Unauthorized" }
  }

  const detail = await prisma.detailPesanan.findUnique({
    where: { id: detailId },
    select: { id: true, statusAntar: true, pesananId: true },
  })

  if (!detail) {
    return { error: "Item tidak ditemukan" }
  }

  const newStatus: StatusAntar = detail.statusAntar === 'diantar' ? 'belum' : 'diantar'

  await prisma.detailPesanan.update({
    where: { id: detailId },
    data: { statusAntar: newStatus },
  })

  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/pesanan")
  await bumpVersi('pesanan', 'dashboard')

  return { success: true, statusAntar: newStatus }
}

export async function getStatusPesananAktifMeja(tokenMeja: string) {
  return cachedJSON(
    { domain: 'pesanan', key: `meja-status:${tokenMeja?.trim().toUpperCase() ?? ""}`, ttl: 5 },
    () => ambilStatusPesananAktifMeja(tokenMeja)
  )
}

async function ambilStatusPesananAktifMeja(tokenMeja: string) {
  const meja = await prisma.meja.findFirst({
    where: { tokenMeja: { equals: tokenMeja?.trim() ?? "", mode: "insensitive" }, deletedAt: null },
    include: { tipeMeja: { select: { modeBebas: true } } },
  })
  if (!meja) return null

  const pesanan = await prisma.pesanan.findFirst({
    where: {
      mejaId: meja.id,
      statusPembayaran: StatusBayar.menunggu,
      deletedAt: null,
    },
    select: { id: true, midtransOrderId: true, metodePembayaran: true },
    orderBy: { createdAt: 'desc' },
  })

  return {
    pesananId: pesanan?.midtransOrderId ?? null,
    adaPesananAktif: Boolean(pesanan),
    sudahPilihMetode: Boolean(pesanan?.metodePembayaran),
    modeBebas: meja.tipeMeja?.modeBebas === true,
  }
}

export async function cancelExpiredOrders() {
  const now = new Date()
  let berubah = false

  // 1. Orders that chose method but didn't pay → expired after expiry time
  const expiredWithMethod = await prisma.pesanan.findMany({
    where: {
      statusPembayaran: 'menunggu',
      metodePembayaran: { not: null },
      deletedAt: null,
    },
    select: { id: true, mejaId: true, createdAt: true, updatedAt: true, metodePembayaran: true, midtransTransactionId: true },
  })

  for (const p of expiredWithMethod) {
    const expiryMenit = 60
    const startTime = p.updatedAt || p.createdAt
    const expiredAt = new Date(startTime.getTime() + expiryMenit * 60000)
    if (now >= expiredAt) {
      berubah = true
      await prisma.pesanan.update({
        where: { id: p.id, statusPembayaran: 'menunggu' },
        data: {
          statusPembayaran: 'dibatalkan',
          statusPesanan: 'dibatalkan',
          catatan: 'Expired',
        },
      })
      if (p.mejaId) {
        await prisma.meja.update({
          where: { id: p.mejaId },
          data: { statusMeja: 'kosong' },
        })
      }
      await createLog('CANCEL_ORDER_EXPIRED', `Pesanan #${p.id} expired (${p.metodePembayaran}, ${expiryMenit} menit)`)
    }
  }

  // 2. Orders with no method chosen → expired after 1 hour
  const expiredNoMethod = await prisma.pesanan.findMany({
    where: {
      statusPembayaran: 'menunggu',
      metodePembayaran: null,
      deletedAt: null,
    },
    select: { id: true, mejaId: true, createdAt: true },
  })

  for (const p of expiredNoMethod) {
    const expiredAt = new Date(p.createdAt.getTime() + 60 * 60000)
    if (now >= expiredAt) {
      berubah = true
      await prisma.pesanan.update({
        where: { id: p.id, statusPembayaran: 'menunggu' },
        data: {
          statusPembayaran: 'dibatalkan',
          statusPesanan: 'dibatalkan',
          catatan: 'Tidak memilih pembayaran',
        },
      })
      if (p.mejaId) {
        await prisma.meja.update({
          where: { id: p.mejaId },
          data: { statusMeja: 'kosong' },
        })
      }
      await createLog('CANCEL_ORDER_EXPIRED', `Pesanan #${p.id} expired (tidak memilih pembayaran, 60 menit)`)
    }
  }

  if (berubah) {
    await bumpVersi('pesanan', 'dashboard', 'meja')
  }

  return { success: true }
}

export interface MejaTersediaPindah {
  id: number
  nomorMeja: string
  tipeMeja: string
  kapasitas: number
  tokenMeja: string
}

export async function getMejaTersediaPindah(tokenMejaSaatIni: string): Promise<
  { mejaSaatIni: { nomorMeja: string; kapasitas: number }; daftar: MejaTersediaPindah[] } | { error: string }
> {
  const meja = await getMejaByToken(tokenMejaSaatIni)
  if (!meja) return { error: "Token meja tidak valid" }

  // Hanya boleh pindah jika ada pesanan aktif yang BELUM dibayar
  const pesananAktif = await prisma.pesanan.findFirst({
    where: {
      mejaId: meja.id,
      statusPembayaran: StatusBayar.menunggu,
      deletedAt: null,
    },
    select: { id: true },
  })
  if (!pesananAktif) {
    return { error: "Tidak ada pesanan aktif yang bisa dipindah di meja ini" }
  }

  const mejaTersedia = await prisma.meja.findMany({
    where: {
      statusMeja: "kosong",
      deletedAt: null,
      id: { not: meja.id },
    },
    select: {
      id: true,
      nomorMeja: true,
      kapasitas: true,
      tokenMeja: true,
      tipeMeja: { select: { namaTipe: true } },
    },
    orderBy: { nomorMeja: "asc" },
  })

  return {
    mejaSaatIni: { nomorMeja: meja.nomorMeja, kapasitas: meja.kapasitas },
    daftar: mejaTersedia.map((m) => ({
      id: m.id,
      nomorMeja: m.nomorMeja,
      tipeMeja: m.tipeMeja?.namaTipe || "Umum",
      kapasitas: m.kapasitas,
      tokenMeja: m.tokenMeja!,
    })),
  }
}

export async function pindahMeja(
  tokenMejaSaatIni: string,
  tokenMejaBaru: string
): Promise<
  { success: true; nomorMejaBaru: string; tokenMejaBaru: string } | { error: string }
> {
  if (!tokenMejaBaru?.trim()) return { error: "Meja tujuan belum dipilih" }
  if (tokenMejaBaru === tokenMejaSaatIni) {
    return { error: "Tidak bisa pindah ke meja yang sama" }
  }

  const mejaLama = await getMejaByToken(tokenMejaSaatIni)
  if (!mejaLama) return { error: "Token meja asal tidak valid" }

  const mejaBaru = await getMejaByToken(tokenMejaBaru)
  if (!mejaBaru) return { error: "Meja tujuan tidak ditemukan" }
  if (mejaBaru.statusMeja !== "kosong") {
    return { error: "Meja tujuan sudah terpakai, silahkan pilih meja lain" }
  }

  // Hanya boleh pindah jika pesanan aktif BELUM dibayar.
  // Setelah pembayaran berhasil, meja terkunci → harus konfirmasi kasir.
  const pesananAktif = await prisma.pesanan.findFirst({
    where: {
      mejaId: mejaLama.id,
      statusPembayaran: StatusBayar.menunggu,
      deletedAt: null,
    },
  })
  if (!pesananAktif) {
    return { error: "Tidak ada pesanan aktif yang bisa dipindah" }
  }

  await prisma.$transaction([
    prisma.pesanan.update({
      where: { id: pesananAktif.id },
      data: { mejaId: mejaBaru.id },
    }),
    prisma.meja.update({
      where: { id: mejaLama.id },
      data: { statusMeja: "kosong" },
    }),
    prisma.meja.update({
      where: { id: mejaBaru.id },
      data: { statusMeja: "terpakai" },
    }),
  ])

  await createLog(
    "PINDAH_MEJA",
    `Pesanan #${pesananAktif.id} dipindah dari meja ${mejaLama.nomorMeja} ke meja ${mejaBaru.nomorMeja}`
  )
  await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

  revalidatePath("/dashboard/pesanan")
  revalidatePath(`/${tokenMejaSaatIni}`)
  revalidatePath(`/${tokenMejaBaru}`)
  await bumpVersi('pesanan', 'dashboard', 'meja')

  return { success: true, nomorMejaBaru: mejaBaru.nomorMeja, tokenMejaBaru }
}

export async function updateNamaPelanggan(publicId: string, tokenMeja: string, nama: string) {
  const meja = await getMejaByToken(tokenMeja)
  if (!meja) return { error: "Token meja tidak valid" }

  const pesanan = await prisma.pesanan.findFirst({
    where: { midtransOrderId: publicId, mejaId: meja.id, deletedAt: null },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }

  await prisma.pesanan.update({
    where: { id: pesanan.id },
    data: { namaPelanggan: nama },
  })

  await bumpVersi('pesanan', 'dashboard')

  return { success: true }
}

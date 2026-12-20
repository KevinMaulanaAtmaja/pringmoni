"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { bumpVersi, cachedJSON } from "@/lib/cache"
import { auth } from "@/lib/auth"
import { createLog } from "@/lib/log"
import { triggerPusher, ORDERS_CHANNEL, PESANAN_EVENTS } from "@/lib/pusher"
import {
  REFUND_LIMIT_DAYS,
  REFUND_PENDING_PREFIX,
  REFUND_REJECTED_PREFIX,
  isRefundPending,
  isRefundWithinLimit,
} from "@/lib/refund"
import { StatusPesanan } from "@prisma/client"

export interface RefundBuktiInput {
  url: string
  fileKey?: string | null
}

export interface RefundInfo {
  id: number
  nomorMeja: string
  namaPelanggan: string | null
  totalHarga: number
  statusPesanan: string
  statusPembayaran: string
  metodePembayaran: string | null
  refundCatatan: string | null
  refundedAt: Date | string | null
  refundedByUsername: string | null
  statusRefund: "pending" | "approved" | "rejected" | "none"
  bukti: Array<{ id: number; fotoUrl: string; fileKey: string | null }>
}

function parseRefundStatus(catatan: string | null | undefined, refundedAt?: Date | string | null) {
  if (isRefundPending(catatan, refundedAt)) return "pending" as const
  if (catatan?.startsWith(REFUND_REJECTED_PREFIX)) return "rejected" as const
  if (refundedAt) return "approved" as const
  return "none" as const
}

async function requireKasir() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'cashier') {
    return null
  }
  return session
}

async function requireOwner() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'owner') {
    return null
  }
  return session
}

/**
 * Ambil detail refund sebuah pesanan (kasir & owner boleh lihat).
 */
export async function getRefundInfo(pesananId: number) {
  const session = await auth()
  if (!session?.user || (session.user.role !== 'cashier' && session.user.role !== 'owner')) {
    return { error: "Unauthorized" }
  }

  return cachedJSON(
    { domain: 'pesanan', key: `refund:${pesananId}`, ttl: 10 },
    () => ambilRefundInfo(pesananId)
  )
}

async function ambilRefundInfo(pesananId: number) {
  const pesanan = await prisma.pesanan.findFirst({
    where: { id: pesananId, deletedAt: null },
    include: {
      meja: true,
      refundedBy: true,
      refundBukti: { orderBy: { createdAt: 'asc' } },
    },
  })

  if (!pesanan) return { error: "Pesanan tidak ditemukan" }

  return {
    id: pesanan.id,
    nomorMeja: pesanan.meja.nomorMeja,
    namaPelanggan: pesanan.namaPelanggan,
    totalHarga: Number(pesanan.totalHarga),
    statusPesanan: pesanan.statusPesanan,
    statusPembayaran: pesanan.statusPembayaran,
    metodePembayaran: pesanan.metodePembayaran,
    refundCatatan: pesanan.refundCatatan,
    refundedAt: pesanan.refundedAt,
    refundedByUsername: pesanan.refundedBy?.username || null,
    statusRefund: parseRefundStatus(pesanan.refundCatatan, pesanan.refundedAt),
    bukti: pesanan.refundBukti.map(b => ({
      id: b.id,
      fotoUrl: b.fotoUrl,
      fileKey: b.fileKey,
    })),
  } as RefundInfo
}

/**
 * Kasir mengajukan refund. Wajib disertai minimal 1 bukti foto.
 * Status pesanan & pembayaran tetap berfungsi sampai owner menyetujui.
 * Hanya sekali per pesanan (dan tidak bisa diajukan lagi saat pending/rejected).
 */
export async function ajukanRefund(
  pesananId: number,
  catatan: string,
  bukti: RefundBuktiInput[]
) {
  try {
    const session = await requireKasir()
    if (!session) return { error: "Unauthorized" }

    const trimmedCatatan = catatan?.trim() || ""
    if (trimmedCatatan.length < 3) {
      return { error: "Catatan refund wajib diisi (minimal 3 karakter)" }
    }

    const buktiValid = (bukti || []).filter(b => b?.url)
    if (buktiValid.length === 0) {
      return { error: "Bukti foto refund wajib diunggah minimal 1 foto" }
    }

    const pesanan = await prisma.pesanan.findFirst({
      where: { id: pesananId, deletedAt: null },
    })

    if (!pesanan) return { error: "Pesanan tidak ditemukan" }

    if (pesanan.statusPembayaran === 'refund') {
      return { error: "Pesanan ini sudah di-refund" }
    }

    if (isRefundPending(pesanan.refundCatatan, pesanan.refundedAt)) {
      return { error: "Pengajuan refund sedang menunggu persetujuan owner" }
    }

    if (pesanan.statusPembayaran !== 'berhasil') {
      return { error: "Hanya pesanan yang sudah dibayar yang dapat di-refund" }
    }

    if (pesanan.statusPesanan === 'dibatalkan') {
      return { error: "Pesanan sudah dibatalkan" }
    }

    if (!isRefundWithinLimit(pesanan.createdAt)) {
      return { error: `Refund hanya dapat dilakukan maksimal ${REFUND_LIMIT_DAYS} hari setelah pemesanan` }
    }

    await prisma.$transaction(async (tx) => {
      await tx.refundBukti.deleteMany({ where: { pesananId } })
      await tx.refundBukti.createMany({
        data: buktiValid.map(b => ({
          pesananId,
          fotoUrl: b.url,
          fileKey: b.fileKey || null,
        })),
      })

      await tx.pesanan.update({
        where: { id: pesananId },
        data: {
          refundCatatan: `${REFUND_PENDING_PREFIX}${trimmedCatatan}`,
          refundedAt: null,
          refundedById: null,
          updatedAt: new Date(),
        },
      })
    })

    await createLog(
      'REFUND_ORDER',
      `Pengajuan refund pesanan #${pesananId} (meja ${pesanan.mejaId}) sebesar Rp${Number(pesanan.totalHarga).toLocaleString('id-ID')} menunggu persetujuan owner — ${trimmedCatatan}`
    )

    await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})

    revalidatePath("/dashboard/kasir")
    revalidatePath("/dashboard/pesanan")
    await bumpVersi('pesanan', 'dashboard')

    return { success: true, pending: true }
  } catch (error) {
    console.error("ajukanRefund error:", error)
    return { error: "Terjadi kesalahan saat memproses refund" }
  }
}

/**
 * Daftar pengajuan refund yang menunggu persetujuan owner (hanya owner).
 */
export async function getRefundPendingForOwner() {
  const session = await requireOwner()
  if (!session) return { error: "Unauthorized" as const, items: [] as const }

  const rows = await prisma.pesanan.findMany({
    where: {
      deletedAt: null,
      statusPembayaran: 'berhasil',
      refundedAt: null,
      refundCatatan: { startsWith: REFUND_PENDING_PREFIX },
    },
    include: {
      meja: { select: { nomorMeja: true } },
      refundBukti: { select: { id: true, fotoUrl: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  })

  return {
    items: rows.map(p => ({
      id: p.id,
      nomorMeja: p.meja.nomorMeja,
      namaPelanggan: p.namaPelanggan,
      totalHarga: Number(p.totalHarga),
      createdAt: p.createdAt,
      catatan: p.refundCatatan?.slice(REFUND_PENDING_PREFIX.length) || '',
      bukti: p.refundBukti,
    })),
  }
}

/**
 * Keputusan owner untuk pengajuan refund.
 */
export async function putuskanRefund(
  pesananId: number,
  keputusan: 'approve' | 'reject',
  catatanOwner?: string
) {
  try {
    const session = await requireOwner()
    if (!session) return { error: "Unauthorized" }

    const pesanan = await prisma.pesanan.findFirst({
      where: { id: pesananId, deletedAt: null },
      include: { refundBukti: true },
    })
    if (!pesanan) return { error: "Pesanan tidak ditemukan" }
    if (!isRefundPending(pesanan.refundCatatan, pesanan.refundedAt)) {
      return { error: "Tidak ada pengajuan refund yang menunggu persetujuan" }
    }

    const alasan = (catatanOwner || '').trim()
    const catatanKasir = pesanan.refundCatatan?.slice(REFUND_PENDING_PREFIX.length) || '-'

    const disetujui = keputusan === 'approve'
    const hasilUpdate = await prisma.pesanan.updateMany({
      where: {
        id: pesananId,
        deletedAt: null,
        refundedAt: null,
        refundCatatan: { startsWith: REFUND_PENDING_PREFIX },
      },
      data: disetujui
        ? {
            statusPembayaran: 'refund',
            statusPesanan: 'refund' as StatusPesanan,
            refundCatatan: `Disetujui owner: ${alasan || "refund disetujui"}. Alasan kasir: ${catatanKasir}`,
            refundedAt: new Date(),
            refundedById: parseInt(session.user.id),
            updatedAt: new Date(),
          }
        : {
            refundCatatan: `${REFUND_REJECTED_PREFIX}${alasan || "Pengajuan refund ditolak owner"}. Alasan kasir: ${catatanKasir}`,
            refundedAt: null,
            refundedById: null,
            updatedAt: new Date(),
          },
    })
    if (hasilUpdate.count === 0) {
      return { error: "Pengajuan refund sudah diproses" }
    }

    await createLog(
      'REFUND_ORDER',
      disetujui
        ? `Refund pesanan #${pesananId} DISETUJUI owner ${session.user.username || ""}. Dana Rp${Number(pesanan.totalHarga).toLocaleString('id-ID')} dikembalikan. Alasan kasir: ${catatanKasir}`
        : `Refund pesanan #${pesananId} DITOLAK owner ${session.user.username || ""}. Alasan: ${alasan || "-"}`
    )

    await triggerPusher(ORDERS_CHANNEL, PESANAN_EVENTS.orderUpdated, {})
    revalidatePath("/dashboard/kasir")
    revalidatePath("/dashboard/pesanan")
    await bumpVersi('pesanan', 'dashboard')
    return { success: true }
  } catch (error) {
    console.error("putuskanRefund error:", error)
    return { error: "Gagal memproses keputusan refund" }
  }
}

/**
 * Hapus satu bukti foto refund (kasir). Dipakai sebelum refund disimpan.
 */
export async function deleteRefundBukti(buktiId: number) {
  const session = await requireKasir()
  if (!session) return { error: "Unauthorized" }

  const bukti = await prisma.refundBukti.findUnique({ where: { id: buktiId } })
  if (!bukti) return { error: "Bukti tidak ditemukan" }

  if (bukti.fileKey) {
    try {
      const { UTApi } = await import('uploadthing/server')
      const utapi = new UTApi({ token: process.env.UPLOADTHING_TOKEN })
      await utapi.deleteFiles(bukti.fileKey)
    } catch (error) {
      console.error("Delete refund bukti from UploadThing failed:", error)
    }
  }

  await prisma.refundBukti.delete({ where: { id: buktiId } })

  revalidatePath("/dashboard/kasir")
  await bumpVersi('pesanan')
  return { success: true }
}

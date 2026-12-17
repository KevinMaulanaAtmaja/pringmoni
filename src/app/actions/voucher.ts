'use server';

import prisma from '@/lib/prisma';
import { StatusVoucher } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { cachedJSON, bumpVersi } from '@/lib/cache';
import { createLog } from '@/lib/log';
import { hitungPotonganDiskon, hitungSubtotalVoucher, type VoucherItem } from '@/lib/voucher';

export type VoucherWithUsage = {
  id: number;
  kode: string;
  namaVoucher: string;
  deskripsi: string | null;
  diskonPersen: number;
  minimalBelanja: number;
  statusVoucher: StatusVoucher;
  kategoriIds: number[];
  createdAt: Date | string;
  updatedAt: Date | string | null;
  jumlahDipakai: number;
};

/** Bentuk voucher yang dikirim ke sisi customer (tanpa data internal). */
export type VoucherPublik = {
  id: number;
  kode: string;
  namaVoucher: string;
  deskripsi: string | null;
  diskonPersen: number;
  minimalBelanja: number;
  kategoriIds: number[];
};

export type VoucherInput = {
  kode: string;
  namaVoucher: string;
  deskripsi?: string | null;
  diskonPersen: number;
  minimalBelanja: number;
  statusVoucher?: StatusVoucher;
  kategoriIds?: number[];
};

export type HasilValidasiVoucher = {
  valid: boolean;
  error?: string;
  kode?: string;
  namaVoucher?: string;
  diskonPersen?: number;
  minimalBelanja?: number;
  kategoriIds?: number[];
  potongan?: number;
};

async function requireOwner() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'owner') {
    throw new Error('Unauthorized');
  }
}

function normalisasiKode(kode: string): string {
  return kode.trim().toUpperCase();
}

function validasiInput(data: VoucherInput): string | null {
  if (!data.kode?.trim()) return 'Kode voucher wajib diisi';
  if (data.kode.trim().length > 30) return 'Kode voucher maksimal 30 karakter';
  if (!data.namaVoucher?.trim()) return 'Nama voucher wajib diisi';
  if (data.namaVoucher.trim().length > 100) return 'Nama voucher maksimal 100 karakter';
  if (!Number.isInteger(data.diskonPersen) || data.diskonPersen < 1 || data.diskonPersen > 100) {
    return 'Diskon harus berupa bilangan bulat antara 1 sampai 100';
  }
  if (!Number.isFinite(data.minimalBelanja) || data.minimalBelanja < 0) {
    return 'Minimal belanja tidak boleh negatif';
  }
  return null;
}

/** Daftar voucher untuk halaman management owner. */
export async function getVoucherList(): Promise<VoucherWithUsage[]> {
  await requireOwner();
  return cachedJSON(
    { domain: 'voucher', key: 'list', ttl: 120 },
    async () => {
      const vouchers = await prisma.voucher.findMany({
        where: { deletedAt: null },
        include: { _count: { select: { pesanan: true } } },
        orderBy: { createdAt: 'desc' },
      });
      return vouchers.map((v) => ({
        id: v.id,
        kode: v.kode,
        namaVoucher: v.namaVoucher,
        deskripsi: v.deskripsi,
        diskonPersen: v.diskonPersen,
        minimalBelanja: Number(v.minimalBelanja),
        statusVoucher: v.statusVoucher,
        kategoriIds: v.kategoriIds ?? [],
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
        jumlahDipakai: v._count.pesanan,
      }));
    }
  );
}

/** Voucher aktif yang bisa dipilih customer (publik, tanpa auth). */
export async function getVoucherAktif(): Promise<VoucherPublik[]> {
  return cachedJSON(
    { domain: 'voucher', key: 'aktif', ttl: 120 },
    async () => {
      const vouchers = await prisma.voucher.findMany({
        where: { deletedAt: null, statusVoucher: 'aktif' },
        select: {
          id: true,
          kode: true,
          namaVoucher: true,
          deskripsi: true,
          diskonPersen: true,
          minimalBelanja: true,
          kategoriIds: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return vouchers.map((v) => ({
        ...v,
        minimalBelanja: Number(v.minimalBelanja),
      }));
    }
  );
}

/**
 * Validasi kode voucher untuk customer.
 * Validasi minimum belanja dan perhitungan diskon selalu diulang di server
 * ketika pesanan dibuat, nilai dari client tidak pernah dipercaya.
 */
export async function validateVoucher(
  kode: string,
  subtotal: number,
  items: VoucherItem[] = [],
): Promise<HasilValidasiVoucher> {
  const kodeNormal = normalisasiKode(kode || '');
  if (!kodeNormal) {
    return { valid: false, error: 'Kode voucher tidak boleh kosong' };
  }

  const voucher = await prisma.voucher.findFirst({
    where: { kode: kodeNormal, deletedAt: null },
  });

  if (!voucher) {
    return { valid: false, error: 'Kode voucher tidak ditemukan' };
  }
  if (voucher.statusVoucher !== 'aktif') {
    return { valid: false, error: 'Voucher sedang tidak aktif' };
  }

  const kategoriIds = voucher.kategoriIds ?? [];
  const subtotalVoucher = items.length > 0
    ? hitungSubtotalVoucher(items, kategoriIds)
    : subtotal;
  if (subtotalVoucher < Number(voucher.minimalBelanja)) {
    return {
      valid: false,
      error: kategoriIds.length > 0
        ? `Minimal belanja kategori terpilih Rp ${Number(voucher.minimalBelanja).toLocaleString('id-ID')}`
        : `Minimal belanja voucher ini Rp ${Number(voucher.minimalBelanja).toLocaleString('id-ID')}`,
    };
  }
  if (items.length > 0 && kategoriIds.length > 0 && subtotalVoucher === 0) {
    return { valid: false, error: 'Voucher hanya berlaku untuk kategori tertentu' };
  }

  return {
    valid: true,
    kode: voucher.kode,
    namaVoucher: voucher.namaVoucher,
    diskonPersen: voucher.diskonPersen,
    minimalBelanja: Number(voucher.minimalBelanja),
    kategoriIds,
    potongan: hitungPotonganDiskon(subtotalVoucher, voucher.diskonPersen),
  };
}

export async function createVoucher(data: VoucherInput) {
  await requireOwner();

  const error = validasiInput(data);
  if (error) return { error };

  const kode = normalisasiKode(data.kode);
  const existing = await prisma.voucher.findUnique({ where: { kode } });

  if (existing && !existing.deletedAt) {
    return { error: 'Kode voucher sudah digunakan' };
  }

  const dataSimpan = {
    kode,
    namaVoucher: data.namaVoucher.trim(),
    deskripsi: data.deskripsi?.trim() || null,
    diskonPersen: data.diskonPersen,
    minimalBelanja: data.minimalBelanja,
    statusVoucher: data.statusVoucher ?? ('aktif' as StatusVoucher),
    kategoriIds: data.kategoriIds ?? [],
  };

  const voucher = existing
    ? await prisma.voucher.update({
        where: { id: existing.id },
        data: { ...dataSimpan, deletedAt: null },
      })
    : await prisma.voucher.create({ data: dataSimpan });

  await createLog(
    'MANAGE_VOUCHER',
    `Membuat voucher ${voucher.kode} (${voucher.diskonPersen}%, min Rp ${Number(voucher.minimalBelanja).toLocaleString('id-ID')})`
  );

  revalidatePath('/dashboard/menu');
  revalidatePath('/', 'layout');
  await bumpVersi('voucher');
  return { success: true, id: voucher.id };
}

export async function updateVoucher(id: number, data: VoucherInput) {
  await requireOwner();

  const error = validasiInput(data);
  if (error) return { error };

  const kode = normalisasiKode(data.kode);
  const bentrok = await prisma.voucher.findFirst({
    where: { kode, id: { not: id }, deletedAt: null },
  });
  if (bentrok) {
    return { error: 'Kode voucher sudah digunakan' };
  }

  const voucher = await prisma.voucher.update({
    where: { id },
    data: {
      kode,
      namaVoucher: data.namaVoucher.trim(),
      deskripsi: data.deskripsi?.trim() || null,
      diskonPersen: data.diskonPersen,
      minimalBelanja: data.minimalBelanja,
      ...(data.kategoriIds ? { kategoriIds: data.kategoriIds } : {}),
      ...(data.statusVoucher ? { statusVoucher: data.statusVoucher } : {}),
    },
  });

  await createLog('MANAGE_VOUCHER', `Mengubah voucher ${voucher.kode}`);

  revalidatePath('/dashboard/menu');
  revalidatePath('/', 'layout');
  await bumpVersi('voucher');
  return { success: true, id: voucher.id };
}

export async function setStatusVoucher(id: number, status: StatusVoucher) {
  await requireOwner();

  const voucher = await prisma.voucher.update({
    where: { id },
    data: { statusVoucher: status },
  });

  await createLog(
    'MANAGE_VOUCHER',
    `Mengubah status voucher ${voucher.kode} menjadi ${status}`
  );

  revalidatePath('/dashboard/menu');
  revalidatePath('/', 'layout');
  await bumpVersi('voucher');
  return { success: true };
}

export async function deleteVoucher(id: number) {
  await requireOwner();

  const voucher = await prisma.voucher.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await createLog('MANAGE_VOUCHER', `Menghapus voucher ${voucher.kode}`);

  revalidatePath('/dashboard/menu');
  revalidatePath('/', 'layout');
  await bumpVersi('voucher');
  return { success: true };
}

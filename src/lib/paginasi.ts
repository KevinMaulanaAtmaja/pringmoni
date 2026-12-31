export const UKURAN_HALAMAN = 5

export interface FilterHalaman {
  search?: string
  role?: string
  status?: string
  kategori?: string
  kategoriId?: number | string
  lokasi?: string
  tipe?: string
  userName?: string
  aksi?: string[]
  period?: string
  kasirUsername?: string
  kode?: string
  idPesanan?: string
}

export interface OpsiHalaman {
  halaman?: number
  ukuran?: number
  filter?: FilterHalaman
}

export interface HasilHalaman<T> {
  items: T[]
  total: number
  halaman: number
  punyaLebih: boolean
}

export interface HasilHalamanOpsional<T> {
  items: T[]
  total?: number
  punyaLebih?: boolean
}

export function opsiHalaman(opsi?: OpsiHalaman) {
  const halaman = Math.max(1, Math.floor(opsi?.halaman ?? 1))
  const ukuran = Math.min(100, Math.max(1, Math.floor(opsi?.ukuran ?? UKURAN_HALAMAN)))
  return { halaman, ukuran, skip: (halaman - 1) * ukuran, take: ukuran }
}

export function buatHasilHalaman<T>(
  items: T[],
  total: number,
  halaman: number,
  ukuran: number
): HasilHalaman<T> {
  return {
    items,
    total,
    halaman,
    punyaLebih: halaman * ukuran < total,
  }
}

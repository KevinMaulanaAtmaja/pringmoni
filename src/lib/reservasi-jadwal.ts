/**
 * Jadwal tetap reservasi (tanpa pengaturan owner).
 * Semua jam dalam menit sejak 00:00 agar validasi konsisten di client & server.
 */

export const JAM_BUKA_RESERVASI_MENIT = 13 * 60
export const JAM_TUTUP_RESERVASI_MENIT = 21 * 60
export const BATAS_KEDATANGAN_RESERVASI_MENIT = 20 * 60 + 30
export const INTERVAL_SLOT_RESERVASI_MENIT = 30
export const MAKS_HARI_KE_DEPAN = 7

export interface JamOperasionalReservasi {
  buka: number
  tutup: number
  istirahatMulai: number
  istirahatSelesai: number
}

export const DEFAULT_JAM_OPERASIONAL: JamOperasionalReservasi = {
  buka: JAM_BUKA_RESERVASI_MENIT,
  tutup: JAM_TUTUP_RESERVASI_MENIT,
  istirahatMulai: 12 * 60,
  istirahatSelesai: JAM_BUKA_RESERVASI_MENIT,
}

export function formatMenit(menit: number): string {
  const jam = Math.floor(menit / 60) % 24
  const sisa = menit % 60
  return `${String(jam).padStart(2, "0")}:${String(sisa).padStart(2, "0")}`
}

export const SLOT_RESERVASI: string[] = (() => {
  const slots: string[] = []
  for (
    let menit = JAM_BUKA_RESERVASI_MENIT;
    menit <= BATAS_KEDATANGAN_RESERVASI_MENIT;
    menit += INTERVAL_SLOT_RESERVASI_MENIT
  ) {
    slots.push(formatMenit(menit))
  }
  return slots
})()

export function jamDalamIstirahat(
  menit: number,
  jam: JamOperasionalReservasi
): boolean {
  if (jam.istirahatMulai >= jam.istirahatSelesai) return false
  return menit >= jam.istirahatMulai && menit < jam.istirahatSelesai
}

export function batasKedatanganReservasi(jam: JamOperasionalReservasi): number {
  const batas = Math.min(
    BATAS_KEDATANGAN_RESERVASI_MENIT,
    jam.tutup - INTERVAL_SLOT_RESERVASI_MENIT
  )
  return Math.max(jam.buka, batas)
}

export function daftarSlotReservasi(jam: JamOperasionalReservasi): string[] {
  const slots: string[] = []
  const batas = batasKedatanganReservasi(jam)
  for (
    let menit = jam.buka;
    menit <= batas;
    menit += INTERVAL_SLOT_RESERVASI_MENIT
  ) {
    if (!jamDalamIstirahat(menit, jam)) slots.push(formatMenit(menit))
  }
  return slots
}

export type PeriodeJam = "Pagi" | "Siang" | "Sore" | "Malam"

export function periodeJam(jam: string): PeriodeJam {
  const jamAngka = Number(jam.slice(0, 2))
  if (jamAngka < 10) return "Pagi"
  if (jamAngka < 15) return "Siang"
  if (jamAngka < 18) return "Sore"
  return "Malam"
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

export function menitDariTanggal(date: Date): number {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS)
  return wib.getUTCHours() * 60 + wib.getUTCMinutes()
}

export function awalHari(date: Date = new Date()): Date {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS)
  wib.setUTCHours(0, 0, 0, 0)
  return new Date(wib.getTime() - WIB_OFFSET_MS)
}

export function akhirHari(date: Date): Date {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS)
  wib.setUTCHours(23, 59, 59, 999)
  return new Date(wib.getTime() - WIB_OFFSET_MS)
}

/**
 * Batas akhir rentang reservasi: akhir hari H+MAKS_HARI_KE_DEPAN.
 * Hari ini dihitung sebagai hari ke-0, sehingga tersedia 8 tanggal
 * (hari ini s/d H+7) dan bukan 7×24 jam sejak waktu sekarang.
 */
export function batasAkhirReservasi(now: Date = new Date()): Date {
  const d = new Date(awalHari(now).getTime() + MAKS_HARI_KE_DEPAN * 24 * 60 * 60 * 1000)
  return akhirHari(d)
}

export function validasiWaktuKedatangan(
  date: Date,
  now: Date = new Date(),
  jam: JamOperasionalReservasi = DEFAULT_JAM_OPERASIONAL
): string | null {
  if (Number.isNaN(date.getTime())) return "Waktu kedatangan tidak valid"
  if (date.getTime() < now.getTime() - 5 * 60 * 1000) {
    return "Waktu kedatangan sudah lewat"
  }
  if (date.getTime() > batasAkhirReservasi(now).getTime()) {
    return `Waktu kedatangan maksimal ${MAKS_HARI_KE_DEPAN} hari ke depan`
  }

  const menit = menitDariTanggal(date)
  const batas = batasKedatanganReservasi(jam)
  if (menit < jam.buka || menit > batas) {
    return `Jam kedatangan harus antara ${formatMenit(jam.buka)} dan ${formatMenit(batas)}`
  }
  if (jamDalamIstirahat(menit, jam)) {
    return `Jam istirahat ${formatMenit(jam.istirahatMulai)}–${formatMenit(jam.istirahatSelesai)} tidak tersedia untuk reservasi`
  }
  if ((menit - jam.buka) % INTERVAL_SLOT_RESERVASI_MENIT !== 0) {
    return "Pilih jam kedatangan yang tersedia"
  }
  return null
}

/**
 * Batas konfirmasi DP = kedatangan + expiry, tetapi tidak boleh melewati jam tutup.
 */
export function hitungBatasKonfirmasi(
  waktuKedatangan: Date,
  expiryJam: number,
  jam: JamOperasionalReservasi = DEFAULT_JAM_OPERASIONAL
): Date {
  const expiry = new Date(waktuKedatangan.getTime() + expiryJam * 60 * 60 * 1000)
  const tutup = new Date(waktuKedatangan)
  tutup.setHours(0, 0, 0, 0)
  tutup.setMinutes(jam.tutup)
  return expiry.getTime() > tutup.getTime() ? tutup : expiry
}

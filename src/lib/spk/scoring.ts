import type { RekomendasiMenu, StatistikRekomendasi } from "@/types"
import { rekomendasiCBF, type KriteriaSaran, type MenuBahanData } from "./cbf"
import { matriksTersedia, skorSosial } from "./cf"

export interface MenuPenilaian extends MenuBahanData {
  statusMenu: string
  stokManual: number
  deletedAt?: Date | null
}

export interface OpsiRanking {
  lokasi?: string
  topN?: number
  mood?: string
}

export const BOBOT_HYBRID = { cbf: 0.6, cf: 0.3, stok: 0.1 } as const
export const BOBOT_CBF_SAJA = { cbf: 0.9, cf: 0, stok: 0.1 } as const

type BobotHybrid = Readonly<{ cbf: number; cf: number; stok: number }>

function clamp01(nilai: number): number {
  if (!Number.isFinite(nilai)) return 0
  return Math.min(1, Math.max(0, nilai))
}

export function bobotEfektif(): BobotHybrid {
  return matriksTersedia() ? BOBOT_HYBRID : BOBOT_CBF_SAJA
}

export function lolosGate(menu: MenuPenilaian, lokasi?: string): boolean {
  if (menu.statusMenu !== "tersedia") return false
  if (menu.stokManual <= 0) return false
  if (menu.deletedAt) return false
  if (lokasi && menu.lokasi !== lokasi) return false
  return true
}

export function skorStok(menu: MenuPenilaian, stokMaksimum: number): number {
  if (stokMaksimum <= 0) return 0
  return clamp01(menu.stokManual / stokMaksimum)
}

export function skorHybrid(cbf: number, cf: number, stok: number, bobot: BobotHybrid = bobotEfektif()): number {
  return clamp01(bobot.cbf * clamp01(cbf) + bobot.cf * clamp01(cf) + bobot.stok * clamp01(stok))
}

function normalisasiTag(nilai: string): string {
  return nilai.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

function alasanMenu(
  menu: MenuPenilaian,
  rincian: { cbf: number; cf: number },
  kriteria: KriteriaSaran,
  mood?: string
): string {
  const dipilih = new Set((kriteria.tags ?? []).map(normalisasiTag))
  const indeks = (menu.tags ?? []).findIndex((tag) => dipilih.has(normalisasiTag(tag)))
  if (indeks >= 0) {
    const nama = menu.tagNama?.[indeks] ?? menu.tags?.[indeks] ?? "tag pilihan"
    return `Cocok dengan ${nama}`
  }
  if (rincian.cf >= 0.35 && rincian.cf >= rincian.cbf) {
    return "Mirip dengan menu populer"
  }
  if (mood && mood !== "netral") {
    return `Cocok dengan mood ${mood}`
  }
  if (rincian.cbf >= 0.3) {
    return "Sesuai kriteria Anda"
  }
  return "Pilihan yang tersedia"
}

export function rangkumanStatistik(
  hasil: RekomendasiMenu[],
  bobot: BobotHybrid,
  cfAktif: boolean
): StatistikRekomendasi {
  const jumlah = hasil.length
  const rataRata = jumlah > 0
    ? {
        cbf: hasil.reduce((total, item) => total + item.rincian.cbf, 0) / jumlah,
        cf: hasil.reduce((total, item) => total + item.rincian.cf, 0) / jumlah,
        stok: hasil.reduce((total, item) => total + item.rincian.stok, 0) / jumlah,
      }
    : { cbf: 0, cf: 0, stok: 0 }

  return {
    jumlahKandidat: jumlah,
    cfAktif,
    rataRata,
    bobot: { cbf: bobot.cbf, cf: bobot.cf, stok: bobot.stok },
  }
}

export function rankingHybrid(
  kriteria: KriteriaSaran,
  katalog: MenuPenilaian[],
  opsi: OpsiRanking = {}
): RekomendasiMenu[] {
  const kandidat = katalog.filter((menu) => lolosGate(menu, opsi.lokasi))
  if (kandidat.length === 0) {
    return []
  }

  const hasilCBF = rekomendasiCBF(kriteria, kandidat)
  const petaCBF = new Map(hasilCBF.map((item) => [item.menuId, clamp01(item.skor)]))
  const seedTop3 = hasilCBF.slice(0, 3).map((item) => item.menuId)
  const stokMaksimum = Math.max(...kandidat.map((menu) => menu.stokManual), 1)
  const bobot = bobotEfektif()
  const pakaiCF = matriksTersedia()

  return kandidat
    .map((menu): RekomendasiMenu => {
      const cbf = petaCBF.get(menu.id) ?? 0
      const cf = pakaiCF ? clamp01(skorSosial(menu.id, seedTop3)) : 0
      const stok = skorStok(menu, stokMaksimum)
      const rincian = { cbf, cf, stok }
      return {
        menuId: menu.id,
        skor: skorHybrid(cbf, cf, stok, bobot),
        rincian,
        alasanSingkat: alasanMenu(menu, rincian, kriteria, opsi.mood),
      }
    })
    .sort((a, b) => b.skor - a.skor)
    .slice(0, opsi.topN ?? 4)
}

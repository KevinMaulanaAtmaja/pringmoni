"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Banknote,
  CheckCircle2,
  Clock,
  LogOut,
  Timer,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react"
import { bukaShift, getShiftAktif, tutupShift } from "@/app/actions/shift"
import type { ShiftLainAktif, SaranUangAwalSendiri } from "@/app/actions/shift"
import type { ShiftAktif } from "@/types"

const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`

type SaranUangAwal = {
  shiftId: number
  nominal: number
  dariKasir: string
}

type HasilShiftAktif = {
  shift: ShiftAktif | null
  canManage: boolean
  saranUangAwal: SaranUangAwal | null
  saranUangAwalSendiri: SaranUangAwalSendiri | null
  shiftLainAktif: ShiftLainAktif | null
}

type RingkasanTutupShift = {
  totalTransaksi: number
  totalPendapatan: number
  totalTunai: number
  totalNonTunai: number
  totalKasKeluar: number
  uangHarapAkhir: number
  selisihKas: number
  uangAkhirFisik: number
  uangAwalShift: number
}

/**
 * Key sessionStorage untuk menyimpan ringkasan tutup shift terakhir.
 * Dipakai supaya catatan tetap tampil walau komponen ter-remount (mis. refresh data).
 */
const KEY_RINGKASAN = "pringmoni:ringkasan-tutup-shift"

function bacaRingkasanTersimpan(): RingkasanTutupShift | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(KEY_RINGKASAN)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RingkasanTutupShift
    return typeof parsed?.uangAkhirFisik === "number" ? parsed : null
  } catch {
    return null
  }
}

function simpanRingkasan(ringkasan: RingkasanTutupShift | null) {
  if (typeof window === "undefined") return
  try {
    if (ringkasan) {
      window.sessionStorage.setItem(KEY_RINGKASAN, JSON.stringify(ringkasan))
    } else {
      window.sessionStorage.removeItem(KEY_RINGKASAN)
    }
  } catch {
    // storage penuh / diblokir — abaikan, catatan tetap tampil di memori
  }
}

function durasiLabel(dariIso: string): string {
  const selisih = Date.now() - new Date(dariIso).getTime()
  const totalMenit = Math.max(0, Math.floor(selisih / 60000))
  const jam = Math.floor(totalMenit / 60)
  const menit = totalMenit % 60
  if (jam === 0) return `${menit} menit`
  return `${jam} jam ${menit} menit`
}

function jamLabel(iso: string | null): string {
  if (!iso) return "-"
  return new Date(iso).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

/**
 * Panel shift kasir.
 *
 * Hanya dirender untuk role kasir — owner/waiter mendapat `canManage: false`
 * sehingga tidak pernah melihat tombol buka/tutup shift.
 */
export function ShiftKasirPanel({
  onShiftChange,
}: {
  onShiftChange?: () => void
}) {
  const [data, setData] = useState<HasilShiftAktif | null>(null)
  const [loading, setLoading] = useState(true)
  const [sudahMuat, setSudahMuat] = useState(false)
  const [dialogBuka, setDialogBuka] = useState(false)
  const [dialogTutup, setDialogTutup] = useState(false)
  const [dialogReopen, setDialogReopen] = useState(false)
  const [reopenInfo, setReopenInfo] = useState<{
    pesan: string
    shiftTertutup: { id: number; waktuKeluar: string | null; uangAkhir: number | null }
  } | null>(null)
  const [uangAwal, setUangAwal] = useState("")
  const [uangAkhir, setUangAkhir] = useState("")
  const [keterangan, setKeterangan] = useState("")
  const [sumberShiftId, setSumberShiftId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ringkasan, setRingkasan] = useState<RingkasanTutupShift | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [pakaiSisaSebelumnya, setPakaiSisaSebelumnya] = useState(true)
  const ringkasanSudahInit = useRef(false)

  // Catatan tutup shift hanya hilang saat kasir menekan tombol X.
  // Disimpan di sessionStorage agar tetap tampil walau komponen ter-remount.
  useEffect(() => {
    if (!ringkasanSudahInit.current) {
      ringkasanSudahInit.current = true
      const tersimpan = bacaRingkasanTersimpan()
      if (tersimpan) setRingkasan(tersimpan)
      return
    }
    simpanRingkasan(ringkasan)
  }, [ringkasan])

  const muatShift = useCallback(async () => {
    try {
      const hasil = await getShiftAktif()
      if ('error' in hasil) {
        setError(hasil.error)
      } else {
        setData(hasil)
      }
    } catch {
      setError("Gagal memuat data shift")
    } finally {
      setLoading(false)
      setSudahMuat(true)
    }
  }, [])

  useEffect(() => {
    muatShift()
  }, [muatShift])

  // Total berjalan berubah setiap ada pembayaran, jadi disegarkan berkala.
  useEffect(() => {
    if (!data?.shift) return
    const interval = setInterval(muatShift, 15000)
    return () => clearInterval(interval)
  }, [data?.shift, muatShift])

  if (!sudahMuat && loading) {
    return (
      <div className="bg-white border-2 border-gray-200 rounded-xl p-6 space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    )
  }
  if (!data?.canManage) return null

  const shift = data.shift
  const uangHarapAkhir = shift ? shift.uangAwal + shift.totalTunai - shift.totalKasKeluar : 0
  const saran = data.saranUangAwal
  const modalDariSaran = saran !== null && sumberShiftId === saran.shiftId
  const saranSendiri = data.saranUangAwalSendiri
  const shiftLainAktif = data.shiftLainAktif

  async function submitBuka(konfirmasiReopen = false) {
    const nominal = Number(uangAwal.replace(/\D/g, ""))
    if (!nominal || nominal <= 0) {
      setError("Masukkan uang awal lebih dari 0")
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const sumber = pakaiSisaSebelumnya ? sumberShiftId : null
      const hasil = await bukaShift(nominal, sumber, konfirmasiReopen)

      if ("perluKonfirmasiReopen" in hasil) {
        setReopenInfo({ pesan: hasil.pesan, shiftTertutup: hasil.shiftTertutup })
        setDialogBuka(false)
        setDialogReopen(true)
        return
      }

      if ('error' in hasil) {
        setError(hasil.error)
        setDialogBuka(true)
        return
      }

      setDialogBuka(false)
      setDialogReopen(false)
      setReopenInfo(null)
      setUangAwal("")
      setSumberShiftId(null)
      setPakaiSisaSebelumnya(true)
      setRingkasan(null)
      await muatShift()
      onShiftChange?.()
    } catch {
      setError("Gagal membuka shift.")
      setDialogBuka(true)
    } finally {
      setSubmitting(false)
    }
  }

  async function submitTutup() {
    const nominal = Number(uangAkhir.replace(/\D/g, ""))
    if (!nominal || nominal <= 0) {
      setError("Masukkan uang akhir yang dihitung fisik")
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const hasil = await tutupShift(nominal, keterangan, true)

      if ('error' in hasil) {
        setError(hasil.error)
        return
      }

      if (!('success' in hasil)) {
        setError("Gagal menutup shift. Silakan coba lagi.")
        return
      }

      setDialogTutup(false)
      setKeterangan("")
      setRingkasan({
        ...hasil.ringkasan,
        uangAkhirFisik: nominal,
        uangAwalShift: shift?.uangAwal ?? 0,
      })
      await muatShift()
      onShiftChange?.()
    } catch {
      setError("Gagal menutup shift.")
    } finally {
      setSubmitting(false)
    }
  }

  function bukaDialogTutup() {
    setUangAkhir(String(Math.round(uangHarapAkhir)))
    setKeterangan("")
    setError(null)
    setDialogTutup(true)
  }

  function bukaDialogBuka(pakaiSaranArg = false) {
    if (shiftLainAktif) return
    if (pakaiSaranArg && saran) {
      setUangAwal(String(saran.nominal))
      setSumberShiftId(saran.shiftId)
      setPakaiSisaSebelumnya(true)
    } else if (saranSendiri) {
      setUangAwal(String(saranSendiri.nominal))
      setSumberShiftId(null)
      setPakaiSisaSebelumnya(false)
    } else {
      setUangAwal("")
      setSumberShiftId(null)
      setPakaiSisaSebelumnya(true)
    }
    setError(null)
    setDialogBuka(true)
  }

  function pilihSaran() {
    if (!saran) return
    setUangAwal(String(saran.nominal))
    setSumberShiftId(saran.shiftId)
    setPakaiSisaSebelumnya(true)
  }

  function pilihSaranSendiri() {
    if (!saranSendiri) return
    setUangAwal(String(saranSendiri.nominal))
    setSumberShiftId(null)
    setPakaiSisaSebelumnya(false)
  }

  const selisihPreview = Number(uangAkhir.replace(/\D/g, "")) - uangHarapAkhir

  return (
    <>
      {ringkasan && (
        <div className="bg-emerald-50 border-2 border-emerald-200 rounded-xl p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-emerald-900">Shift ditutup</p>
            <div className="bg-white rounded-lg p-3 mt-2 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Transaksi</span>
                <span className="font-medium">{ringkasan.totalTransaksi}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Pendapatan</span>
                <span className="font-medium">{rupiah(ringkasan.totalPendapatan)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Awal</span>
                <span className="font-medium">{rupiah(ringkasan.uangAwalShift)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Tunai</span>
                <span className="font-medium">{rupiah(ringkasan.totalTunai)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Non-tunai</span>
                <span className="font-medium">{rupiah(ringkasan.totalNonTunai)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Kas keluar</span>
                <span className="font-medium">{rupiah(ringkasan.totalKasKeluar)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Harusnya</span>
                <span>{rupiah(ringkasan.uangHarapAkhir)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Fisik</span>
                <span>{rupiah(ringkasan.uangAkhirFisik)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Selisih</span>
                <span
                  className={
                    ringkasan.selisihKas === 0
                      ? "text-emerald-700"
                      : ringkasan.selisihKas > 0
                        ? "text-red-700"
                        : "text-emerald-700"
                  }
                >
                  {ringkasan.selisihKas === 0
                    ? "Sesuai"
                    : ringkasan.selisihKas > 0
                      ? `Lebih ${rupiah(ringkasan.selisihKas)}`
                      : `Kurang ${rupiah(Math.abs(ringkasan.selisihKas))}`}
                </span>
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setRingkasan(null)}
            className="text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900 shrink-0"
            aria-label="Tutup ringkasan"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {shift ? (
        <div className="bg-emerald-50 border-2 border-emerald-200 rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold text-emerald-900">Shift Aktif</p>
                <span className="inline-flex items-center gap-1 text-xs bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" />
                  Masuk {jamLabel(shift.waktuMasuk)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs bg-white text-emerald-700 border border-emerald-300 px-2 py-0.5 rounded-full">
                  <Timer className="w-3 h-3" />
                  {durasiLabel(shift.waktuMasuk)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-1 mt-2 text-sm">
                <p className="text-emerald-900">
                  <span className="text-emerald-700">Awal: </span>
                  <span className="font-medium">{rupiah(shift.uangAwal)}</span>
                </p>
                <p className="text-emerald-900">
                  <span className="text-emerald-700">Transaksi: </span>
                  <span className="font-medium">{shift.totalTransaksi}</span>
                </p>
                <p className="text-emerald-900">
                  <span className="text-emerald-700">Tunai: </span>
                  <span className="font-medium">{rupiah(shift.totalTunai)}</span>
                </p>
                <p className="text-emerald-900">
                  <span className="text-emerald-700">Non-tunai: </span>
                  <span className="font-medium">{rupiah(shift.totalNonTunai)}</span>
                </p>
              </div>
            </div>
          </div>
          <Button
            onClick={bukaDialogTutup}
            className="border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800 shrink-0"
            variant="outline"
          >
            <LogOut className="w-5 h-5 mr-2" />
            Tutup Shift
          </Button>
        </div>
      ) : (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-amber-900">Shift belum dibuka</p>
                <p className="text-sm text-amber-800 mt-0.5">
                  Masukkan uang awal yang ada di laci kas sebelum mulai bertransaksi.
                </p>
              </div>
            </div>
            <Button
              size="lg"
              onClick={() => bukaDialogBuka(false)}
              className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
              disabled={!!shiftLainAktif}
            >
              <Wallet className="w-5 h-5 mr-2" />
              Buka Shift
            </Button>
          </div>

          {shiftLainAktif && (
            <div className="rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
              <p className="font-semibold text-red-900">Shift masih dipakai</p>
              <p>
                Kasir {shiftLainAktif.kasirUsername}
                {shiftLainAktif.slotNama ? ` · ${shiftLainAktif.slotNama}` : ""} masih aktif. Tutup dulu sebelum membuka shift.
              </p>
            </div>
          )}

          {(saran || saranSendiri) && !shiftLainAktif && (
            <div className="rounded-lg border border-emerald-300 bg-white p-3">
              <p className="text-sm font-medium text-emerald-900">Uang awal disarankan</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {saran && (
                  <Button
                    size="sm"
                    onClick={() => bukaDialogBuka(true)}
                    className="bg-amber-600 text-white hover:bg-amber-700"
                  >
                    <Banknote className="mr-1 size-4" aria-hidden="true" />
                    Dari {saran.dariKasir} · {rupiah(saran.nominal)}
                  </Button>
                )}
                {saranSendiri && !saran && (
                  <Button
                    size="sm"
                    onClick={() => bukaDialogBuka(false)}
                    className="bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    <Banknote className="mr-1 size-4" aria-hidden="true" />
                    Uang sendiri · {rupiah(saranSendiri.nominal)}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Buka Shift */}
      <Dialog open={dialogBuka} onOpenChange={setDialogBuka}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Buka shift</DialogTitle>
            <DialogDescription>Masukkan uang fisik di laci sebelum bertransaksi.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="uangAwal">Uang awal</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                  Rp
                </span>
                <Input
                  id="uangAwal"
                  type="text"
                  inputMode="numeric"
                  value={uangAwal}
                  onChange={(e) => setUangAwal(e.target.value.replace(/\D/g, ""))}
                  onFocus={(e) => e.target.select()}
                  onBlur={(e) => {
                    const val = e.target.value.replace(/\D/g, "")
                    if (val && val.length < 3) setUangAwal(val + "000")
                  }}
                  placeholder="000"
                  className="pl-9 text-lg font-semibold"
                  autoFocus
                />
              </div>
              {uangAwal && <p className="text-sm text-gray-500">{rupiah(Number(uangAwal))}</p>}
            </div>

            {(saran || saranSendiri) && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-600">Saran uang awal</p>
                <div className="flex flex-wrap gap-2">
                  {saran && (
                    <Button type="button" size="sm" onClick={pilihSaran} aria-pressed={modalDariSaran}>
                      {modalDariSaran ? (
                        <CheckCircle2 className="mr-1 size-4" aria-hidden="true" />
                      ) : (
                        <Banknote className="mr-1 size-4" aria-hidden="true" />
                      )}
                      {saran.dariKasir} · {rupiah(saran.nominal)}
                    </Button>
                  )}
                  {saranSendiri && (
                    <Button
                      type="button"
                      size="sm"
                      variant={!modalDariSaran ? "default" : "outline"}
                      onClick={pilihSaranSendiri}
                      aria-pressed={!pakaiSisaSebelumnya && sumberShiftId === null}
                    >
                      <Wallet className="mr-1 size-4" aria-hidden="true" />
                      Sendiri · {rupiah(saranSendiri.nominal)}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2" role="alert">
                {error}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setDialogBuka(false)}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              onClick={() => submitBuka()}
              disabled={submitting}
              className="flex-1 bg-emerald-700 hover:bg-emerald-800"
            >
              {submitting ? "Menyimpan..." : "Buka Shift"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi buka ulang shift di slot yang sudah ditutup hari ini */}
      <Dialog open={dialogReopen} onOpenChange={setDialogReopen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Buka ulang shift?</DialogTitle>
            <DialogDescription>Slot ini sudah ditutup hari ini. Buka lagi akan membuat shift baru.</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              {reopenInfo?.pesan}
            </div>
            <div className="rounded-lg bg-gray-50 p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-600">Uang awal baru</span>
                <span className="font-semibold">{rupiah(Number(uangAwal || 0))}</span>
              </div>
              {reopenInfo?.shiftTertutup.uangAkhir != null && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Uang akhir sebelumnya</span>
                  <span className="font-semibold">
                    {rupiah(reopenInfo.shiftTertutup.uangAkhir)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setDialogReopen(false)
                setReopenInfo(null)
                setDialogBuka(true)
              }}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              onClick={() => {
                setDialogReopen(false)
                setReopenInfo(null)
                submitBuka(true)
              }}
              disabled={submitting}
              className="flex-1 bg-amber-600 hover:bg-amber-700"
            >
              {submitting ? "Menyimpan..." : "Ya, buka ulang"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tutup Shift */}
      <Dialog open={dialogTutup} onOpenChange={setDialogTutup}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tutup shift</DialogTitle>
            <DialogDescription>Masukkan uang fisik di laci.</DialogDescription>
          </DialogHeader>

          {shift && (
            <div className="space-y-3 py-2">
              <div className="bg-gray-50 rounded-lg p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Awal</span>
                  <span className="font-medium">{rupiah(shift.uangAwal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Transaksi</span>
                  <span className="font-medium">{shift.totalTransaksi}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tunai</span>
                  <span className="font-medium">{rupiah(shift.totalTunai)}</span>
                </div>
                <div className="flex justify-between border-t pt-1 font-semibold">
                  <span>Harusnya</span>
                  <span>{rupiah(uangHarapAkhir)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="uangAkhir">Uang akhir</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                    Rp
                  </span>
                  <Input
                    id="uangAkhir"
                    type="text"
                    inputMode="numeric"
                    value={uangAkhir}
                    onChange={(e) => setUangAkhir(e.target.value.replace(/\D/g, ""))}
                    className="pl-9 text-lg font-semibold"
                    autoFocus
                  />
                </div>
              </div>

              {uangAkhir && (
                <div
                  role="status"
                  className={`flex items-center gap-2 text-sm font-medium rounded-lg p-2 ${
                    selisihPreview === 0 || selisihPreview > 0
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}
                >
                  {selisihPreview === 0 ? (
                    <Wallet className="w-4 h-4" aria-hidden="true" />
                  ) : selisihPreview > 0 ? (
                    <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="w-4 h-4" aria-hidden="true" />
                  )}
                  {selisihPreview === 0
                    ? "Sesuai"
                    : selisihPreview > 0
                      ? `Lebih ${rupiah(selisihPreview)}`
                      : `Kurang ${rupiah(Math.abs(selisihPreview))}`}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="keteranganShift">Catatan</Label>
                <Input
                  id="keteranganShift"
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Opsional"
                />
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setDialogTutup(false)}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={submitTutup}
              disabled={submitting}
              className="flex-1"
            >
              {submitting ? "Menyimpan..." : "Tutup Shift"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Whether kasir punya shift aktif — dipakai untuk mengunci tombol transaksi. */
export function useShiftAktif() {
  const [shift, setShift] = useState<ShiftAktif | null>(null)
  const [ready, setReady] = useState(false)

  const muat = useCallback(async () => {
    try {
      const hasil = await getShiftAktif()
      setShift('error' in hasil ? null : hasil.shift)
    } catch {
      setShift(null)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  return { shift, ready, refreshShift: muat }
}
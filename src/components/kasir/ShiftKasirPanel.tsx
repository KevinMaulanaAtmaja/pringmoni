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
  Sparkles,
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

/** Format digit mentah jadi tampilan ribuan id-ID, tanpa mengubah nol di belakang. */
function formatUangInput(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (!digits) return ""
  return Number(digits).toLocaleString("id-ID")
}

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
  slotSaatIni: { id: number; nama: string; jamMulai: number; jamSelesai: number } | null
  bolehAksesSlotSaatIni: boolean
  bisaTransaksi: boolean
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
      <div className="rounded-2xl bg-card p-6 ring-1 ring-foreground/10 space-y-3">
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
  const pakaiSendiri = !pakaiSisaSebelumnya && sumberShiftId === null
  const saranSendiri = data.saranUangAwalSendiri
  const shiftLainAktif = data.shiftLainAktif
  const slotSaatIni = data.slotSaatIni
  const bolehAksesSlotSaatIni = data.bolehAksesSlotSaatIni
  const bisaTransaksi = data.bisaTransaksi

  async function submitBuka(konfirmasiReopen = false) {
    const nominal = uangAwal === "" ? NaN : Number(uangAwal.replace(/\D/g, ""))
    if (!Number.isFinite(nominal) || nominal < 0) {
      setError("Masukkan nominal uang laci (0 jika kosong)")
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
    if (uangAkhir === "" || !Number.isFinite(nominal) || nominal < 0) {
      setError("Masukkan uang akhir laci (0 jika kosong)")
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
      setUangAwal("0")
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

  const setNominalUangAwal = (raw: string) => {
    setUangAwal(raw.replace(/\D/g, ""))
    setSumberShiftId(null)
  }
  const setNominalUangAkhir = (raw: string) => setUangAkhir(raw.replace(/\D/g, ""))

  const selisihPreview = (uangAkhir === "" ? 0 : Number(uangAkhir.replace(/\D/g, ""))) - uangHarapAkhir
  return (
    <>
      {ringkasan && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-foreground">Shift ditutup</p>
            <div className="rounded-lg border border-border bg-background p-3 mt-2 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Transaksi</span>
                <span className="font-medium">{ringkasan.totalTransaksi}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pendapatan</span>
                <span className="font-medium">{rupiah(ringkasan.totalPendapatan)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Awal</span>
                <span className="font-medium">{rupiah(ringkasan.uangAwalShift)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tunai</span>
                <span className="font-medium">{rupiah(ringkasan.totalTunai)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Non-tunai</span>
                <span className="font-medium">{rupiah(ringkasan.totalNonTunai)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kas keluar</span>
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
                  className={ringkasan.selisihKas >= 0 ? "text-primary" : "text-destructive"}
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
            className="text-muted-foreground hover:text-foreground shrink-0"
            aria-label="Tutup ringkasan"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {shift ? (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold text-foreground">Shift Aktif</p>
                <span className="inline-flex items-center gap-1 text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" />
                  Masuk {jamLabel(shift.waktuMasuk)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs bg-background text-foreground border border-border px-2 py-0.5 rounded-full">
                  <Timer className="w-3 h-3" />
                  {durasiLabel(shift.waktuMasuk)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-1 mt-2 text-sm">
                <p className="text-foreground">
                  <span className="text-muted-foreground">Awal: </span>
                  <span className="font-medium">{rupiah(shift.uangAwal)}</span>
                </p>
                <p className="text-foreground">
                  <span className="text-muted-foreground">Transaksi: </span>
                  <span className="font-medium">{shift.totalTransaksi}</span>
                </p>
                <p className="text-foreground">
                  <span className="text-muted-foreground">Tunai: </span>
                  <span className="font-medium">{rupiah(shift.totalTunai)}</span>
                </p>
                <p className="text-foreground">
                  <span className="text-muted-foreground">Non-tunai: </span>
                  <span className="font-medium">{rupiah(shift.totalNonTunai)}</span>
                </p>
              </div>
            </div>
          </div>
          <Button
            onClick={bukaDialogTutup}
            className="shrink-0 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
            variant="outline"
          >
            <LogOut className="w-5 h-5 mr-2" />
            Tutup Shift
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Shift belum dibuka</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Masukkan uang awal yang ada di laci kas sebelum mulai bertransaksi.
                </p>
              </div>
            </div>
            <Button
              size="lg"
              onClick={() => bukaDialogBuka(false)}
              className="shrink-0"
              disabled={!!shiftLainAktif || !bolehAksesSlotSaatIni || !bisaTransaksi}
            >
              <Wallet className="w-5 h-5 mr-2" />
              Buka Shift
            </Button>
          </div>

          {!bisaTransaksi && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300" role="status">
              <p className="font-semibold">Mode lihat saja</p>
              <p>Akun ini belum diaktifkan untuk transaksi. Hubungi owner untuk mengaktifkan buka shift &amp; transaksi kas.</p>
            </div>
          )}

          {shiftLainAktif && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
              <p className="font-semibold">Shift masih dipakai</p>
              <p>
                Kasir {shiftLainAktif.kasirUsername}
                {shiftLainAktif.slotNama ? ` · ${shiftLainAktif.slotNama}` : ""} masih aktif. Tutup dulu sebelum membuka shift.
              </p>
            </div>
          )}

          {!shiftLainAktif && !bolehAksesSlotSaatIni && slotSaatIni && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300" role="status">
              <p className="font-semibold">Bukan jadwal kamu saat ini</p>
              <p>Kamu tidak dijadwalkan pada slot {slotSaatIni.nama}. Buka shift sesuai slot yang ditetapkan owner atau minta owner mengatur jadwalmu.</p>
            </div>
          )}
        </div>
      )}

      {/* Buka Shift */}
      <Dialog open={dialogBuka} onOpenChange={setDialogBuka}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Buka shift</DialogTitle>
            <DialogDescription>Isi uang di laci, lalu konfirmasi.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="uangAwal">Uang di laci</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                  Rp
                </span>
                <Input
                  id="uangAwal"
                  type="text"
                  inputMode="numeric"
                  value={formatUangInput(uangAwal)}
                  onChange={(e) => setNominalUangAwal(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  placeholder="0"
                  className="pl-10 text-lg font-semibold tabular-nums"
                  autoFocus
                />
              </div>
              <p className="text-xs text-muted-foreground">Isi 0 jika laci masih kosong.</p>
            </div>

            {(saran || saranSendiri) && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                <p className="text-xs font-medium text-muted-foreground">Pakai nominal saran</p>
                <div className="flex flex-wrap gap-2">
                  {saran && (
                    <Button
                      type="button"
                      size="sm"
                      variant={modalDariSaran ? "default" : "outline"}
                      onClick={pilihSaran}
                      aria-pressed={modalDariSaran}
                      className="gap-1.5"
                    >
                      {modalDariSaran && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
                      Dari {saran.dariKasir} · {rupiah(saran.nominal)}
                    </Button>
                  )}
                  {saranSendiri && (
                    <Button
                      type="button"
                      size="sm"
                      variant={pakaiSendiri ? "default" : "outline"}
                      onClick={pilihSaranSendiri}
                      aria-pressed={pakaiSendiri}
                      className="gap-1.5"
                    >
                      {pakaiSendiri && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      Sisa Anda · {rupiah(saranSendiri.nominal)}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-lg p-2" role="alert">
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
              className="flex-1"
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
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
              {reopenInfo?.pesan}
            </div>
            <div className="rounded-lg bg-muted/40 border border-border p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Uang awal baru</span>
                <span className="font-semibold">{rupiah(Number(uangAwal || 0))}</span>
              </div>
              {reopenInfo?.shiftTertutup.uangAkhir != null && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Uang akhir sebelumnya</span>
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
              className="flex-1"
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
              <div className="bg-muted/40 border border-border rounded-lg p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Awal</span>
                  <span className="font-medium">{rupiah(shift.uangAwal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Transaksi</span>
                  <span className="font-medium">{shift.totalTransaksi}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tunai</span>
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
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                    Rp
                  </span>
                  <Input
                    id="uangAkhir"
                    type="text"
                    inputMode="numeric"
                    value={formatUangInput(uangAkhir)}
                    onChange={(e) => setNominalUangAkhir(e.target.value)}
                    className="pl-10 text-lg font-semibold tabular-nums"
                    autoFocus
                  />
                </div>
              </div>

              {uangAkhir && (
                <div
                  role="status"
                  className={`flex items-center gap-2 text-sm font-medium rounded-lg p-2 ${
                    selisihPreview >= 0
                      ? "bg-primary/5 text-primary border border-primary/20"
                      : "bg-destructive/5 text-destructive border border-destructive/20"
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
                <p className="text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-lg p-2" role="alert">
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

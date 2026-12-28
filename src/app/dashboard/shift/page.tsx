"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useUserRole } from "@/lib/user-context"
import { normalizeRole } from "@/components/layout/nav-items"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CardGridSkeleton, TableBodySkeleton } from "@/components/ui/page-skeleton"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Edit,
  History,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react"
import {
  getDaftarKasir,
  getJadwalShift,
  getPengaturanKasirShift,
  getRiwayatShift,
  hapusJadwalShift,
  simpanJadwalShift,
  simpanPengaturanKasirShift,
  updateJadwalShift,
} from "@/app/actions/shift"
import type { PengaturanKasirShift } from "@/app/actions/shift"
import { formatJam, jamDariTeks } from "@/lib/jadwal"
import type { JadwalShift, ShiftRiwayat } from "@/types"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"

type Pesan = { teks: string; tone: "sukses" | "error" }

const FORM_AWAL = {
  nama: "",
  jamMulai: "08:00",
  jamSelesai: "16:00",
  jamSelesaiTengahMalam: false,
  urutan: 1,
  aktif: true,
}

const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`

function tanggalLabel(iso: string): string {
  const d = new Date(iso)
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  ).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

function jamSingkat(iso: string | null): string {
  if (!iso) return "-"
  return new Date(iso).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function tanggalSingkat(iso: string | Date): string {
  const d = iso instanceof Date ? iso : new Date(iso)
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

function tanggalJamSingkat(iso: string | null): string {
  if (!iso) return "-"
  return `${tanggalSingkat(iso)} · ${jamSingkat(iso)}`
}

function durasiShift(waktuMasuk: string, waktuKeluar: string | null): string {
  const selesai = waktuKeluar ? new Date(waktuKeluar).getTime() : Date.now()
  const menit = Math.max(0, Math.floor((selesai - new Date(waktuMasuk).getTime()) / 60000))
  return `${Math.floor(menit / 60)}j ${menit % 60}m`
}

function bedaHari(masuk: string, keluar: string | null): boolean {
  if (!keluar) return false
  const a = new Date(masuk)
  const b = new Date(keluar)
  return a.getFullYear() !== b.getFullYear() || a.getMonth() !== b.getMonth() || a.getDate() !== b.getDate()
}

function infoSelisih(selisih: number, aktif: boolean) {
  if (aktif) return { teks: "-", kelas: "text-muted-foreground" }
  if (selisih === 0) return { teks: "Sesuai", kelas: "text-primary" }
  return {
    teks: `${selisih > 0 ? "+" : "-"}${rupiah(Math.abs(selisih))}`,
    kelas: selisih > 0 ? "text-primary" : "text-destructive",
  }
}

function PesanBox({ pesan }: { pesan: Pesan | null }) {
  if (!pesan) return null
  return (
    <div
      role={pesan.tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm ${
        pesan.tone === "error"
          ? "border-destructive/20 bg-destructive/5 text-destructive"
          : "border-primary/20 bg-primary/5 text-primary"
      }`}
    >
      {pesan.teks}
    </div>
  )
}

function KartuRiwayat({ shift }: { shift: ShiftRiwayat }) {
  const aktif = shift.statusShift === "ACTIVE"
  const selisih = infoSelisih(shift.selisihKas ?? 0, aktif)
  const waktu = bedaHari(shift.waktuMasuk, shift.waktuKeluar)
    ? `${tanggalJamSingkat(shift.waktuMasuk)} → ${tanggalJamSingkat(shift.waktuKeluar)}`
    : `${tanggalLabel(shift.tanggal)} · ${jamSingkat(shift.waktuMasuk)} → ${aktif ? "sekarang" : jamSingkat(shift.waktuKeluar)}`

  return (
    <li className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{shift.kasirUsername}</span>
            <Badge variant={aktif ? "default" : "secondary"}>
              {aktif ? <Clock className="mr-1 size-3" aria-hidden="true" /> : <CheckCircle2 className="mr-1 size-3" aria-hidden="true" />}
              {aktif ? "Aktif" : "Selesai"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {waktu} · {durasiShift(shift.waktuMasuk, shift.waktuKeluar)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Selisih</p>
          <p className={`text-sm font-medium ${selisih.kelas}`}>{selisih.teks}</p>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Awal</dt>
          <dd className="font-medium">{rupiah(shift.uangAwal)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Tunai</dt>
          <dd className="font-medium text-primary">+{rupiah(shift.totalTunai)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Transaksi</dt>
          <dd className="font-medium">{shift.totalTransaksi}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Akhir</dt>
          <dd className="font-medium">{aktif ? "-" : rupiah(shift.uangAkhir ?? 0)}</dd>
        </div>
      </dl>

      {shift.sumberShiftKasir && (
        <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">Modal dari {shift.sumberShiftKasir}</p>
      )}
    </li>
  )
}

export default function ShiftPage() {
  const isOwner = normalizeRole(useUserRole()) === "owner"

  const [jadwalList, setJadwalList] = useState<JadwalShift[]>([])
  const [shifts, setShifts] = useState<ShiftRiwayat[]>([])
  const [loadingJadwal, setLoadingJadwal] = useState(true)
  const [loadingRiwayat, setLoadingRiwayat] = useState(true)
  const [pesan, setPesan] = useState<Pesan | null>(null)
  const [actionLoading, setActionLoading] = useState(false)

  const [formData, setFormData] = useState(FORM_AWAL)
  const [dialogJadwal, setDialogJadwal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [dialogHapus, setDialogHapus] = useState<number | null>(null)

  const [tab, setTab] = useState<"riwayat" | "kasir" | "jadwal">("riwayat")

const [period, setPeriod] = useState<"all" | "today" | "week" | "month">("all")
const [filterKasir, setFilterKasir] = useState("all")
const [daftarKasir, setDaftarKasir] = useState<string[]>([])
const [page, setPage] = useState(1)
const perPage = 10

const [pengaturanKasir, setPengaturanKasir] = useState<PengaturanKasirShift[]>([])
const [draftPengaturan, setDraftPengaturan] = useState<Record<number, { bisaTransaksi: boolean; jadwalShiftIds: number[] }>>({})
const [simpanPengaturanId, setSimpanPengaturanId] = useState<number | null>(null)
const [loadingPengaturan, setLoadingPengaturan] = useState(true)

  const fetchJadwal = useCallback(async () => {
    setLoadingJadwal(true)
    try {
      const result = await getJadwalShift()
      if (!("error" in result)) setJadwalList(result.jadwal)
    } finally {
      setLoadingJadwal(false)
    }
  }, [])

  const fetchRiwayat = useCallback(async () => {
    setLoadingRiwayat(true)
    try {
      const result = await getRiwayatShift({
        period,
        kasirUsername: isOwner ? filterKasir : undefined,
      })
      if ("error" in result) {
        setShifts([])
        setPesan({ teks: result.error, tone: "error" })
      } else {
        setShifts(result.shifts)
      }
    } finally {
      setLoadingRiwayat(false)
    }
  }, [period, filterKasir, isOwner])

  useEffect(() => {
    fetchRiwayat()
  }, [fetchRiwayat])

  useEffect(() => {
    if (!isOwner) return
    fetchJadwal()
    getDaftarKasir().then((hasil) => {
      if (!("error" in hasil)) setDaftarKasir(hasil.kasir)
    })
  }, [isOwner, fetchJadwal])

  const fetchPengaturan = useCallback(async () => {
    setLoadingPengaturan(true)
    try {
      const hasil = await getPengaturanKasirShift()
      if ("error" in hasil) {
        setPesan({ teks: hasil.error, tone: "error" })
      } else {
        setPengaturanKasir(hasil.kasir)
        const draft: Record<number, { bisaTransaksi: boolean; jadwalShiftIds: number[] }> = {}
        for (const item of hasil.kasir) {
          draft[item.id] = { bisaTransaksi: item.bisaTransaksi, jadwalShiftIds: item.jadwalShiftIds.slice() }
        }
        setDraftPengaturan(draft)
      }
    } finally {
      setLoadingPengaturan(false)
    }
  }, [])

  useEffect(() => {
    if (!isOwner) return
    fetchPengaturan()
  }, [isOwner, fetchPengaturan])

  useEffect(() => {
    setPage(1)
  }, [period, filterKasir, shifts.length])

  const ringkasan = useMemo(() => {
    const selesai = shifts.filter((s) => s.statusShift !== "ACTIVE")
    const selisih = selesai.reduce((n, s) => n + (s.selisihKas ?? 0), 0)
    return [
      { label: "Aktif", nilai: String(shifts.filter((s) => s.statusShift === "ACTIVE").length), kelas: "" },
      { label: "Transaksi", nilai: String(shifts.reduce((n, s) => n + s.totalTransaksi, 0)), kelas: "" },
      { label: "Tunai", nilai: rupiah(shifts.reduce((n, s) => n + s.totalTunai, 0)), kelas: "" },
      {
        label: "Selisih",
        nilai: rupiah(selisih),
        kelas: selisih === 0 ? "text-muted-foreground" : selisih > 0 ? "text-primary" : "text-destructive",
      },
    ]
  }, [shifts])

  const totalPages = Math.ceil(shifts.length / perPage) || 1
  const paginated = shifts.slice((page - 1) * perPage, page * perPage)

  function tutupForm() {
    setFormData(FORM_AWAL)
    setEditingId(null)
    setDialogJadwal(false)
  }

  function bukaForm(jadwal?: JadwalShift) {
    setPesan(null)
    if (!jadwal) {
      tutupForm()
      setDialogJadwal(true)
      return
    }
    const tengahMalam = jadwal.jamSelesai === 1440
    setFormData({
      nama: jadwal.nama,
      jamMulai: formatJam(jadwal.jamMulai),
      jamSelesai: tengahMalam ? "23:59" : formatJam(jadwal.jamSelesai),
      jamSelesaiTengahMalam: tengahMalam,
      urutan: jadwal.urutan,
      aktif: jadwal.aktif,
    })
    setEditingId(jadwal.id)
    setDialogJadwal(true)
  }

  function toggleBisaTransaksi(kasirId: number, checked: boolean) {
    setDraftPengaturan((prev) => {
      const data = prev[kasirId] ?? { bisaTransaksi: true, jadwalShiftIds: [] }
      return { ...prev, [kasirId]: { ...data, bisaTransaksi: checked } }
    })
  }

  function toggleJadwalKasir(kasirId: number, jadwalShiftId: number, checked: boolean) {
    setDraftPengaturan((prev) => {
      const data = prev[kasirId] ?? { bisaTransaksi: true, jadwalShiftIds: [] }
      const list = new Set(data.jadwalShiftIds)
      if (checked) list.add(jadwalShiftId)
      else list.delete(jadwalShiftId)
      return { ...prev, [kasirId]: { ...data, jadwalShiftIds: Array.from(list).sort((a, b) => a - b) } }
    })
  }

  async function simpanPengaturan(kasirId: number) {
    setSimpanPengaturanId(kasirId)
    setPesan(null)
    try {
      const data = draftPengaturan[kasirId] ?? { bisaTransaksi: true, jadwalShiftIds: [] }
      const hasil = await simpanPengaturanKasirShift(kasirId, data.bisaTransaksi, data.jadwalShiftIds)
      if ("error" in hasil) {
        setPesan({ teks: hasil.error, tone: "error" })
        return
      }
      setPengaturanKasir((prev) =>
        prev.map((k) => (k.id === kasirId ? { ...k, ...data } : k))
      )
      setPesan({ teks: "Pengaturan kasir tersimpan.", tone: "sukses" })
    } catch {
      setPesan({ teks: "Gagal menyimpan pengaturan kasir.", tone: "error" })
    } finally {
      setSimpanPengaturanId(null)
    }
  }

  async function simpanForm(e: React.FormEvent) {
    e.preventDefault()
    const jamMulai = jamDariTeks(formData.jamMulai)
    const jamSelesai = formData.jamSelesaiTengahMalam ? 1440 : jamDariTeks(formData.jamSelesai)
    if (jamMulai === null || jamSelesai === null) {
      setPesan({ teks: "Jam tidak valid.", tone: "error" })
      return
    }

    setActionLoading(true)
    setPesan(null)
    try {
      const payload = {
        nama: formData.nama,
        jamMulai,
        jamSelesai,
        urutan: formData.urutan || 1,
        aktif: formData.aktif,
      }
      const hasil = editingId
        ? await updateJadwalShift(editingId, payload)
        : await simpanJadwalShift(payload)
      if ("error" in hasil) {
        setPesan({ teks: hasil.error, tone: "error" })
        return
      }
      tutupForm()
      setPesan({ teks: "Jadwal tersimpan.", tone: "sukses" })
      fetchJadwal()
      fetchPengaturan()
    } catch {
      setPesan({ teks: "Gagal menyimpan jadwal.", tone: "error" })
    } finally {
      setActionLoading(false)
    }
  }

  async function jalankanHapus() {
    if (dialogHapus === null) return
    setActionLoading(true)
    setPesan(null)
    try {
      const hasil = await hapusJadwalShift(dialogHapus)
      if ("error" in hasil) {
        setPesan({ teks: hasil.error, tone: "error" })
        return
      }
      setDialogHapus(null)
      setPesan({ teks: "Jadwal dihapus.", tone: "sukses" })
      fetchJadwal()
      fetchPengaturan()
    } catch {
      setPesan({ teks: "Gagal menghapus jadwal.", tone: "error" })
    } finally {
      setActionLoading(false)
    }
  }

  const kontenRiwayat = (
    <section className="min-w-0 space-y-4" aria-labelledby="judul-riwayat">
      <div>
        <h2 id="judul-riwayat" className="text-lg font-semibold text-foreground">
          Riwayat shift
        </h2>
        <p className="text-sm text-muted-foreground">
          {isOwner ? "Pantau shift semua kasir yang sedang aktif maupun riwayat sebelumnya." : "Ringkasan shift yang pernah Anda buka."}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ringkasan.map((item) => (
          <div key={item.label} className="rounded-2xl bg-card px-3 py-2 ring-1 ring-foreground/10">
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</dt>
            <dd className={`text-sm font-medium ${item.kelas}`}>{item.nilai}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter periode">
          {(["all", "today", "week", "month"] as const).map((nilai, i) => (
            <Button
              key={nilai}
              size="sm"
              variant={period === nilai ? "default" : "outline"}
              aria-pressed={period === nilai}
              onClick={() => setPeriod(nilai)}
            >
              {["Semua", "Hari ini", "Minggu ini", "Bulan ini"][i]}
            </Button>
          ))}
        </div>
        {isOwner && (
          <Select value={filterKasir} onValueChange={setFilterKasir}>
            <SelectTrigger className="h-9 w-full sm:w-44" aria-label="Filter kasir">
              <SelectValue placeholder="Semua kasir" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua kasir</SelectItem>
              {daftarKasir.map((k) => (
                <SelectItem key={k} value={k}>
                  {k}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {loadingRiwayat ? (
        <CardGridSkeleton title={false} cards={2} cardHeight="h-56" gridClassName="grid gap-3" />
      ) : shifts.length === 0 ? (
        <div className="rounded-2xl bg-card py-14 text-center ring-1 ring-foreground/10">
          <History className="mx-auto mb-3 size-10 text-muted-foreground/50" aria-hidden="true" />
          <p className="font-medium">Belum ada shift</p>
          <p className="mt-1 text-sm text-muted-foreground">Data muncul setelah shift dibuka.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {paginated.map((s) => (
            <KartuRiwayat key={s.id} shift={s} />
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            aria-label="Halaman sebelumnya"
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <span className="text-sm text-muted-foreground">
            Halaman {page} dari {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            aria-label="Halaman berikutnya"
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  )

  if (!isOwner) {
    return (
      <DashboardPage>
        <DashboardPageHeader title="Riwayat Shift" description="Lihat riwayat shift Anda." />
        <PesanBox pesan={pesan} />
        {kontenRiwayat}
      </DashboardPage>
    )
  }

  const tabsList = (
    <TabsList className="h-auto flex-wrap rounded-xl border border-border bg-muted p-1">
      <TabsTrigger
        value="riwayat"
        className="h-9 gap-1.5 rounded-lg px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
      >
        <History className="size-4" />
        Riwayat shift
      </TabsTrigger>
      <TabsTrigger
        value="kasir"
        className="h-9 gap-1.5 rounded-lg px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
      >
        <Users className="size-4" />
        Jadwal per kasir
      </TabsTrigger>
      <TabsTrigger
        value="jadwal"
        className="h-9 gap-1.5 rounded-lg px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
      >
        <Clock className="size-4" />
        Atur jadwal
      </TabsTrigger>
    </TabsList>
  )

  return (
    <DashboardPage>
      <Tabs
        value={tab}
        onValueChange={(nilai) => setTab(nilai as "riwayat" | "kasir" | "jadwal")}
        className="w-full flex-col gap-0"
      >
        <div className="space-y-2">
          <h1 className="font-heading text-2xl font-bold text-foreground">Shift</h1>
          <p className="text-sm text-muted-foreground">
            Pantau shift semua kasir, atur waktu shift, dan tempatkan kasir ke slot shift.
          </p>
          {tabsList}
        </div>
        <div className="mt-4 empty:hidden">
          <PesanBox pesan={pesan} />
        </div>

        <TabsContent value="riwayat" className="mt-4">
          {kontenRiwayat}
        </TabsContent>

        <TabsContent value="jadwal" className="mt-4">
        <section className="space-y-4" aria-labelledby="judul-jadwal">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="judul-jadwal" className="text-lg font-semibold text-foreground">
                Atur jadwal
              </h2>
              <p className="text-sm text-muted-foreground">Buat slot shift manual untuk dipakai kasir.</p>
            </div>
            <Button onClick={() => bukaForm()} className="shrink-0">
              <Plus aria-hidden="true" /> Tambah jadwal manual
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
            <Table>
              <caption className="sr-only">Daftar slot jadwal shift</caption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama slot</TableHead>
                  <TableHead>Jam</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingJadwal ? (
                  <TableBodySkeleton columns={4} rows={4} />
                ) : jadwalList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                      Belum ada jadwal. Klik <span className="font-medium">Tambah jadwal manual</span> untuk membuat slot.
                    </TableCell>
                  </TableRow>
                ) : (
                  jadwalList.map((j) => (
                    <TableRow key={j.id}>
                      <TableCell className="font-medium">{j.nama}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatJam(j.jamMulai)}–{formatJam(j.jamSelesai)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={j.aktif ? "default" : "secondary"}>
                          {j.aktif ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => bukaForm(j)}
                            aria-label={`Edit jadwal ${j.nama}`}
                          >
                            <Edit aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive/80"
                            onClick={() => {
                              setPesan(null)
                              setDialogHapus(j.id)
                            }}
                            aria-label={`Hapus jadwal ${j.nama}`}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>
        </TabsContent>

        <TabsContent value="kasir" className="mt-4">
        <section className="space-y-4" aria-labelledby="judul-kasir">
          <div>
            <h2 id="judul-kasir" className="text-lg font-semibold text-foreground">Jadwal per kasir</h2>
            <p className="text-sm text-muted-foreground">
              Tempatkan kasir ke waktu shift yang ditentukan. Kasir yang dipilih pada slot hanya bisa membuka shift di slot tersebut; kasir tanpa slot terpilih bisa membuka slot yang belum dibatasi. Nonaktifkan mode transaksi untuk kasir mode lihat saja.
            </p>
          </div>

          {loadingPengaturan || loadingJadwal ? (
            <CardGridSkeleton title={false} cards={2} cardHeight="h-44" gridClassName="grid gap-3 md:grid-cols-2" />
          ) : pengaturanKasir.length === 0 ? (
            <div className="rounded-2xl bg-card py-10 text-center ring-1 ring-foreground/10">
              <p className="text-sm text-muted-foreground">Belum ada kasir aktif.</p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {pengaturanKasir.map((kasir) => {
                const data = draftPengaturan[kasir.id] ?? {
                  bisaTransaksi: kasir.bisaTransaksi,
                  jadwalShiftIds: kasir.jadwalShiftIds,
                }
                const tersimpan = `${kasir.bisaTransaksi}|${kasir.jadwalShiftIds.slice().sort((a, b) => a - b).join(",")}`
                const draft = `${data.bisaTransaksi}|${data.jadwalShiftIds.slice().sort((a, b) => a - b).join(",")}`
                const berubah = tersimpan !== draft
                return (
                  <div key={kasir.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{kasir.username}</p>
                        <p className="text-xs text-muted-foreground">{kasir.bisaTransaksi ? "Transaksional" : "Cuma lihat"}</p>
                      </div>
                      <Badge variant={data.bisaTransaksi ? "default" : "secondary"}>
                        {data.bisaTransaksi ? "Bisa transaksi" : "Cuma lihat"}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-2">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={data.bisaTransaksi}
                          onCheckedChange={(checked) => toggleBisaTransaksi(kasir.id, checked === true)}
                          aria-label={`Aktifkan transaksi untuk ${kasir.username}`}
                        />
                        <span>Bisa buka shift &amp; transaksi</span>
                      </label>
                      {jadwalList.length > 0 && (
                        <div className="border-t border-foreground/10 pt-2">
                          <p className="mb-2 text-xs font-medium text-muted-foreground">Slot shift yang diizinkan</p>
                          <div className="space-y-2">
                            {jadwalList.map((j) => (
                              <label key={j.id} className="flex items-center gap-2 text-sm">
                                <Checkbox
                                  checked={data.jadwalShiftIds.includes(j.id)}
                                  onCheckedChange={(checked) => toggleJadwalKasir(kasir.id, j.id, checked === true)}
                                  aria-label={`Izinkan ${kasir.username} pada ${j.nama}`}
                                />
                                <span>{j.nama}</span>
                                <span className="text-xs text-muted-foreground">{formatJam(j.jamMulai)}–{formatJam(j.jamSelesai)}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex justify-end">
                      <Button size="sm" onClick={() => simpanPengaturan(kasir.id)} disabled={!berubah || simpanPengaturanId === kasir.id}>
                        <Save aria-hidden="true" /> Simpan pengaturan
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
        </TabsContent>
      </Tabs>

      <Dialog
        open={dialogJadwal}
        onOpenChange={(buka) => {
          if (!buka) tutupForm()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit jadwal" : "Tambah jadwal manual"}</DialogTitle>
            <DialogDescription>
              Isi nama slot, jam mulai, dan jam selesai. Simpan agar kasir bisa memilih slot ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={simpanForm} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nama-slot">Nama slot</Label>
              <Input
                id="nama-slot"
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                placeholder="Contoh: Shift Pagi"
                required
              />
              <p className="text-xs text-muted-foreground">Contoh lain: Siang, Malam, 24 jam.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="jam-mulai">Jam mulai</Label>
                <Input
                  id="jam-mulai"
                  type="time"
                  step="900"
                  value={formData.jamMulai}
                  onChange={(e) => setFormData({ ...formData, jamMulai: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jam-selesai">Jam selesai</Label>
                <Input
                  id="jam-selesai"
                  type="time"
                  step="900"
                  value={formData.jamSelesaiTengahMalam ? "23:59" : formData.jamSelesai}
                  onChange={(e) => setFormData({ ...formData, jamSelesai: e.target.value, jamSelesaiTengahMalam: false })}
                  disabled={formData.jamSelesaiTengahMalam}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="tengah-malam" className="flex items-start gap-2 text-sm">
                <input
                  id="tengah-malam"
                  type="checkbox"
                  className="mt-0.5 size-4 accent-primary"
                  checked={formData.jamSelesaiTengahMalam}
                  onChange={(e) => setFormData({ ...formData, jamSelesaiTengahMalam: e.target.checked })}
                />
                <span>
                  Selesai tepat pukul 24:00
                  <span className="block text-xs text-muted-foreground">Centang untuk shift yang berakhir di akhir hari.</span>
                </span>
              </label>
              <label htmlFor="slot-aktif" className="flex items-start gap-2 text-sm">
                <input
                  id="slot-aktif"
                  type="checkbox"
                  className="mt-0.5 size-4 accent-primary"
                  checked={formData.aktif}
                  onChange={(e) => setFormData({ ...formData, aktif: e.target.checked })}
                />
                <span>
                  Slot aktif
                  <span className="block text-xs text-muted-foreground">Nonaktifkan jika belum dipakai.</span>
                </span>
              </label>
            </div>
            <PesanBox pesan={pesan} />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={tutupForm}>
                Batal
              </Button>
              <Button type="submit" disabled={actionLoading}>
                <Save aria-hidden="true" /> Simpan jadwal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogHapus !== null} onOpenChange={(buka) => !buka && setDialogHapus(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus jadwal?</DialogTitle>
            <DialogDescription>Slot yang sudah dipakai riwayat tidak bisa dihapus.</DialogDescription>
          </DialogHeader>
          <PesanBox pesan={pesan} />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogHapus(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={jalankanHapus} disabled={actionLoading}>
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardPage>
  )
}

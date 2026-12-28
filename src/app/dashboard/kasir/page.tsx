"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, Eye, Clock, CheckCircle, SearchX, XCircle, Banknote, CreditCard, Landmark, ArrowRightLeft, Printer, ChevronLeft, ChevronRight, Undo2, ImageIcon } from "lucide-react"
import { MetodePembayaran, StatusBayar } from "@/types"
import { getPesananBelumBayar, getPesananRiwayatKasir, prosesPembayaranTunai, batalkanPesananKasir, accPesanan, generateQRISCode, confirmQrisPayment, selesaikanPesananKasir } from "@/app/actions/kasir"
import { RefundDialog } from "@/components/pesanan/refund-dialog"
import { RefundDetailDialog } from "@/components/pesanan/refund-detail-dialog"
import { useSession } from "next-auth/react"
import { useUserRole } from "@/lib/user-context"
import { normalizeRole } from "@/components/layout/nav-items"
import { printStruk } from "@/lib/print-struk"
import { pisahCatatanItem } from "@/lib/catatan-item"
import { isRefundPending, isRefundWithinLimit } from "@/lib/refund"
import { VarianBadge } from "@/components/ui/varian-badge"
import { ShiftKasirPanel, useShiftAktif } from "@/components/kasir/ShiftKasirPanel"
import { useOrdersRealtime } from "@/hooks/use-orders-realtime"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { StaggerGroup } from "@/components/motion/stagger-group"
import { PopIn } from "@/components/motion/pop-in"

const metodeLabels: Record<MetodePembayaran, string> = {
  qris: "QRIS",
  tunai: "Tunai",
  transfer: "Transfer",
}

const metodeIcons: Record<MetodePembayaran, React.ReactNode> = {
  qris: <CreditCard className="w-6 h-6" />,
  tunai: <Banknote className="w-6 h-6" />,
  transfer: <Landmark className="w-6 h-6" />,
}

const statusBayarColors: Record<StatusBayar, string> = {
  menunggu: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  berhasil: "border-primary/20 bg-primary/10 text-primary",
  dibatalkan: "border-destructive/30 bg-destructive/10 text-destructive",
  refund: "border-violet-600/30 bg-violet-500/10 text-violet-700 dark:text-violet-400",
}

const statusBayarLabels: Record<StatusBayar, string> = {
  menunggu: "Menunggu",
  berhasil: "Berhasil",
  dibatalkan: "Dibatalkan",
  refund: "Refund",
}

const metodeColors: Record<MetodePembayaran, string> = {
  qris: "border-primary/20 bg-primary/10 text-primary",
  tunai: "border-primary/20 bg-primary/10 text-primary",
  transfer: "border-violet-600/30 bg-violet-500/10 text-violet-700 dark:text-violet-400",
}

interface PesananItem {
  id: number
  menuId: number
  namaMenu: string
  jumlah: number
  hargaSaatPesan: number
  catatanItem: string | null
  cetakCopyMinuman?: boolean
}

interface Pesanan {
  id: number
  mejaId: number
  nomorMeja: string
  statusPesanan: string
  statusPembayaran: string
  refundCatatan?: string | null
  refundedAt?: string | null
  totalHarga: number
  diskonVoucher: number
  dpNominal?: number
  biayaAdmin: number | null
  ppn: number | null
  metodePembayaran: string | null
  jumlahBayar: number | null
  kembalian: number
  midtransOrderId: string | null
  createdAt: Date | string
  updatedAt?: Date | string
  waiterUsername: string | null
  kasirUsername?: string | null
  namaPelanggan?: string | null
  items: PesananItem[]
}

export default function KasirPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const role = normalizeRole(useUserRole() ?? session?.user?.role ?? 'kasir')
  const isOwner = role === 'owner'

  const refundPending = (p: Pesanan) => isRefundPending(p.refundCatatan, p.refundedAt)
  const canRefund = (p: Pesanan) =>
    role === 'cashier' &&
    p.statusPembayaran === 'berhasil' &&
    p.statusPesanan !== 'dibatalkan' &&
    p.statusPesanan !== 'refund' &&
    !refundPending(p) &&
    isRefundWithinLimit(p.createdAt)

  const [activeTab, setActiveTab] = useState<"belum" | "riwayat">(isOwner ? "riwayat" : "belum")
  const [pesananBelum, setPesananBelum] = useState<Pesanan[]>([])
  const [pesananRiwayat, setPesananRiwayat] = useState<Pesanan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterPeriod, setFilterPeriod] = useState<'today' | 'week' | 'month' | 'all'>('all')
  const [selectedPesanan, setSelectedPesanan] = useState<Pesanan | null>(null)
  const [isPaymentOpen, setIsPaymentOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedMetode, setSelectedMetode] = useState<MetodePembayaran>("qris")
  const [jumlahBayar, setJumlahBayar] = useState("")
  const [inputRibuan, setInputRibuan] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const [showPaymentInfo, setShowPaymentInfo] = useState(false)
  const [filterText, setFilterText] = useState("")
  const [filterId, setFilterId] = useState("")
  const [belumFilter, setBelumFilter] = useState<'all' | 'konfirmasi' | 'menunggu'>('all')
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const [cancelPesananId, setCancelPesananId] = useState<number | null>(null)
  const [isConfirmCancelDialogOpen, setIsConfirmCancelDialogOpen] = useState(false)
  const [cancelConfirmInput, setCancelConfirmInput] = useState("")
  const [isBayarTunaiFinal, setIsBayarTunaiFinal] = useState(false)
  const [showConfirmProcess, setShowConfirmProcess] = useState(false)
  const [showMethodWarning, setShowMethodWarning] = useState(false)
  const pendingMethodAction = useRef<"tunai-step" | null>(null)
  const [refundTarget, setRefundTarget] = useState<Pesanan | null>(null)
  const [refundInfoTarget, setRefundInfoTarget] = useState<Pesanan | null>(null)

  // Gate shift: kasir tidak boleh bertransaksi sebelum shift-nya sendiri dibuka.
  const { shift: shiftAktif, ready: shiftReady, refreshShift } = useShiftAktif()
  const belumAdaShift = shiftReady && !shiftAktif

  const pesananBelumFiltered = pesananBelum.filter(p => {
    if (filterText) {
      const q = filterText.toLowerCase()
      const invoice = nomorPesanan(p.id, p.createdAt).toLowerCase()
      if (!p.nomorMeja.toLowerCase().includes(q) &&
          !invoice.includes(q) &&
          !`#${p.id}`.includes(q)) return false
    }
    if (belumFilter === 'konfirmasi') {
      if (!(p.statusPembayaran === 'berhasil' && p.statusPesanan === 'menunggu')) return false
    } else if (belumFilter === 'menunggu') {
      if (p.statusPembayaran === 'berhasil' && p.statusPesanan === 'menunggu') return false
    }
    return true
  })

  const [belumPage, setBelumPage] = useState(1)
  const belumPerPage = 6
  const totalBelumPages = Math.ceil(pesananBelumFiltered.length / belumPerPage) || 1
  const paginatedBelum = pesananBelumFiltered.slice(
    (belumPage - 1) * belumPerPage,
    belumPage * belumPerPage
  )

  useEffect(() => {
    setBelumPage(1)
  }, [pesananBelumFiltered.length])

  const pesananRiwayatFiltered = pesananRiwayat.filter(p => {
    if (filterId) {
      const q = filterId.toLowerCase()
      const invoice = nomorPesanan(p.id, p.createdAt).toLowerCase()
      if (!p.nomorMeja.toLowerCase().includes(q) &&
          !invoice.includes(q) &&
          !`#${p.id}`.includes(q)) return false
    }
    return true
  })

  // Ringkasan pendapatan hanya dari transaksi berhasil — pesanan yang
  // dibatalkan/refund tetap tampil di tabel tapi bukan pemasukan.
  const riwayatBerhasil = pesananRiwayatFiltered.filter(p => p.statusPembayaran === 'berhasil')
  const totalPendapatan = riwayatBerhasil.reduce((sum, p) => sum + (p.totalHarga + (p.biayaAdmin || 0) + (p.ppn || 0)), 0)
  const jumlahQRIS = riwayatBerhasil.filter(p => p.metodePembayaran === 'qris').length
  const jumlahTunai = riwayatBerhasil.filter(p => p.metodePembayaran === 'tunai').length

  const [riwayatPage, setRiwayatPage] = useState(1)
  const riwayatPerPage = 10
  const totalRiwayatPages = Math.ceil(pesananRiwayatFiltered.length / riwayatPerPage) || 1
  const paginatedRiwayat = pesananRiwayatFiltered.slice(
    (riwayatPage - 1) * riwayatPerPage,
    riwayatPage * riwayatPerPage
  )

  useEffect(() => {
    setRiwayatPage(1)
  }, [pesananRiwayatFiltered.length])

  const filterPeriodRef = useRef(filterPeriod)
  filterPeriodRef.current = filterPeriod

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const [belumResult, riwayatResult] = await Promise.all([
        getPesananBelumBayar(),
        getPesananRiwayatKasir({ period: filterPeriodRef.current }),
      ])

      if ('error' in belumResult) {
        setError(belumResult.error)
        setPesananBelum([])
      } else {
        setPesananBelum(belumResult as unknown as Pesanan[])
      }
      
      if ('error' in riwayatResult) {
        setError(riwayatResult.error ?? null)
        setPesananRiwayat([])
      } else {
        setPesananRiwayat(riwayatResult.pesanan as unknown as Pesanan[])
      }
    } catch (error) {
      console.error("Error fetching data:", error)
      setError("Gagal mengambil data: " + (error instanceof Error ? error.message : "Koneksi database bermasalah"))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Polling 30 detik + Pusher realtime — tanpa setLoading biar gak refresh halaman
  const pollData = useCallback(async () => {
    try {
      const belumResult = await getPesananBelumBayar()

      if (!('error' in belumResult)) {
        setPesananBelum(belumResult as unknown as Pesanan[])
      }
    } catch {}
  }, [])

  useEffect(() => {
    const interval = setInterval(pollData, 30000)
    return () => clearInterval(interval)
  }, [pollData])

// Realtime via Pusher (list refresh) + fallback polling 30 detik
  useOrdersRealtime(pollData)

  const fetchRiwayatOnly = useCallback(async () => {
    setError(null)
    try {
      const riwayatResult = await getPesananRiwayatKasir({ period: filterPeriodRef.current })
      if ('error' in riwayatResult) {
        setError(riwayatResult.error ?? null)
        setPesananRiwayat([])
      } else {
        setPesananRiwayat(riwayatResult.pesanan as unknown as Pesanan[])
      }
    } catch (error) {
      console.error("Error fetching riwayat:", error)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'riwayat') {
      fetchRiwayatOnly()
    }
  }, [filterPeriod])

  function openPayment(pesanan: Pesanan) {
    setSelectedPesanan(pesanan)
    setShowConfirmProcess(false)
    setSelectedMetode((pesanan.metodePembayaran as MetodePembayaran) || "qris")
    setJumlahBayar("")
    setInputRibuan("")
    setShowPaymentInfo(pesanan.statusPembayaran === 'berhasil')
    setPaymentSuccess(false)
    setIsBayarTunaiFinal(false)
    setSubmitting(false)
    setIsPaymentOpen(true)
  }

  function openDetail(pesanan: Pesanan) {
    setSelectedPesanan(pesanan)
    setIsDetailOpen(true)
  }

  async function handleBayar() {
    if (!selectedPesanan) return

    setSubmitting(true)
    try {
      if (selectedMetode === "tunai") {
        const jumlah = parseFloat(jumlahBayar)
        if (isNaN(jumlah) || jumlah < getGrandTotal(selectedPesanan, selectedMetode)) {
          alert("Jumlah bayar kurang dari total!")
          setSubmitting(false)
          return
        }

        const result = await prosesPembayaranTunai(selectedPesanan.id, jumlah)
        if ('error' in result) {
          alert(result.error)
          setSubmitting(false)
          return
        }
        setPaymentSuccess(true)
        setSubmitting(false)
      } else if (selectedMetode === "qris") {
        const result = await generateQRISCode(selectedPesanan.id)
        if ('error' in result) {
          alert(result.error)
          setSubmitting(false)
          return
        }
        // Redirect to QRIS confirmation page
        setIsPaymentOpen(false)
        router.push(`/dashboard/kasir/pesanan-baru/${selectedPesanan.id}?metode=qris&meja=${selectedPesanan.nomorMeja}&nama=${encodeURIComponent(selectedPesanan.namaPelanggan || '')}`)
        setSubmitting(false)
        return
      }
    } catch (error) {
      console.error("Payment error:", error)
      alert("Terjadi kesalahan")
    } finally {
      setSubmitting(false)
    }
  }

  function openCancelDialog(id: number) {
    setCancelPesananId(id)
    setIsCancelDialogOpen(true)
  }

  function handleBatalStep1() {
    setIsCancelDialogOpen(false)
    setCancelConfirmInput("")
    setIsConfirmCancelDialogOpen(true)
  }

  async function handleBatalFinal() {
    if (cancelConfirmInput !== "KONFIRMASI" || cancelPesananId === null) return

    setIsConfirmCancelDialogOpen(false)
    setCancelConfirmInput("")
    const id = cancelPesananId
    setCancelPesananId(null)

    const result = await batalkanPesananKasir(id)
    if ('error' in result) {
      alert(result.error)
    } else {
      fetchData()
    }
  }

  async function handlePaymentConfirm() {
    if (!selectedPesanan || !selectedMetode || selectedMetode === "tunai") return

    setSubmitting(true)
    try {
      let result
      if (selectedPesanan.statusPembayaran === 'berhasil') {
        result = await accPesanan(selectedPesanan.id)
      } else if (selectedMetode === "qris") {
        result = await confirmQrisPayment(selectedPesanan.id)
      } else {
        return
      }
      if ('error' in result) {
        alert(result.error)
        setSubmitting(false)
        return
      }
      setShowPaymentInfo(false)
      setPaymentSuccess(true)
      setSubmitting(false)
    } catch (error) {
      console.error("Payment error:", error)
      alert("Terjadi kesalahan")
      setSubmitting(false)
    }
  }

  function handleBayarTunaiStep(confirmed = false) {
    if (selectedMetode !== "tunai") return
    if (!confirmed && selectedPesanan?.metodePembayaran && selectedMetode !== selectedPesanan.metodePembayaran) {
      pendingMethodAction.current = "tunai-step"
      setShowMethodWarning(true)
      return
    }
    const jumlah = parseFloat(jumlahBayar)
    if (isNaN(jumlah) || jumlah < getGrandTotal(selectedPesanan, selectedMetode)) {
      alert("Jumlah bayar kurang dari total!")
      return
    }
    setIsBayarTunaiFinal(true)
  }



  function handleMethodWarningProceed() {
    setShowMethodWarning(false)
    const action = pendingMethodAction.current
    pendingMethodAction.current = null
    if (action === "tunai-step") handleBayarTunaiStep(true)
  }



  function isWithinMinutes(date: Date | string, menit: number) {
    return Date.now() - new Date(date).getTime() < menit * 60000
  }

  function nomorPesanan(id: number, date: Date | string) {
    const d = new Date(date)
    const tgl = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    return `ORD/${tgl}/${String(id).padStart(4, '0')}`
  }

  function formatRupiah(amount: number) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  function getGrandTotal(p: Pesanan | null | undefined, metode?: string) {
    if (!p) return 0
    const excludeFee = metode === 'tunai'
    return (p.totalHarga || 0) - (p.dpNominal || 0) + (excludeFee ? 0 : (p.biayaAdmin || 0)) + (excludeFee ? 0 : (p.ppn || 0))
  }

  function formatSingkat(amount: number) {
    if (amount >= 1000000) {
      const jt = amount / 1000000
      return jt % 1 === 0 ? `${jt} jt` : `${jt.toFixed(1)} jt`
    }
    if (amount >= 1000) {
      const rb = amount / 1000
      return rb % 1 === 0 ? `${rb} rb` : `${rb.toFixed(1)} rb`
    }
    return String(amount)
  }

  function formatWaktu(date: Date | string) {
    return new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "short",
    }).format(new Date(date))
  }

  const kembalian =
    selectedMetode === "tunai" && jumlahBayar
      ? parseFloat(jumlahBayar) - getGrandTotal(selectedPesanan, selectedMetode)
      : 0

  if (loading) {
    return (
      <DashboardPage>
        <DashboardPageHeader title="Kasir" description="Kelola pembayaran pesanan." />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-36 rounded-md" />
          <Skeleton className="h-9 w-32 rounded-md" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10 space-y-4">
              <div className="flex items-start justify-between">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-6 w-24" />
              </div>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </DashboardPage>
    )
  }

  if (error) {
    return (
      <DashboardPage>
        <DashboardPageHeader title="Kasir" description="Kelola pembayaran pesanan." />
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 py-12 text-center text-destructive">
          <XCircle className="w-16 h-16 mx-auto mb-4 text-destructive/70" />
          <p className="text-lg font-medium">Error: {error}</p>
          <Button className="mt-4" onClick={() => { setError(null); fetchData(); }}>
            Coba Lagi
          </Button>
        </div>
      </DashboardPage>
    )
  }

  return (
    <DashboardPage>
      <DashboardPageHeader title="Kasir" description="Kelola pembayaran pesanan." />

      {!isOwner && (
        <ShiftKasirPanel onShiftChange={() => { refreshShift(); fetchData(true) }} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "belum" | "riwayat")}
        >
          <TabsList variant="line">
            {!isOwner && (
              <TabsTrigger value="belum" className="gap-2">
                <Clock className="size-4" aria-hidden="true" />
                Belum Bayar ({pesananBelum.length})
              </TabsTrigger>
            )}
            <TabsTrigger value="riwayat" className="gap-2">
              <ArrowRightLeft className="size-4" aria-hidden="true" />
              Riwayat ({pesananRiwayat.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Filter */}
        <div className="flex items-center gap-2">
          {activeTab === "belum" ? (
            <>
              <div className="flex gap-2 items-center flex-wrap">
                <div className="flex gap-1">
                  <Button
                    size="default"
                    variant={belumFilter === 'all' ? "default" : "outline"}
                    onClick={() => { setBelumFilter('all'); setBelumPage(1) }}
                    className="text-sm"
                  >
                    Semua
                  </Button>
                  <Button
                    size="default"
                    variant={belumFilter === 'konfirmasi' ? "default" : "outline"}
                    onClick={() => { setBelumFilter('konfirmasi'); setBelumPage(1) }}
                    className="text-sm"
                  >
                    Menunggu Konfirmasi
                  </Button>
                  <Button
                    size="default"
                    variant={belumFilter === 'menunggu' ? "default" : "outline"}
                    onClick={() => { setBelumFilter('menunggu'); setBelumPage(1) }}
                    className="text-sm"
                  >
                    Menunggu
                  </Button>
                </div>
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="Cari #id / meja..."
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    className="max-w-[180px] text-sm h-9 pr-8"
                  />
                  {filterText && (
                    <button
                      type="button"
                      onClick={() => setFilterText("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex gap-2 items-center flex-wrap">
                {(['all', 'today', 'week', 'month'] as const).map((period) => (
                  <Button
                    key={period}
                    size="default"
                    variant={filterPeriod === period ? "default" : "outline"}
                    onClick={() => setFilterPeriod(period)}
                    className="text-sm"
                  >
                    {period === 'all' ? 'Semua' : 
                     period === 'today' ? 'Hari Ini' :
                     period === 'week' ? 'Minggu Ini' : 'Bulan Ini'}
                  </Button>
                ))}
                <Input
                  type="text"
                  placeholder="Cari #id / meja..."
                  value={filterId}
                  onChange={(e) => setFilterId(e.target.value)}
                  className="max-w-[160px] text-sm h-9"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setFilterId(""); setFilterPeriod("all") }}
                  className={`h-9 px-2 text-sm ${filterId || filterPeriod !== 'all' ? '' : 'invisible'}`}
                >
                  Reset
                </Button>
              </div>
            </>
          )}
        </div>
        </div>

      {activeTab === "belum" ? (
        /* Tab Belum Bayar */
        pesananBelumFiltered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground bg-card rounded-lg border">
            {filterText ? (
              <SearchX className="w-20 h-20 mx-auto mb-4 text-muted-foreground/60" />
            ) : (
              <CheckCircle className="w-20 h-20 mx-auto mb-4 text-primary/40" />
            )}
            <p className="text-xl font-medium">
              {filterText ? `Tidak ditemukan "${filterText}"` : "Belum ada pesanan menunggu pembayaran"}
            </p>
          </div>
        ) : (
          <>
            <div>
            <StaggerGroup className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
             {paginatedBelum.map((p) => (
              <div key={p.id} data-stagger-item className="rounded-xl border bg-card p-5 ring-1 ring-foreground/5 transition-colors hover:bg-muted/20 flex flex-col">
                {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-bold">Meja {p.nomorMeja}</h3>
                      <p className="text-xs text-muted-foreground font-mono">{nomorPesanan(p.id, p.createdAt)}</p>
                      <p className="text-sm text-muted-foreground">{formatWaktu(p.createdAt)}</p>
                      {p.waiterUsername && (
                        <span className="text-xs text-muted-foreground">Waiter: {p.waiterUsername}</span>
                      )}
                    </div>
                    <div className="flex gap-1 items-start">
                    {isWithinMinutes(p.createdAt, 1) && (
                      <Badge className="text-xs px-2 py-0.5">New</Badge>
                    )}
                    {p.statusPembayaran === 'berhasil' && p.statusPesanan === 'menunggu' ? (
                    <Badge variant="outline" className={`${statusBayarColors.berhasil} text-sm px-3 py-1.5`}>
                      Sudah Dibayar
                    </Badge>
                  ) : p.metodePembayaran ? (
                    p.jumlahBayar && Number(p.jumlahBayar) > 0 ? (
                      <Badge variant="outline" className={`${statusBayarColors.menunggu} text-sm px-3 py-1.5`}>
                        Menunggu Konfirmasi
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-sm px-3 py-1.5">
                        Menunggu
                      </Badge>
                    )
                  ) : (
                    <Badge variant="outline" className={`${statusBayarColors.menunggu} text-sm px-3 py-1.5`}>
                      Belum Bayar
                    </Badge>
                  )}
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-2 mb-4 bg-muted rounded-lg p-3 flex-1">
                  {p.namaPelanggan && (
                    <p className="text-xs text-muted-foreground font-medium mb-2">Atas Nama: {p.namaPelanggan}</p>
                  )}
                  {p.items.slice(0, 3).map((item) => (
                    <p key={item.id} className="text-sm text-foreground">• {item.jumlah}x {item.namaMenu}</p>
                  ))}
                  {p.items.length > 3 && (
                    <p className="text-sm text-muted-foreground">...dan {p.items.length - 3} lainnya</p>
                  )}
                </div>

                {/* Actions */}
                <div className="border-t pt-4">
                  {p.metodePembayaran && (
                    <div className="mb-3">
                      <Badge className={`${metodeColors[p.metodePembayaran as MetodePembayaran]} text-sm px-3 py-1`}>
                        {metodeLabels[p.metodePembayaran as MetodePembayaran]}
                      </Badge>
                    </div>
                  )}
                  <div className={`grid gap-3 ${p.statusPembayaran === 'berhasil' ? 'grid-cols-4' : 'grid-cols-3'}`}>
                    <Button
                      variant="outline"
                      onClick={() => openDetail(p)}
                      className="text-base min-h-[52px]"
                      aria-label="Lihat detail"
                    >
                      <Eye className="w-6 h-6" />
                    </Button>
                     {!isOwner && (
                      <>
                        {p.statusPembayaran === 'berhasil' && p.statusPesanan === 'diproses' ? (
                          <Button
                            className="text-base min-h-[52px] bg-primary hover:bg-primary/90 text-primary-foreground"
                            onClick={async () => {
                              const result = await selesaikanPesananKasir(p.id)
                              if ('error' in result) {
                                alert(result.error)
                              } else {
                                pollData()
                              }
                            }}
                            aria-label="Selesai & kosongkan meja"
                          >
                            <CheckCircle className="w-6 h-6" />
                          </Button>
                        ) : p.metodePembayaran ? (
                          <Button
                            className="text-base min-h-[52px]"
                            onClick={() => openPayment(p)}
                            disabled={belumAdaShift}
                            title={
                              belumAdaShift
                                ? "Buka shift terlebih dahulu sebelum bertransaksi"
                                : undefined
                            }
                            aria-label="Proses pembayaran"
                          >
                            <CreditCard className="w-6 h-6" />
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            disabled
                            className="text-base min-h-[52px] opacity-50 cursor-not-allowed"
                            aria-label="Menunggu metode pembayaran"
                          >
                            <CreditCard className="w-6 h-6" />
                          </Button>
                        )}
                        <Button
                          variant="destructive"
                          onClick={() => openCancelDialog(p.id)}
                          className="text-base min-h-[52px]"
                          aria-label="Batalkan pesanan"
                        >
                          <XCircle className="w-6 h-6" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
            </StaggerGroup>
            </div>
          <div className="flex items-center justify-center gap-4 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBelumPage(p => Math.max(1, p - 1))}
              disabled={belumPage <= 1}
              className="h-9"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </Button>
              <span className="text-sm text-muted-foreground">
                {belumPage} / {totalBelumPages}
              </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBelumPage(p => Math.min(totalBelumPages, p + 1))}
              disabled={belumPage >= totalBelumPages}
              className="h-9"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          </>
        )
      ) : (
        /* Tab Riwayat */
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-card rounded-xl border p-4 text-center">
                <p className="text-sm text-muted-foreground">Total Pesanan</p>
                <p className="text-3xl font-bold text-foreground">{pesananRiwayatFiltered.length}</p>
              </div>
              <div className="bg-card rounded-xl border p-4 text-center">
                <p className="text-sm text-muted-foreground">Total Pendapatan</p>
                <p className="text-3xl font-bold text-primary">
                  {formatSingkat(totalPendapatan)}
                </p>
              </div>
              <div className="bg-card rounded-xl border p-4 text-center">
                <p className="text-sm text-muted-foreground">QRIS</p>
                <p className="text-3xl font-bold text-foreground">
                  {jumlahQRIS}
                </p>
              </div>
              <div className="bg-card rounded-xl border p-4 text-center">
                <p className="text-sm text-muted-foreground">Tunai</p>
                <p className="text-3xl font-bold text-foreground">
                  {jumlahTunai}
                </p>
              </div>
            </div>

          <div>
          <div className="bg-card rounded-xl border">
            <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-sm">No. Pesanan</TableHead>
                    <TableHead className="text-sm">Meja</TableHead>
                    <TableHead className="hidden sm:table-cell text-sm">Metode</TableHead>
                    <TableHead className="hidden lg:table-cell text-sm">Kasir</TableHead>
                    <TableHead className="text-sm">Total</TableHead>
                    <TableHead className="text-sm">Status</TableHead>
                    <TableHead className="hidden lg:table-cell text-sm">Waktu</TableHead>
                    <TableHead className="text-sm text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
              <TableBody>
                {paginatedRiwayat.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-muted-foreground text-base">
                      {filterId ? "Tidak ada riwayat dengan filter tersebut" : "Belum ada riwayat pembayaran"}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRiwayat.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs whitespace-nowrap">{nomorPesanan(p.id, p.createdAt)}</TableCell>
                      <TableCell className="text-sm">{p.nomorMeja}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {p.statusPembayaran === 'dibatalkan' ? (
                          <Badge className="bg-destructive/10 text-destructive border-destructive/30 text-xs px-2 py-0.5">-</Badge>
                        ) : p.metodePembayaran ? (
                          <Badge className={`${metodeColors[p.metodePembayaran as MetodePembayaran]} text-xs px-2 py-0.5`}>
                            {metodeLabels[p.metodePembayaran as MetodePembayaran]}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">{p.kasirUsername || "-"}</TableCell>
                      <TableCell className="font-bold text-sm whitespace-nowrap">{formatRupiah(p.totalHarga + (p.biayaAdmin || 0) + (p.ppn || 0))}</TableCell>
                        <TableCell>
                          <Badge className={`${refundPending(p) ? 'bg-amber-100 text-amber-800 border-amber-300' : statusBayarColors[p.statusPembayaran as StatusBayar]} text-xs px-2 py-0.5 whitespace-nowrap`}>
                            {refundPending(p) ? 'Refund Menunggu' : statusBayarLabels[p.statusPembayaran as StatusBayar] || p.statusPembayaran}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-sm whitespace-nowrap">
                          {formatWaktu(p.updatedAt || p.createdAt)}
                        </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center gap-1.5 justify-end">
                          {p.statusPembayaran === 'refund' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setRefundInfoTarget(p)}
                              title="Lihat bukti foto refund"
                            >
                              <ImageIcon className="w-4 h-4" />
                              <span>Bukti</span>
                            </Button>
                          )}
                          {p.statusPembayaran === "berhasil" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => printStruk({
                                id: p.id,
                                nomorMeja: p.nomorMeja,
                                items: p.items.map((i) => ({
                                  nama: i.namaMenu,
                                  jumlah: i.jumlah,
                                  harga: Number(i.hargaSaatPesan),
                                  catatan: i.catatanItem,
                                  cetakCopyMinuman: i.cetakCopyMinuman ?? false,
                                })),
                                totalHarga: Number(p.totalHarga),
                                dpNominal: p.dpNominal ? Number(p.dpNominal) : undefined,
                                subtotal: Number(p.totalHarga) + Number(p.diskonVoucher ?? 0),
                                diskon: Number(p.diskonVoucher ?? 0),
                                adminFee: p.biayaAdmin ? Number(p.biayaAdmin) : undefined,
                                ppn: p.ppn ? Number(p.ppn) : undefined,
                                metodePembayaran: p.metodePembayaran,
                                jumlahBayar: p.jumlahBayar ? Number(p.jumlahBayar) : undefined,
                                kembalian: Number(p.kembalian),
                                createdAt: p.createdAt,
                                kasirUsername: p.kasirUsername,
                                namaPelanggan: p.namaPelanggan,
                              })}
                            >
                              <Printer className="w-4 h-4" />
                              <span className="hidden xl:inline">Cetak</span>
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => openDetail(p)}>
                            <Eye className="w-4 h-4" />
                            <span className="hidden xl:inline">Detail</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
            </div>
          <div className="flex items-center justify-center gap-4 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRiwayatPage(p => Math.max(1, p - 1))}
              disabled={riwayatPage <= 1}
              className="h-9"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </Button>
            <span className="text-sm text-muted-foreground">
              {riwayatPage} / {totalRiwayatPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRiwayatPage(p => Math.min(totalRiwayatPages, p + 1))}
              disabled={riwayatPage >= totalRiwayatPages}
              className="h-9"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </>
      )}
      
      {/* Payment Dialog */}
      <Dialog open={isPaymentOpen} onOpenChange={(open) => { if (!open) { setShowPaymentInfo(false); setPaymentSuccess(false); setIsPaymentOpen(false) } }}>
        <DialogContent className="max-w-lg gap-3" onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            if (paymentSuccess) return
            if (showPaymentInfo && selectedMetode !== "tunai") {
              handlePaymentConfirm()
            } else if (selectedMetode === "tunai") {
              if (isBayarTunaiFinal) {
                handleBayar()
              } else {
                handleBayarTunaiStep()
              }
            } else {
              handleBayar()
            }
          }
        }}>
          {paymentSuccess ? (
            <>
              <DialogHeader>
                <DialogTitle className="sr-only">Pembayaran Berhasil</DialogTitle>
                <DialogDescription className="sr-only">
                  Pesanan #{selectedPesanan?.id} — Meja {selectedPesanan?.nomorMeja} telah dibayar
                </DialogDescription>
              </DialogHeader>
              <div className="text-center py-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-primary" />
                </div>
                <h2 className="text-xl font-bold mb-2">Pembayaran Berhasil!</h2>
                <p className="text-muted-foreground text-sm mb-4">Pesanan #{selectedPesanan?.id} — Meja {selectedPesanan?.nomorMeja} telah dibayar</p>
                <div className="flex flex-row gap-2 justify-center">
                  <Button
                    onClick={() => {
                      if (!selectedPesanan) return
                      printStruk({
                        id: selectedPesanan.id,
                        nomorMeja: selectedPesanan.nomorMeja,
                        items: selectedPesanan.items.map(i => ({
                          nama: i.namaMenu,
                          jumlah: i.jumlah,
                          harga: Number(i.hargaSaatPesan),
                          catatan: i.catatanItem,
                          cetakCopyMinuman: i.cetakCopyMinuman ?? false,
                        })),
                        totalHarga: Number(selectedPesanan.totalHarga),
                        dpNominal: selectedPesanan.dpNominal ? Number(selectedPesanan.dpNominal) : undefined,
                        subtotal: Number(selectedPesanan.totalHarga) + Number(selectedPesanan.diskonVoucher ?? 0),
                        diskon: Number(selectedPesanan.diskonVoucher ?? 0),
                        adminFee: selectedPesanan.biayaAdmin ? Number(selectedPesanan.biayaAdmin) : undefined,
                        ppn: selectedPesanan.ppn ? Number(selectedPesanan.ppn) : undefined,
                        metodePembayaran: selectedPesanan.metodePembayaran,
                        jumlahBayar: selectedPesanan.jumlahBayar ? Number(selectedPesanan.jumlahBayar) : undefined,
                        kembalian: Number(selectedPesanan.kembalian),
                        createdAt: selectedPesanan.createdAt,
                        kasirUsername: session?.user?.name || selectedPesanan.kasirUsername,
                        namaPelanggan: selectedPesanan.namaPelanggan,
                      })
                    }}
                  >
                    <Printer className="w-4 h-4 mr-1" />
                    Cetak Struk
                  </Button>
                  <Button variant="outline" onClick={() => { setIsPaymentOpen(false); setPaymentSuccess(false); pollData() }} className="">
                    Tutup
                  </Button>
                </div>
              </div>
            </>
          ) : showPaymentInfo && selectedMetode !== "tunai" ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg text-center">
                  Pembayaran {metodeLabels[selectedMetode]}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                <div className="bg-primary/5 border-2 border-primary/20 rounded-xl p-3 text-center">
                  {selectedMetode === "qris" ? (
                    <CreditCard className="w-8 h-8 mx-auto text-primary mb-1" />
                  ) : (
                    <Landmark className="w-8 h-8 mx-auto text-primary mb-1" />
                  )}
                  <p className="text-xl font-bold text-foreground">
                    {selectedPesanan && formatRupiah(getGrandTotal(selectedPesanan, selectedMetode))}
                  </p>
                  <p className="text-primary text-xs">Total Tagihan</p>
                </div>
                <div className="bg-muted rounded-xl p-3 space-y-1.5 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-xs">Order ID</span>
                    <span className="font-mono text-xs font-bold">
                      {selectedPesanan && nomorPesanan(selectedPesanan.id, selectedPesanan.createdAt)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-xs">Gross Amount</span>
                    <span className="font-bold text-sm">{selectedPesanan && formatRupiah(getGrandTotal(selectedPesanan, selectedMetode))}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-xs">Payment Type</span>
                    <Badge variant="outline" className="text-xs px-2 py-0.5">
                      {metodeLabels[selectedMetode]}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-xs">Meja</span>
                    <span className="font-bold text-sm">{selectedPesanan?.nomorMeja}</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground text-center">
                  Pelanggan mengklaim sudah membayar. Verifikasi pembayaran lalu klik Konfirmasi untuk menyelesaikan.
                </p>
              </div>
              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={() => { setShowPaymentInfo(false); setSubmitting(false); setIsPaymentOpen(false); pollData() }}
                  className="text-sm flex-1"
                >
                  Tutup
                </Button>
                <Button
                  onClick={() => handlePaymentConfirm()}
                  disabled={submitting}
                  className="text-sm flex-1"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4 mr-1" />
                  )}
                  Konfirmasi Pembayaran
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg">Pembayaran - Meja {selectedPesanan?.nomorMeja}</DialogTitle>
              </DialogHeader>
              
              {!(isBayarTunaiFinal && selectedMetode === "tunai") && (
              <>
              {/* Total Display */}
              <div className="bg-primary/5 border-2 border-primary/20 rounded-xl p-3 text-center">
                <p className="text-xl font-bold text-foreground">
                    {selectedPesanan && formatRupiah(getGrandTotal(selectedPesanan, selectedMetode))}
                </p>
                <p className="text-primary text-xs">
                  {selectedPesanan && (selectedPesanan.dpNominal || 0) > 0 ? "Sisa Tagihan (Pelunasan)" : "Total Tagihan"}
                </p>
              </div>

              {selectedPesanan && (selectedPesanan.dpNominal || 0) > 0 && (
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-2.5 text-xs text-foreground/80 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Pre-order / Menu:</span>
                    <span className="font-medium text-foreground">{formatRupiah(selectedPesanan.totalHarga)}</span>
                  </div>
                  <div className="flex justify-between text-primary">
                    <span>DP Reservasi (Telah Lunas):</span>
                    <span className="font-semibold">- {formatRupiah(selectedPesanan.dpNominal || 0)}</span>
                  </div>
                  <div className="flex justify-between font-bold border-t border-primary/20 pt-1 text-foreground">
                    <span>Sisa Yang Harus Dibayar:</span>
                    <span>{formatRupiah(getGrandTotal(selectedPesanan, selectedMetode))}</span>
                  </div>
                </div>
              )}

              {/* Payment Method Selection */}
              <div className="space-y-1.5">
                <p className="text-sm font-semibold">Pilih Metode Pembayaran</p>
                {selectedPesanan?.metodePembayaran && (
                  <p className="text-xs text-primary">
                    Customer memilih: <strong>{metodeLabels[selectedPesanan.metodePembayaran as MetodePembayaran]}</strong>
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {(["qris", "tunai"] as MetodePembayaran[]).map((metode) => {
      const current = selectedPesanan?.metodePembayaran
      const isDisabled = current && current !== metode && (
        current === "tunai" || metode !== "tunai"
      )
                    return (
                      <button
                        key={metode}
                        type="button"
                        disabled={!!isDisabled}
                        onClick={() => setSelectedMetode(metode)}
                        className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border-2 transition-all ${
                          selectedMetode === metode
                            ? "border-primary bg-primary/5 scale-105"
                            : isDisabled
                              ? "border-border bg-muted opacity-50 cursor-not-allowed"
                              : "border-border hover:border-foreground/30"
                        }`}
                      >
                        {metodeIcons[metode]}
                        <span className="text-xs font-semibold">{metodeLabels[metode]}</span>
                      </button>
                    )}
                  )}
                </div>
                {selectedPesanan?.metodePembayaran && selectedMetode !== selectedPesanan.metodePembayaran && (
                  selectedPesanan.metodePembayaran !== "tunai" && selectedMetode === "tunai" ? (
                    <p className="text-xs text-amber-600">
                      Metode diubah dari {metodeLabels[selectedPesanan.metodePembayaran as MetodePembayaran]} — pastikan pelanggan setuju.
                    </p>
                  ) : selectedPesanan.metodePembayaran === "tunai" && selectedMetode !== "tunai" ? (
                    <p className="text-xs text-destructive">
                      Hanya bisa ganti dari QRIS ke Tunai
                    </p>
                  ) : null
                )}
              </div>
              </>
              )}

              {/* Tunai Input */}
              {isBayarTunaiFinal && selectedMetode === "tunai" ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-center space-y-2">
                  <PopIn className="mx-auto w-fit">
                    <CheckCircle className="w-10 h-10 mx-auto text-amber-600" />
                  </PopIn>
                  <p className="text-base font-bold">Konfirmasi Pembayaran Tunai</p>
                  <div className="bg-card rounded-lg p-3 space-y-1.5 text-left text-sm">
                    {selectedPesanan && (selectedPesanan.dpNominal || 0) > 0 && (
                      <div className="flex justify-between text-xs text-primary">
                        <span>DP Reservasi (Lunas)</span>
                        <span className="font-semibold">- {formatRupiah(selectedPesanan.dpNominal || 0)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {selectedPesanan && (selectedPesanan.dpNominal || 0) > 0 ? "Sisa Tagihan" : "Total Tagihan"}
                      </span>
                      <span className="font-bold">{selectedPesanan && formatRupiah(getGrandTotal(selectedPesanan, selectedMetode))}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Dibayar</span>
                      <span className="font-bold text-primary">{formatRupiah(parseFloat(jumlahBayar) || 0)}</span>
                    </div>
                    <div className="flex justify-between font-bold border-t pt-1.5">
                      <span>Kembalian</span>
                      <span className={kembalian >= 0 ? "text-primary" : "text-destructive"}>
                        {formatRupiah(kembalian)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-amber-700 dark:text-amber-400">Pastikan jumlah uang yang diterima sudah sesuai.</p>
                </div>
              ) : selectedMetode === "tunai" && (
                <div className="space-y-3 bg-card rounded-xl border p-4">
                  <div className="text-center">
                    <p className="text-sm font-semibold text-foreground">Jumlah Uang Diterima</p>
                    <p className="text-[10px] text-muted-foreground">Masukkan nominal dalam ribuan (contoh: 50 = Rp 50.000)</p>
                  </div>
                  <div className="relative max-w-xs mx-auto">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-lg font-bold pointer-events-none">Rp</span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={inputRibuan}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, '')
                        const num = parseInt(raw) || 0
                        setInputRibuan(raw)
                        setJumlahBayar(num > 0 ? String(num * 1000) : '')
                      }}
                      placeholder="0"
                      className="text-2xl py-5 text-center font-bold pl-10 pr-14"
                      autoFocus
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground text-lg font-bold pointer-events-none">
                      .000
                    </span>
                  </div>
                  <div className="bg-muted/30 rounded-xl p-3 space-y-1.5 text-sm divide-y divide-border">
                    {selectedPesanan && (selectedPesanan.dpNominal || 0) > 0 && (
                      <div className="flex justify-between pb-1 text-xs text-primary">
                        <span>DP Reservasi (Lunas)</span>
                        <span className="font-semibold">- {formatRupiah(selectedPesanan.dpNominal || 0)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pb-1.5">
                      <span className="text-muted-foreground">
                        {selectedPesanan && (selectedPesanan.dpNominal || 0) > 0 ? "Sisa Tagihan" : "Total Tagihan"}
                      </span>
                      <span className="font-semibold">{selectedPesanan && formatRupiah(getGrandTotal(selectedPesanan, selectedMetode))}</span>
                    </div>
                    <div className="flex justify-between pt-1.5">
                      <span className="text-muted-foreground">Dibayar</span>
                      <span className="font-semibold text-primary">{inputRibuan ? formatRupiah(parseFloat(jumlahBayar) || 0) : "-"}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 text-base">
                      <span className="font-medium">Kembalian</span>
                      <span className={inputRibuan ? (kembalian >= 0 ? "font-bold text-primary" : "font-bold text-destructive") : "text-muted-foreground"}>
                        {inputRibuan ? formatRupiah(kembalian) : "-"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <DialogFooter className="gap-2">
                {isBayarTunaiFinal && selectedMetode === "tunai" ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => setIsBayarTunaiFinal(false)}
                      className="text-sm flex-1"
                    >
                      Kembali
                    </Button>
                    <Button
                      onClick={handleBayar}
                      disabled={submitting}
                      className="text-sm flex-1"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle className="w-4 h-4 mr-1" />
                      )}
                      Bayar Tunai
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => setIsPaymentOpen(false)}
                      className="text-sm flex-1"
                    >
                      Batal
                    </Button>
                    <Button
                      onClick={selectedMetode === "tunai" ? () => handleBayarTunaiStep() : () => handleBayar()}
                      disabled={selectedMetode === "tunai" ? false : submitting}
                      className="text-sm flex-1"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle className="w-4 h-4 mr-1" />
                      )}
                      {selectedMetode === "tunai" ? "Bayar Tunai" : "Bayar QRIS"}
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-hidden grid-rows-[auto_1fr_auto]">
          <DialogHeader>
            <DialogTitle className="text-2xl">Detail Pesanan #{selectedPesanan?.id} - Meja {selectedPesanan?.nomorMeja}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col min-h-0 overflow-hidden">
            <div className="space-y-4 overflow-y-auto min-h-0 pr-1" style={{ maxHeight: 210 }}>
              {selectedPesanan && selectedPesanan.items.map((item) => {
                const { varian, catatan } = pisahCatatanItem(item.catatanItem)
                return (
                  <div key={item.id} className="flex justify-between items-center p-3 bg-muted rounded-lg">
                    <div>
                      <p className="text-lg font-medium flex items-center gap-2">
                        {item.namaMenu}
                        {varian && <VarianBadge varian={varian} />}
                      </p>
                      <p className="text-base text-muted-foreground">{item.jumlah}x @ {formatRupiah(item.hargaSaatPesan)}</p>
                      {catatan && <p className="text-sm text-amber-600">Catatan: {catatan}</p>}
                    </div>
                    <span className="text-lg font-semibold">{formatRupiah(item.hargaSaatPesan * item.jumlah)}</span>
                  </div>
                )
              })}
            </div>
            <div className="border-t pt-4 mt-4">
              <div className="flex justify-between text-2xl font-bold">
                <span>Total</span>
                <span className="text-primary">{selectedPesanan && formatRupiah(getGrandTotal(selectedPesanan))}</span>
              </div>
            </div>
            {selectedPesanan?.metodePembayaran && (
              <div className="text-base text-foreground space-y-2 bg-muted p-4 rounded-lg mt-4">
                {selectedPesanan.namaPelanggan && <p>Pelanggan: <span className="font-medium">{selectedPesanan.namaPelanggan}</span></p>}
                <p>Metode: <Badge className={`${metodeColors[selectedPesanan.metodePembayaran as MetodePembayaran]} text-base px-3 py-1`}>{metodeLabels[selectedPesanan.metodePembayaran as MetodePembayaran]}</Badge></p>
                {selectedPesanan.kasirUsername && <p>Kasir: {selectedPesanan.kasirUsername}</p>}
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 flex-wrap">
            {selectedPesanan && selectedPesanan.statusPembayaran !== 'menunggu' && (
              <>
                {selectedPesanan.statusPembayaran === 'berhasil' && selectedPesanan.statusPesanan === 'diproses' && (
                  <Button
                    size="lg"
                    onClick={async () => {
                      if (!selectedPesanan) return
                      const result = await selesaikanPesananKasir(selectedPesanan.id)
                      if ('error' in result) {
                        alert(result.error)
                      } else {
                        setIsDetailOpen(false)
                        pollData()
                      }
                    }}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground flex-1"
                  >
                    <CheckCircle className="w-5 h-5 mr-2" />
                    Selesai &amp; Kosongkan Meja
                  </Button>
                )}
                {activeTab === "belum" && canRefund(selectedPesanan) && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      const target = selectedPesanan
                      setIsDetailOpen(false)
                      setRefundTarget(target)
                    }}
                    className="text-destructive border-destructive/30 hover:bg-destructive/5"
                  >
                    <Undo2 className="w-5 h-5 mr-2" />
                    Refund
                  </Button>
                )}
                <Button variant="outline" size="lg" onClick={() => printStruk({
                  id: selectedPesanan.id,
                  nomorMeja: selectedPesanan.nomorMeja,
                  items: selectedPesanan.items.map(i => ({
                    nama: i.namaMenu,
                    jumlah: i.jumlah,
                    harga: Number(i.hargaSaatPesan),
                    catatan: i.catatanItem,
                    cetakCopyMinuman: i.cetakCopyMinuman ?? false,
                  })),
                  totalHarga: Number(selectedPesanan.totalHarga),
                  dpNominal: selectedPesanan.dpNominal ? Number(selectedPesanan.dpNominal) : undefined,
                  subtotal: Number(selectedPesanan.totalHarga) + Number(selectedPesanan.diskonVoucher ?? 0),
                  diskon: Number(selectedPesanan.diskonVoucher ?? 0),
                  adminFee: selectedPesanan.biayaAdmin ? Number(selectedPesanan.biayaAdmin) : undefined,
                  ppn: selectedPesanan.ppn ? Number(selectedPesanan.ppn) : undefined,
                  metodePembayaran: selectedPesanan.metodePembayaran,
                  jumlahBayar: selectedPesanan.jumlahBayar ? Number(selectedPesanan.jumlahBayar) : undefined,
                  kembalian: Number(selectedPesanan.kembalian),
                  createdAt: selectedPesanan.createdAt,
                  waiterUsername: selectedPesanan.waiterUsername,
                  kasirUsername: selectedPesanan.kasirUsername,
                  namaPelanggan: selectedPesanan.namaPelanggan,
                })}>
                  <Printer className="w-5 h-5 mr-2" />
                  Cetak Struk
                </Button>
              </>
            )}
            <Button variant="outline" size="lg" onClick={() => setIsDetailOpen(false)} className="text-base">
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      {/* Refund Dialog (kasir only) */}
      <RefundDialog
        open={refundTarget !== null}
        onOpenChange={(open) => { if (!open) setRefundTarget(null) }}
        pesanan={refundTarget ? {
          id: refundTarget.id,
          nomorMeja: refundTarget.nomorMeja,
          totalHarga: refundTarget.totalHarga,
          namaPelanggan: refundTarget.namaPelanggan,
        } : null}
        onSuccess={() => {
          setRefundTarget(null)
          pollData()
        }}
      />

      <RefundDetailDialog
        open={refundInfoTarget !== null}
        onOpenChange={(open) => { if (!open) setRefundInfoTarget(null) }}
        pesananId={refundInfoTarget?.id ?? null}
        nomorMeja={refundInfoTarget?.nomorMeja}
      />

      {/* Cancel Confirmation - Step 1 */}
      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl text-center">Batalkan Pesanan</DialogTitle>
          </DialogHeader>
          <div className="text-center py-6">
            <XCircle className="w-20 h-20 mx-auto mb-4 text-destructive" />
            <p className="text-xl font-semibold mb-2">Yakin ingin batalkan pesanan ini?</p>
            <p className="text-muted-foreground">Pesanan #{cancelPesananId} akan dibatalkan dan tidak bisa dikembalikan.</p>
          </div>
          <DialogFooter className="gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setIsCancelDialogOpen(false)
                setCancelPesananId(null)
              }}
              className="text-base flex-1"
            >
              Tidak
            </Button>
            <Button
              variant="destructive"
              size="lg"
              onClick={handleBatalStep1}
              className="text-base flex-1"
            >
              Ya, Batalkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation - Step 2: Type KONFIRMASI */}
      <Dialog open={isConfirmCancelDialogOpen} onOpenChange={setIsConfirmCancelDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl text-center">Konfirmasi Pembatalan</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="bg-destructive/5 border-2 border-destructive/20 rounded-xl p-4 text-center">
              <p className="text-lg font-semibold text-destructive">PERHATIAN!</p>
              <p className="text-sm text-destructive mt-1">Tindakan ini tidak dapat dibatalkan.</p>
            </div>
            <div>
              <p className="text-sm text-foreground mb-2">
                Ketik <span className="font-bold text-destructive">KONFIRMASI</span> untuk melanjutkan pembatalan:
              </p>
              <Input
                type="text"
                value={cancelConfirmInput}
                onChange={(e) => setCancelConfirmInput(e.target.value)}
                placeholder="Ketik KONFIRMASI"
                className="text-lg py-5 text-center font-bold tracking-widest"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter className="gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setIsConfirmCancelDialogOpen(false)
                setCancelConfirmInput("")
                setCancelPesananId(null)
              }}
              className="text-base flex-1"
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              size="lg"
              onClick={handleBatalFinal}
              disabled={cancelConfirmInput !== "KONFIRMASI"}
              className="text-base flex-1"
            >
              Konfirmasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Method Change Warning */}
      <Dialog open={showMethodWarning} onOpenChange={(open) => { if (!open) { setShowMethodWarning(false); pendingMethodAction.current = null } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg text-center text-amber-600">Peringatan!</DialogTitle>
          </DialogHeader>
          <div className="text-center py-4 space-y-3">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
              <span className="text-2xl font-bold text-amber-600">!</span>
            </div>
            <p className="text-base font-semibold">Metode pembayaran diubah!</p>
            <p className="text-sm text-muted-foreground">
              Customer memilih <strong>{selectedPesanan?.metodePembayaran ? metodeLabels[selectedPesanan.metodePembayaran as MetodePembayaran] : '-'}</strong>,
              Anda akan memproses dengan <strong>{metodeLabels[selectedMetode]}</strong>.
            </p>
            <p className="text-sm text-amber-700 font-medium">
              Pastikan pelanggan sudah setuju dengan perubahan ini.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => { setShowMethodWarning(false); pendingMethodAction.current = null }}
              className="text-sm flex-1"
            >
              Batal
            </Button>
            <Button
              onClick={handleMethodWarningProceed}
              className="text-sm flex-1"
            >
              Ya, Lanjutkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardPage>
  )
}

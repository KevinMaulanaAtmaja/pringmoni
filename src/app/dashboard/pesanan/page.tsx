"use client"

import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { LoadingProgress, ambilProgresTerakhir } from "@/components/ui/loading-progress"
import { getPesananForDashboard, updateStatusPesanan, markPesananSelesai, getPesananById, markItemDiantar } from "@/app/actions/pesanan"
import { StatusPesanan } from "@prisma/client"
import { Eye, Printer, CheckCircle, SearchX, Inbox, XCircle, ChevronLeft, ChevronRight, Clock, ArrowRightLeft, Undo2 } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import Link from "next/link"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { VoiceSearchButton } from "@/components/dashboard/voice-search-button"
import { useUserRole } from "@/lib/user-context"
import type { printStruk as PrintStrukFn } from "@/lib/print-struk"

type StrukData = Parameters<typeof PrintStrukFn>[0]

async function muatDanCetakStruk(data: StrukData) {
  const { printStruk } = await import("@/lib/print-struk")
  printStruk(data)
}
import { pisahCatatanItem } from "@/lib/catatan-item"
import { VarianBadge } from "@/components/ui/varian-badge"
import { useNotification } from "@/hooks/use-notification"
import { useOrdersRealtime } from "@/hooks/use-orders-realtime"
import { StaggerGroup } from "@/components/motion/stagger-group"
import { RefundDialog } from "@/components/pesanan/refund-dialog"
import { RefundApprovalCard } from "@/components/pesanan/refund-approval-card"
import { isRefundPending, isRefundWithinLimit } from "@/lib/refund"
import { useSession } from "next-auth/react"
import { useOptionalGlobalLoading } from "@/components/layout/loading-context"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"

const statusColors: Record<string, string> = {
  menunggu: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  diproses: "bg-chart-5/15 text-chart-5",
  selesai: "bg-primary/10 text-primary",
  dibatalkan: "bg-destructive/10 text-destructive",
  refund: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
}

const statusBayarColors: Record<string, string> = {
  menunggu: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  berhasil: "bg-primary/10 text-primary",
  dibatalkan: "bg-destructive/10 text-destructive",
  refund: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
}

const ACTIVE_ORDER_WINDOW_MS = 24 * 60 * 60 * 1000

interface PesananItem {
  id: number
  mejaId: number
  meja: string
  tipeMeja: string
  status: string
  statusBayar: string
  refundCatatan?: string | null
  refundedAt?: string | null
  metodePembayaran?: string | null
  total: number
  items: number
  itemNames: string[]
  sisaItems: number
  waktu: string
  updatedAt: string
  waiterUsername?: string | null
  namaPelanggan?: string | null
}

interface PesananDetail {
  id: number
  nomor_meja: string
  tipe_meja: string
  status_pesanan: string
  status_pembayaran: string
  total_harga: number
  diskon_voucher: number
  dp_nominal?: number
  biaya_admin: number | null
  ppn: number | null
  metode_pembayaran?: string | null
  jumlah_bayar?: number | null
  kembalian?: number
  created_at: Date
  updated_at: Date
  waiter_username: string | null
  kasir_username: string | null
  nama_pelanggan?: string | null
  catatan?: string | null
  items: Array<{
    id: number
    menu_id: number
    nama_menu: string
    jumlah: number
    harga_saat_pesan: number
    catatan_item: string | null
    foto_urls: string[]
    cetak_copy_minuman?: boolean
    status_antar: string
  }>
}

export default function PesananPage() {
  const userRole = useUserRole()
  const { data: session } = useSession()
  const rawRole = ((session?.user?.role as string) || userRole || 'kasir').toLowerCase()
  const role = rawRole === 'kasir' ? 'cashier' : rawRole
  const refundPending = (p: PesananItem) => isRefundPending(p.refundCatatan, p.refundedAt)
  const refundEligible = (p: PesananItem) =>
    role === 'cashier' &&
    p.statusBayar === 'berhasil' &&
    p.status !== 'dibatalkan' &&
    p.status !== 'refund' &&
    !refundPending(p)
  const canRefund = (p: PesananItem) =>
    refundEligible(p) && isRefundWithinLimit(p.waktu)
  const router = useRouter()
  const { notifyNewOrder, notifyOrderPaid } = useNotification()
  const prevNotifiedOrderIdsRef = useRef<Set<number>>(new Set())
  const prevPaidIdsRef = useRef<Set<number>>(new Set())
  const initializedRef = useRef(false)

  const [activeTab, setActiveTab] = useState<"aktif" | "riwayat">("aktif")

  const [pesanan, setPesanan] = useState<PesananItem[]>([])
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState(() => Math.max(ambilProgresTerakhir(), 4))
  const [dataReady, setDataReady] = useState(false)
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const [filterSearchAktif, setFilterSearchAktif] = useState("")
  const [filterStatusAktif, setFilterStatusAktif] = useState<string>("all")
  const [filterSearch, setFilterSearch] = useState("")
  const [filterPeriod, setFilterPeriod] = useState<'all' | 'today' | 'week' | 'month'>('all')

  const [selectedPesanan, setSelectedPesanan] = useState<PesananDetail | null>(null)
  const [selectedPesananForComplete, setSelectedPesananForComplete] = useState<PesananDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailLoadingComplete, setDetailLoadingComplete] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [showCompleteModal, setShowCompleteModal] = useState(false)
  const [debugError, setDebugError] = useState<string | null>(null)
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({})
  const [refundTarget, setRefundTarget] = useState<PesananItem | null>(null)

  const toggleItemCheck = useCallback(async (pesananId: number, itemId: number) => {
    const key = `${pesananId}-${itemId}`
    // Get the current state before optimistic update
    const currentState = checkedMap[key] ?? false
    const newState = !currentState

    // Optimistic update — toggle visually immediately
    setCheckedMap(prev => ({ ...prev, [key]: newState }))

    const result = await markItemDiantar(itemId)
    if (result.error) {
      // Revert on error
      setCheckedMap(prev => ({ ...prev, [key]: currentState }))
    } else {
      // Ensure sync with server state (should match our optimistic state)
      setCheckedMap(prev => ({ ...prev, [key]: result.statusAntar === 'diantar' }))
    }
  }, [checkedMap])
  
  const pesananAktif = pesanan.filter(p =>
    (p.status === 'menunggu' || p.status === 'diproses') &&
    Date.now() - new Date(p.waktu).getTime() <= ACTIVE_ORDER_WINDOW_MS
  )
  const pesananRiwayat = pesanan.filter(p => p.status !== 'menunggu' && p.status !== 'diproses')

  const filteredAktif = useMemo(() => {
    let result = pesananAktif
    if (filterStatusAktif !== "all") {
      result = result.filter(p => p.status === filterStatusAktif)
    }
    if (filterSearchAktif) {
      const q = filterSearchAktif.toLowerCase()
      result = result.filter(p =>
        `#${p.id}`.includes(q) ||
        p.meja.toLowerCase().includes(q)
      )
    }
    return result
  }, [pesananAktif, filterSearchAktif, filterStatusAktif])

  const [aktifPage, setAktifPage] = useState(1)
  const aktifPerPage = 6
  const totalAktifPages = Math.ceil(filteredAktif.length / aktifPerPage) || 1
  const paginatedAktif = filteredAktif.slice(
    (aktifPage - 1) * aktifPerPage,
    aktifPage * aktifPerPage
  )

  useEffect(() => {
    setAktifPage(1)
  }, [filteredAktif.length])

  const filteredRiwayat = useMemo(() => {
    let result = pesananRiwayat

    if (filterPeriod !== 'all') {
      const now = new Date()
      let startDate: Date
      if (filterPeriod === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      } else if (filterPeriod === 'week') {
        // "Minggu Ini" = sejak hari Senin minggu berjalan.
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        startDate.setDate(startDate.getDate() - ((startDate.getDay() + 6) % 7))
      } else {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
      }
      result = result.filter(p => new Date(p.waktu) >= startDate)
    }

    if (filterSearch) {
      const q = filterSearch.toLowerCase()
      result = result.filter(p =>
        `#${p.id}`.includes(q) ||
        p.meja.toLowerCase().includes(q)
      )
    }

    return result
  }, [pesananRiwayat, filterPeriod, filterSearch])

  const totalPendapatan = useMemo(() =>
    filteredRiwayat
      .filter(p => p.statusBayar === 'berhasil')
      .reduce((sum, p) => sum + p.total, 0),
    [filteredRiwayat]
  )
  const jumlahSelesai = useMemo(() =>
    filteredRiwayat.filter(p => p.status === 'selesai').length,
    [filteredRiwayat]
  )
  const jumlahDibatalkan = useMemo(() =>
    filteredRiwayat.filter(p => p.status === 'dibatalkan').length,
    [filteredRiwayat]
  )
  const jumlahLunas = useMemo(() =>
    filteredRiwayat.filter(p => p.statusBayar === 'berhasil').length,
    [filteredRiwayat]
  )
  const mejaFavorit = useMemo(() => {
    if (filteredRiwayat.length === 0) return null
    const counts: Record<string, number> = {}
    filteredRiwayat.forEach(p => {
      counts[p.meja] = (counts[p.meja] || 0) + 1
    })
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])
    return { meja: sorted[0][0], count: sorted[0][1] }
  }, [filteredRiwayat])

  const [riwayatPage, setRiwayatPage] = useState(1)
  const riwayatPerPage = 10
  const totalRiwayatPages = Math.ceil(filteredRiwayat.length / riwayatPerPage) || 1
  const paginatedRiwayat = filteredRiwayat.slice(
    (riwayatPage - 1) * riwayatPerPage,
    riwayatPage * riwayatPerPage
  )

  useEffect(() => {
    setRiwayatPage(1)
  }, [filteredRiwayat.length])

  const fetchData = async () => {
    setLoading(true)
    setDataReady(false)
    setDebugError(null)
    setProgress(p => Math.max(p, ambilProgresTerakhir(), 4))
    if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    progressTimerRef.current = setInterval(() => {
      setProgress(p => Math.min(88, Math.max(p, 4) + Math.max(0.6, (88 - p) * 0.14)))
    }, 90)
    try {
      const pesananResult = await getPesananForDashboard()

      if (pesananResult && 'error' in pesananResult) {
        setDebugError(pesananResult.error as string)
        setPesanan([])
      } else if (Array.isArray(pesananResult)) {
        setPesanan(pesananResult as PesananItem[])
      }
      setDataReady(true)
      setProgress(100)
    } catch (err) {
      console.error('Fetch error:', err)
      setDebugError(String(err))
      setDataReady(true)
      setProgress(100)
    } finally {
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current)
        progressTimerRef.current = null
      }
    }
  }

  const globalLoading = useOptionalGlobalLoading()

  const handleLoadingComplete = useCallback(() => {
    if (!dataReady) return
    globalLoading?.hide()
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setLoading(false))
    })
  }, [dataReady, globalLoading])

  useEffect(() => {
    fetchData()
    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    }
  }, [])

  const pollDataAktif = useCallback(async () => {
    try {
      const pesananResult = await getPesananForDashboard()
      if (!('error' in pesananResult) && Array.isArray(pesananResult)) {
        setPesanan(pesananResult as PesananItem[])
      }
    } catch {}
  }, [])

  useEffect(() => {
    const interval = setInterval(pollDataAktif, 30000)
    return () => clearInterval(interval)
  }, [pollDataAktif])

  useOrdersRealtime(pollDataAktif)

  // Deteksi pesanan yang baru dibayar untuk notifikasi suara
  useEffect(() => {
    const newOrders = pesanan.filter(
      p => p.metodePembayaran && !prevNotifiedOrderIdsRef.current.has(p.id)
    )

    if (initializedRef.current && newOrders.length > 0) {
      for (const order of newOrders) {
        notifyNewOrder(order.meja, order.namaPelanggan)
      }
    }

    // Deteksi pesanan yang baru dibayar
    const paidOrders = pesanan.filter(
      p => p.statusBayar === 'berhasil' && !prevPaidIdsRef.current.has(p.id)
    )
    if (initializedRef.current && paidOrders.length > 0) {
      for (const order of paidOrders) {
        notifyOrderPaid(order.meja, order.namaPelanggan, order.total)
      }
    }

    if (pesanan.length > 0) {
      initializedRef.current = true
    }
    for (const order of newOrders) {
      prevNotifiedOrderIdsRef.current.add(order.id)
    }
    prevPaidIdsRef.current = new Set(
      pesanan.filter(p => p.statusBayar === 'berhasil').map(p => p.id)
    )
  }, [pesanan, notifyOrderPaid])
  
  const resetFilter = () => {
    setFilterSearchAktif("")
    setFilterSearch("")
    setFilterPeriod("all")
  }

  const openDetailModal = async (pesananId: number) => {
    setDetailLoading(true)
    setShowDetailModal(true)
    try {
      const result = await getPesananById(pesananId)
      if ('error' in result) {
        setShowDetailModal(false)
      } else {
        const detail = result as unknown as PesananDetail
        setSelectedPesanan({
          ...detail,
          items: detail.items.map(item => ({ ...item, checked: false }))
        })
      }
    } catch {
      setShowDetailModal(false)
    } finally {
      setDetailLoading(false)
    }
  }

  const openDetailModalForComplete = async (pesananId: number) => {
    setDetailLoadingComplete(true)
    setShowCompleteModal(true)
    try {
      const result = await getPesananById(pesananId)
      if ('error' in result) {
        setShowCompleteModal(false)
      } else {
        const detail = result as unknown as PesananDetail
        const map: Record<string, boolean> = {}
        detail.items.forEach(item => {
          map[`${pesananId}-${item.id}`] = item.status_antar === 'diantar'
        })
        setCheckedMap(map)
        setSelectedPesananForComplete(detail)
      }
    } catch {
      setShowCompleteModal(false)
    } finally {
      setDetailLoadingComplete(false)
    }
  }

  const handleUpdateStatus = async (id: number, newStatus: string) => {
    const result = await updateStatusPesanan(id, newStatus as StatusPesanan)
    if ('error' in result && result.error) {
      alert(result.error)
      return
    }
    fetchData()
  }

  const handleMarkArrived = async (id: number) => {
    const result = await markPesananSelesai(id)
    if ('error' in result && result.error) {
      alert(result.error)
      return
    }
    setCheckedMap({})
    setShowCompleteModal(false)
    setSelectedPesananForComplete(null)
    fetchData()
  }

  if (loading) {
    return (
      <LoadingProgress
        title="Kelola Pesanan"
        label="Memuat data pesanan"
        target={progress}
        mulaiDariTerakhir
        onComplete={handleLoadingComplete}
      />
    )
  }
  if (debugError) {
    return (
      <DashboardPage>
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 py-12 text-center">
          <p className="mb-2 text-lg font-medium text-destructive">Error: {debugError}</p>
          <p className="mb-4 text-sm text-muted-foreground">Pastikan Anda sudah login dan memiliki akses.</p>
          <Button onClick={() => { setDebugError(null); fetchData(); }}>Coba Lagi</Button>
        </div>
      </DashboardPage>
    )
  }
  
  return (
    <DashboardPage>
      <DashboardPageHeader title="Kelola Pesanan" description="Pantau dan proses pesanan masuk." />
      {role === "owner" && (
        <RefundApprovalCard onChanged={() => { void (async () => { const r = await getPesananForDashboard(); if (Array.isArray(r)) setPesanan(r as PesananItem[]) })() }} />
      )}
      {/* Tabs & Filter */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex gap-3">
          <Button
            size="lg"
            variant={activeTab === "aktif" ? "default" : "outline"}
            onClick={() => setActiveTab("aktif")}
            className={`text-base px-6 ${activeTab === "aktif" ? "bg-chart-5 hover:bg-chart-5/80" : ""}`}
          >
            <Clock className="w-5 h-5 mr-2" />
            Pesanan Aktif ({filteredAktif.length})
          </Button>
          <Button
            size="lg"
            variant={activeTab === "riwayat" ? "default" : "outline"}
            onClick={() => setActiveTab("riwayat")}
            className={`text-base px-6 ${activeTab === "riwayat" ? "bg-chart-5 hover:bg-chart-5/80" : ""}`}
          >
            <ArrowRightLeft className="w-5 h-5 mr-2" />
            Riwayat ({pesananRiwayat.length})
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === "aktif" && (
            <>
              {(["all", "menunggu", "diproses"] as const).map((s) => (
                <Button
                  key={s}
                  size="default"
                  variant={filterStatusAktif === s ? "default" : "outline"}
                  onClick={() => setFilterStatusAktif(s)}
                  className={`text-sm ${filterStatusAktif === s ? "bg-chart-5 hover:bg-chart-5/80" : ""}`}
                >
                  {s === 'all' ? 'Semua' : s === 'menunggu' ? 'Menunggu' : 'Diproses'}
                </Button>
              ))}
            </>
          )}
          {activeTab === "riwayat" && (
            <>
              {(['all', 'today', 'week', 'month'] as const).map((period) => (
                <Button
                  key={period}
                  size="default"
                  variant={filterPeriod === period ? "default" : "outline"}
                  onClick={() => setFilterPeriod(period)}
                  className={`text-sm ${filterPeriod === period ? "bg-chart-5 hover:bg-chart-5/80" : ""}`}
                >
                  {period === 'all' ? 'Semua' : 
                   period === 'today' ? 'Hari Ini' :
                   period === 'week' ? 'Minggu Ini' : 'Bulan Ini'}
                </Button>
              ))}
            </>
          )}
          <div className="relative">
            <Input
              type="text"
              placeholder="Cari #id / meja..."
              value={activeTab === "aktif" ? filterSearchAktif : filterSearch}
              onChange={(e) => activeTab === "aktif" ? setFilterSearchAktif(e.target.value) : setFilterSearch(e.target.value)}
              className="max-w-[160px] text-sm h-9 pr-7"
            />
             {activeTab === "aktif" && filterSearchAktif && (
               <button
                 type="button"
                 onClick={() => setFilterSearchAktif("")}
                 className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground/80"
               >
                 <XCircle className="w-4 h-4" />
               </button>
              )}
           </div>
           <VoiceSearchButton
             onTranskrip={(teks) => {
               if (activeTab === "aktif") {
                 setFilterSearchAktif(teks)
               } else {
                 setFilterSearch(teks)
               }
             }}
           />
           {activeTab === "riwayat" && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilter}
                className={`h-9 px-2 ${filterSearch || filterPeriod !== 'all' ? '' : 'invisible'}`}
              >
                Reset
              </Button>
            </>
          )}
        </div>
      </div>

      {activeTab === "aktif" ? (
        /* ---- TAB AKTIF ---- */
        filteredAktif.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground bg-card rounded-lg border">
            {filterSearchAktif ? (
              <SearchX className="w-20 h-20 mx-auto mb-4 text-orange-400" />
            ) : (
              <Inbox className="w-20 h-20 mx-auto mb-4 text-chart-5/60" />
            )}
            <p className="text-xl font-medium">{filterSearchAktif ? `Tidak ditemukan "${filterSearchAktif}"` : "Tidak ada pesanan aktif"}</p>
          </div>
        ) : (
          <>
          <StaggerGroup className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4">
            {paginatedAktif.map((p) => (
              <div
                key={p.id}
                data-stagger-item
                className="flex flex-col rounded-xl border border-dashed border-border bg-card shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Kop struk */}
                <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-heading text-lg font-bold leading-tight">Meja {p.meja}</h3>
                    <p className="font-mono text-[11px] text-muted-foreground">#{p.id}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {Date.now() - new Date(p.updatedAt).getTime() < 60000 && p.statusBayar === 'berhasil' && (
                      <Badge className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0">Baru Dibayar</Badge>
                    )}
                    <Badge className={`${refundPending(p) ? 'bg-amber-100 text-amber-800 border-amber-300' : p.statusBayar === 'berhasil' && p.status === 'menunggu' ? 'bg-orange-100 text-orange-800 border-orange-300' : statusBayarColors[p.statusBayar]} text-[11px] px-2 py-0.5`}>
                      {refundPending(p) ? 'Refund Menunggu' : p.statusBayar === 'menunggu' ? 'Belum Bayar' : p.statusBayar === 'berhasil' && p.status === 'menunggu' ? 'Menunggu Konfirmasi' : p.statusBayar === 'berhasil' ? 'Lunas' : p.statusBayar === 'refund' ? 'Refund' : 'Dibatalkan'}
                    </Badge>
                  </div>
                </div>

                <div className="mx-4 border-t border-dashed border-border" />

                {/* Waktu & waiter */}
                <div className="flex items-center justify-between gap-2 px-4 py-1.5 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(p.waktu).toLocaleString("id-ID", { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
                  </span>
                  {p.waiterUsername && (
                    <span className="truncate">Waiter: {p.waiterUsername}</span>
                  )}
                </div>

                <div className="mx-4 border-t border-dashed border-border" />

                {/* Daftar item ala struk */}
                <div className="flex-1 px-4 py-2 font-mono text-[12px] leading-5 text-foreground/80">
                  {p.namaPelanggan && (
                    <p className="text-muted-foreground">
                      <span className="text-muted-foreground">a/n </span>
                      {p.namaPelanggan}
                    </p>
                  )}
                  {p.itemNames.map((nama, i) => (
                    <p key={i} className="flex gap-1.5">
                      <span className="text-muted-foreground">•</span>
                      <span className="truncate">{nama}</span>
                    </p>
                  ))}
                  {p.sisaItems > 0 && (
                    <p className="mt-1 text-muted-foreground">+{p.sisaItems} item lainnya</p>
                  )}
                </div>

                <div className="mx-4 border-t border-dashed border-border" />

                {/* Total */}
                <div className="flex items-center justify-between px-4 py-2">
                  <span className="text-xs text-muted-foreground">Total</span>
                  <span className="font-mono text-sm font-bold text-foreground">
                    Rp {Number(p.total).toLocaleString("id-ID")}
                  </span>
                </div>

                {/* Aksi */}
                <div className="flex flex-wrap gap-1.5 border-t border-dashed border-border bg-muted/50 px-3 py-2">
                  <Button variant="outline" size="sm" onClick={() => openDetailModal(p.id)} className="h-8 flex-1 text-xs">
                    <Eye className="w-3.5 h-3.5 mr-1" /> Detail
                  </Button>
                  {canRefund(p) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRefundTarget(p)}
                      className="h-8 flex-1 text-xs"
                    >
                      <Undo2 className="w-3.5 h-3.5 mr-1" /> Refund
                    </Button>
                  )}
                  {userRole === 'waiter' && p.statusBayar === 'berhasil' && (
                    <Button size="sm" onClick={() => openDetailModalForComplete(p.id)} className="h-8 flex-1 text-xs bg-chart-5 hover:bg-chart-5/80">
                      <CheckCircle className="w-3.5 h-3.5 mr-1" /> Tandai
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </StaggerGroup>
          <div className="flex items-center justify-center gap-4 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAktifPage(p => Math.max(1, p - 1))}
              disabled={aktifPage <= 1}
              className="h-9"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </Button>
            <span className="text-sm text-muted-foreground">
              {aktifPage} / {totalAktifPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAktifPage(p => Math.min(totalAktifPages, p + 1))}
              disabled={aktifPage >= totalAktifPages}
              className="h-9"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          </>
        )
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
              <div className="bg-card rounded-xl border p-3 sm:p-4 text-center">
                <p className="text-xs sm:text-sm text-muted-foreground">Total Riwayat</p>
                <p className="text-2xl sm:text-3xl font-bold text-foreground">{filteredRiwayat.length}</p>
              </div>
              <div className="bg-card rounded-xl border p-3 sm:p-4 text-center">
                <p className="text-xs sm:text-sm text-muted-foreground">Total Pendapatan</p>
                <p className="text-2xl sm:text-3xl font-bold text-green-700">
                  {totalPendapatan >= 1000
                    ? totalPendapatan >= 1000000
                      ? `${(totalPendapatan / 1000000).toFixed(1).replace(/\.0$/, "")} jt`
                      : `${(totalPendapatan / 1000).toFixed(1).replace(/\.0$/, "")} rb`
                    : String(totalPendapatan)}
                </p>
              </div>
              <div className="bg-card rounded-xl border p-3 sm:p-4 text-center">
                <p className="text-xs sm:text-sm text-muted-foreground">Selesai</p>
                <p className="text-2xl sm:text-3xl font-bold text-chart-5">{jumlahSelesai}</p>
              </div>
              <div className="bg-card rounded-xl border p-3 sm:p-4 text-center">
                <p className="text-xs sm:text-sm text-muted-foreground">Dibatalkan</p>
                <p className="text-2xl sm:text-3xl font-bold text-red-600">{jumlahDibatalkan}</p>
              </div>
              <div className="bg-card rounded-xl border p-3 sm:p-4 text-center col-span-2 md:col-span-1">
                <p className="text-xs sm:text-sm text-muted-foreground">Meja Terfavorit</p>
                <p className="text-xl sm:text-2xl font-bold text-purple-600 truncate">
                  {mejaFavorit ? `Meja ${mejaFavorit.meja}` : "-"}
                </p>
                {mejaFavorit && (
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1">{mejaFavorit.count} pesanan</p>
                )}
              </div>
            </div>

          {/* Table Riwayat */}
          <div>
          <div className="bg-card rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">#</TableHead>
                  <TableHead className="text-xs">Meja</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                  <TableHead className="text-xs hidden md:table-cell">Pelanggan</TableHead>
                  <TableHead className="text-xs">Total</TableHead>
                  <TableHead className="text-xs hidden sm:table-cell">Items</TableHead>
                  <TableHead className="text-xs hidden lg:table-cell">Waktu</TableHead>
                  <TableHead className="text-xs text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRiwayat.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Tidak ada riwayat pesanan
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRiwayat.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium text-xs">#{p.id}</TableCell>
                      <TableCell className="text-xs">{p.meja}</TableCell>
                      <TableCell>
                        <Badge className={`${refundPending(p) ? 'bg-amber-100 text-amber-800 border-amber-300' : statusColors[p.status]} text-xs`}>
                          {refundPending(p) ? 'Refund Menunggu' :
                           p.status === 'menunggu' ? 'Menunggu' : 
                           p.status === 'diproses' ? 'Diproses' :
                           p.status === 'selesai' ? 'Selesai' :
                           p.status === 'refund' ? 'Refund' : 'Dibatalkan'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm hidden md:table-cell">{p.namaPelanggan || '-'}</TableCell>
                      <TableCell className="text-xs">Rp {p.total.toLocaleString("id-ID")}</TableCell>
                      <TableCell className="text-xs hidden sm:table-cell">{p.items} item</TableCell>
                      <TableCell className="text-xs hidden lg:table-cell">
                        Dibuat {new Date(p.waktu).toLocaleString("id-ID", {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        <br />
                        Layani {new Date(p.updatedAt).toLocaleString("id-ID", {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center gap-1 justify-end">
                          {canRefund(p) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setRefundTarget(p)}
                              title="Ajukan refund ke owner"
                            >
                              <Undo2 className="w-3.5 h-3.5" />
                              <span className="hidden lg:inline">Refund</span>
                            </Button>
                          )}
                          {p.statusBayar === 'berhasil' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                const result = await getPesananById(p.id)
                                if (!('error' in result)) {
                                  const d = result as unknown as PesananDetail
                                  await muatDanCetakStruk({
                                    id: d.id,
                                    nomorMeja: d.nomor_meja,
                                    items: d.items.map(i => ({
                                      nama: i.nama_menu,
                                      jumlah: i.jumlah,
                                      harga: Number(i.harga_saat_pesan),
                                      catatan: i.catatan_item,
                                      cetakCopyMinuman: i.cetak_copy_minuman ?? false,
                                    })),
                                    totalHarga: Number(d.total_harga),
                                    subtotal: Number(d.total_harga) + Number(d.diskon_voucher ?? 0),
                                    diskon: Number(d.diskon_voucher ?? 0),
                                    adminFee: d.biaya_admin ? Number(d.biaya_admin) : undefined,
                                    ppn: d.ppn ? Number(d.ppn) : undefined,
                                    metodePembayaran: d.metode_pembayaran,
                                    jumlahBayar: d.jumlah_bayar ? Number(d.jumlah_bayar) : undefined,
                                    kembalian: Number(d.kembalian),
                                    createdAt: d.created_at,
                                    kasirUsername: d.kasir_username,
                                    namaPelanggan: d.nama_pelanggan,
                                  })
                                }
                              }}
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => router.push("/dashboard/pesanan/" + p.id)}>
                            <Eye className="w-4 h-4" />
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

        {/* Detail Modal - View Only */}
        <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
          <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[85vh] overflow-hidden grid-rows-[auto_1fr_auto]">
            <DialogHeader>
              <DialogTitle>Detail Pesanan #{selectedPesanan?.id}</DialogTitle>
            </DialogHeader>
               {detailLoading ? (
                <div className="py-8 space-y-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                </div>
              ) : selectedPesanan ? (
               <div className="flex flex-col min-h-0 overflow-hidden">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <div>
                      <span className="text-muted-foreground">Meja:</span>
                      <p className="font-medium">{selectedPesanan.nomor_meja}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Pelanggan:</span>
                      <p className="font-medium">{selectedPesanan.nama_pelanggan || '-'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Tipe:</span>
                      <p className="font-medium">{selectedPesanan.tipe_meja || "-"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Status:</span>
                       <Badge className={`${statusColors[selectedPesanan.status_pesanan]} text-xs px-2 py-0.5`}>
                         {selectedPesanan.status_pesanan === 'menunggu' ? 'Menunggu' : 
                          selectedPesanan.status_pesanan === 'diproses' ? 'Diproses' :
                          selectedPesanan.status_pesanan === 'selesai' ? 'Selesai' : 'Dibatalkan'}
                       </Badge>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Status Bayar:</span>
                      <Badge className={`${selectedPesanan.status_pembayaran === 'berhasil' && selectedPesanan.status_pesanan === 'menunggu' ? 'bg-orange-100 text-orange-800 border-orange-300' : statusBayarColors[selectedPesanan.status_pembayaran]} text-xs px-2 py-0.5`}>
                        {selectedPesanan.status_pembayaran === 'menunggu' ? 'Menunggu' : 
                         selectedPesanan.status_pembayaran === 'berhasil' && selectedPesanan.status_pesanan === 'menunggu' ? 'Menunggu Konfirmasi' :
                         selectedPesanan.status_pembayaran === 'berhasil' ? 'Berhasil' : 'Dibatalkan'}
                      </Badge>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Waiter:</span>
                      <p className="font-medium">{selectedPesanan.waiter_username || '-'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Kasir:</span>
                      <p className="font-medium">{selectedPesanan.kasir_username || '-'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Pesanan Dibuat:</span>
                      <p className="font-medium">
                        {new Date(selectedPesanan.created_at).toLocaleString("id-ID")}
                      </p>
                    </div>
                    {activeTab === "riwayat" && (
                      <div>
                        <span className="text-muted-foreground">Terakhir Dilayani:</span>
                        <p className="font-medium">
                          {new Date(selectedPesanan.updated_at).toLocaleString("id-ID")}
                        </p>
                      </div>
                    )}
                  </div>

                  {selectedPesanan.catatan && (
                    <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                      {selectedPesanan.catatan}
                    </div>
                  )}
                  
                  <h4 className="font-medium text-xs mb-1.5 mt-3">Item Pesanan</h4>
                  <div className="overflow-y-auto min-h-0" style={{ maxHeight: 150 }}>
                    <div className="border rounded-lg divide-y">
                      {selectedPesanan.items.map((item) => {
                        const { varian, catatan } = pisahCatatanItem(item.catatan_item)
                        return (
                        <div key={item.id} className="p-2 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-medium">{item.nama_menu}</p>
                            <p className="text-muted-foreground">
                              {item.jumlah}x Rp {Number(item.harga_saat_pesan).toLocaleString("id-ID")}
                            </p>
                            {(varian || catatan) && (
                              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                {varian && (
                                  <VarianBadge varian={varian} />
                                )}
                                {catatan && (
                                  <p className="text-amber-600">Catatan: {catatan}</p>
                                )}
                              </div>
                            )}
                          </div>
                          <p className="font-medium">
                            Rp {(item.jumlah * Number(item.harga_saat_pesan)).toLocaleString("id-ID")}
                          </p>
                        </div>
                        )
                      })}
                    </div>
                  </div>

                  <h4 className="font-medium text-xs mb-1.5 mt-3">Rincian Harga</h4>
                  <div className="text-xs space-y-0.5 border rounded-lg p-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>Rp {Number(selectedPesanan.total_harga).toLocaleString("id-ID")}</span>
                    </div>
                    {(Number(selectedPesanan.dp_nominal) || 0) > 0 && (
                      <div className="flex justify-between text-primary">
                        <span>DP Reservasi (Lunas)</span>
                        <span>- Rp {Number(selectedPesanan.dp_nominal).toLocaleString("id-ID")}</span>
                      </div>
                    )}
                    {(Number(selectedPesanan.biaya_admin) || 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Biaya Admin</span>
                        <span>Rp {Number(selectedPesanan.biaya_admin).toLocaleString("id-ID")}</span>
                      </div>
                    )}
                    {(Number(selectedPesanan.ppn) || 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">PPN</span>
                        <span>Rp {Number(selectedPesanan.ppn).toLocaleString("id-ID")}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-semibold border-t pt-1">
                      <span>{(Number(selectedPesanan.dp_nominal) || 0) > 0 ? "Sisa Tagihan Pelunasan" : "Total"}</span>
                      <span className={(Number(selectedPesanan.dp_nominal) || 0) > 0 ? "text-primary font-bold" : ""}>
                        Rp {(Math.max(0, Number(selectedPesanan.total_harga) - (Number(selectedPesanan.dp_nominal) || 0)) + (Number(selectedPesanan.biaya_admin) || 0) + (Number(selectedPesanan.ppn) || 0)).toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
               </div>
             ) : null}
             <DialogFooter className="gap-2">
              {selectedPesanan && selectedPesanan.status_pembayaran === 'berhasil' && activeTab === "riwayat" && (
                <Button variant="outline" size="lg" onClick={() => void muatDanCetakStruk({
                  id: selectedPesanan.id,
                  nomorMeja: selectedPesanan.nomor_meja,
                  items: selectedPesanan.items.map(i => ({
                    nama: i.nama_menu,
                    jumlah: i.jumlah,
                    harga: Number(i.harga_saat_pesan),
                    catatan: i.catatan_item,
                    cetakCopyMinuman: i.cetak_copy_minuman ?? false,
                  })),
                  totalHarga: Number(selectedPesanan.total_harga),
                  dpNominal: Number(selectedPesanan.dp_nominal || 0),
                  subtotal: Number(selectedPesanan.total_harga) + Number(selectedPesanan.diskon_voucher ?? 0),
                  diskon: Number(selectedPesanan.diskon_voucher ?? 0),
                  adminFee: selectedPesanan.biaya_admin ? Number(selectedPesanan.biaya_admin) : undefined,
                  ppn: selectedPesanan.ppn ? Number(selectedPesanan.ppn) : undefined,
                  metodePembayaran: selectedPesanan.metode_pembayaran,
                  jumlahBayar: selectedPesanan.jumlah_bayar ? Number(selectedPesanan.jumlah_bayar) : undefined,
                  kembalian: selectedPesanan.kembalian ? Number(selectedPesanan.kembalian) : undefined,
                  createdAt: selectedPesanan.created_at,
                  waiterUsername: selectedPesanan.waiter_username,
                  kasirUsername: selectedPesanan.kasir_username,
                  namaPelanggan: selectedPesanan.nama_pelanggan,
                })}>
                  <Printer className="w-4 h-4 mr-1" />
                  Cetak Struk
                </Button>
              )}
              <Button variant="outline" onClick={() => setShowDetailModal(false)}>
                Tutup
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Complete Modal - With Checkboxes */}
        <Dialog open={showCompleteModal} onOpenChange={setShowCompleteModal}>
          <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[85vh] overflow-hidden grid-rows-[auto_1fr_auto]">
            <DialogHeader>
              <DialogTitle>Tandai Item - Pesanan #{selectedPesananForComplete?.id}</DialogTitle>
            </DialogHeader>
              {detailLoadingComplete ? (
               <div className="py-8 space-y-3">
                 <Skeleton className="h-4 w-24" />
                 <Skeleton className="h-4 w-40" />
                 <Skeleton className="h-20 w-full rounded-xl" />
                 <Skeleton className="h-20 w-full rounded-xl" />
               </div>
             ) : selectedPesananForComplete ? (
              <div className="flex flex-col min-h-0 overflow-hidden">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Meja:</span>
                    <p className="font-medium">{selectedPesananForComplete.nomor_meja}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Pelanggan:</span>
                    <p className="font-medium">{selectedPesananForComplete.nama_pelanggan || '-'}</p>
                  </div>
                </div>
                
                <div className="mb-3 mt-4">
                  <h4 className="font-medium">Centang Item yang Sudah Diantar</h4>
                </div>
                <div className="overflow-y-auto min-h-0" style={{ maxHeight: 210 }}>
                  <div className="border rounded-lg divide-y">
                    {selectedPesananForComplete.items.map((item) => {
                      const isChecked = checkedMap[`${selectedPesananForComplete.id}-${item.id}`] || false
                      const { varian, catatan } = pisahCatatanItem(item.catatan_item)
                      return (
                        <div 
                          key={item.id} 
                          className={`p-3 flex items-center justify-between cursor-pointer transition-colors rounded-lg ${
                            isChecked ? 'bg-chart-5/10' : 'hover:bg-muted'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={() => toggleItemCheck(selectedPesananForComplete.id, item.id)}
                              className="h-5 w-5 data-[state=checked]:bg-chart-5 data-[state=checked]:border-chart-5"
                            />
                            <div>
                              <p className={`font-medium ${isChecked ? 'line-through text-muted-foreground' : ''}`}>
                                {item.jumlah}x {item.nama_menu}
                              </p>
                              {(varian || catatan) && (
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  {varian && (
                                    <VarianBadge varian={varian} />
                                  )}
                                  {catatan && (
                                    <p className="text-sm text-amber-600">Catatan: {catatan}</p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-3 text-sm text-muted-foreground">
                    {selectedPesananForComplete.items.filter(i => checkedMap[`${selectedPesananForComplete.id}-${i.id}`]).length} / {selectedPesananForComplete.items.length} item dicek
                  </div>
                </div>
              </div>
            ) : null}
           <DialogFooter>
              <Button variant="outline" onClick={() => setShowCompleteModal(false)}>
                Tutup
              </Button>
              {selectedPesananForComplete && selectedPesananForComplete.status_pembayaran === 'berhasil' && (
                <Button 
                  onClick={() => {
                    const allChecked = selectedPesananForComplete.items.every(i => checkedMap[`${selectedPesananForComplete.id}-${i.id}`])
                    if (!allChecked) {
                      alert('Tandai semua item sudah diterima terlebih dahulu!')
                      return
                    }
                    handleMarkArrived(selectedPesananForComplete.id)
                    setShowCompleteModal(false)
                  }}
                   className="bg-chart-5 hover:bg-chart-5/80"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Selesai ({selectedPesananForComplete.items.filter(i => checkedMap[`${selectedPesananForComplete.id}-${i.id}`]).length}/{selectedPesananForComplete.items.length})
                </Button>
              )}
            </DialogFooter>
         </DialogContent>
        </Dialog>

        <RefundDialog
          open={refundTarget !== null}
          onOpenChange={(open) => {
            if (!open) setRefundTarget(null)
          }}
          pesanan={
            refundTarget
              ? {
                  id: refundTarget.id,
                  nomorMeja: refundTarget.meja,
                  totalHarga: Number(refundTarget.total),
                  namaPelanggan: refundTarget.namaPelanggan || null,
                }
              : null
          }
          onSuccess={() => {
            setRefundTarget(null)
            fetchData()
          }}
        />
    </DashboardPage>
  )
}

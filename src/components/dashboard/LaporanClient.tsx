"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { RotateCcw, FileText, FileSpreadsheet, Loader2, Wallet, ClipboardList, Banknote, CreditCard, Calendar, TrendingUp, BarChart3, GitCompareArrows, ShoppingCart, XCircle } from "lucide-react"
import { getLaporanAll, getLaporanBanding } from "@/app/actions/laporan"
import { exportLaporanPDF, exportLaporanExcel } from "@/lib/export-laporan"
import type { ItemLaporanPesanan, MenuTerlaris, GrafikPoint, PerbandinganData, KategoriAnalisis, AnalisisTambahan, BandingData } from "@/types"
import { GrafikPendapatan } from "@/components/laporan/GrafikPendapatan"
import { GrafikMenu } from "@/components/laporan/GrafikMenu"
import { PieMetode } from "@/components/laporan/PieMetode"
import { GrafikPeakHours } from "@/components/laporan/GrafikPeakHours"
import { PieKategori } from "@/components/laporan/PieKategori"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { useOrdersRealtime } from "@/hooks/use-orders-realtime"
import { NavigasiHalaman } from "@/components/ui/navigasi-halaman"
import { UKURAN_HALAMAN } from "@/lib/paginasi"

interface LaporanKasirItem {
  username: string
  totalTransaksi: number
  totalPendapatan: number
  tunai: number
  qris: number
  transfer: number
  rataRata: number
}

const today = () => new Date().toISOString().split("T")[0]
const thisMonth = () => new Date().toISOString().slice(0, 7)
const currentYear = new Date().getFullYear()

function getWeekRange(dateStr: string) {
  const d = new Date(dateStr)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(d.setDate(diff))
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return {
    start: monday.toISOString().split("T")[0],
    end: sunday.toISOString().split("T")[0],
    label: `${monday.toLocaleDateString("id-ID")} - ${sunday.toLocaleDateString("id-ID")}`,
  }
}

function dateToWeekStr(dateStr: string) {
  const d = new Date(dateStr + "T12:00:00")
  const year = d.getFullYear()
  const jan1 = new Date(year, 0, 1)
  const days = Math.floor((d.getTime() - jan1.getTime()) / 86400000)
  const weekNum = Math.ceil((days + jan1.getDay() + 1) / 7)
  return `${year}-W${String(Math.min(weekNum, 53)).padStart(2, "0")}`
}

function weekStrToDate(weekStr: string) {
  const [year, weekNum] = weekStr.split("-W")
  const y = parseInt(year)
  const w = parseInt(weekNum)
  const d = new Date(y, 0, 1 + (w - 1) * 7)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return d.toISOString().split("T")[0]
}

function isCurrentWeek(dateStr: string) {
  const now = new Date()
  const d = new Date(dateStr)
  const diff = Math.abs(now.getTime() - d.getTime())
  return diff < 7 * 24 * 60 * 60 * 1000
}

const loadingState = {
  pendapatan: {
    totalPendapatan: 0,
    totalPesanan: 0,
    totalItemTerjual: 0,
    tunai: 0,
    qris: 0,
    transfer: 0,
    rataRataPesanan: 0,
    detailPesanan: [] as ItemLaporanPesanan[],
    label: "",
  },
  menuTerlaris: [] as MenuTerlaris[],
  laporanKasir: { periode: "", label: "", daftarKasir: [] as LaporanKasirItem[] },
  grafik: [] as GrafikPoint[],
  perbandingan: null as PerbandinganData | null,
  kategori: [] as KategoriAnalisis[],
  analisis: {
    totalPesanan: 0,
    totalBatal: 0,
    cancelRate: 0,
    rataItemPerPesanan: 0,
  },
}

export function LaporanClient() {
  const [activeTab, setActiveTab] = useState("harian")
  const [selectedDate, setSelectedDate] = useState(today())
  const [selectedMonth, setSelectedMonth] = useState(thisMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())

  const [data, setData] = useState(loadingState)
  const [loading, setLoading] = useState(true)

  const prevMonth = () => {
    const d = new Date()
    d.setMonth(d.getMonth() - 1)
    return d.toISOString().slice(0, 7)
  }

  const [banding1, setBanding1] = useState(prevMonth())
  const [banding2, setBanding2] = useState(thisMonth())
  const [dataBanding, setDataBanding] = useState<{ periode1: BandingData; periode2: BandingData } | null>(null)
  const [loadingBanding, setLoadingBanding] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [halKasir, setHalKasir] = useState(1)
  const [halMenu, setHalMenu] = useState(1)

  const fetchData = useCallback(async (autoPoll?: boolean) => {
    if (activeTab === "bandingkan") {
      setLoadingBanding(true)
      setErrorMsg(null)
      try {
        const result = await getLaporanBanding("bulanan", banding1 + "-01", banding2 + "-01")
        setDataBanding(result)
      } catch (err) {
        console.error("Error fetching banding:", err)
        setErrorMsg("Gagal memuat perbandingan laporan.")
      } finally {
        setLoadingBanding(false)
      }
      return
    }

    if (!autoPoll) setLoading(true)
    setErrorMsg(null)
    try {
      let periode = activeTab
      let dateStr = selectedDate

      if (activeTab === "bulanan" || activeTab === "menu" || activeTab === "kasir") {
        periode = "bulanan"
        dateStr = selectedMonth + "-01"
      } else if (activeTab === "tahunan") {
        dateStr = selectedYear + "-01-01"
      }

      const result = await getLaporanAll(periode, dateStr)
      setData(result)
    } catch (err) {
      console.error("Error fetching laporan:", err)
      setErrorMsg("Gagal memuat laporan. Coba muat ulang.")
    } finally {
      setLoading(false)
    }
  }, [activeTab, selectedDate, selectedMonth, selectedYear, banding1, banding2])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (activeTab === "bandingkan") return
    const id = setInterval(() => fetchData(true), 60000)
    return () => clearInterval(id)
  }, [fetchData, activeTab])

  useOrdersRealtime(() => {
    if (activeTab !== "bandingkan") fetchData(true)
  })

  useEffect(() => {
    setHalKasir(1)
    setHalMenu(1)
  }, [activeTab, selectedDate, selectedMonth, selectedYear])

  const { pendapatan, menuTerlaris, laporanKasir, grafik, perbandingan, kategori, analisis } = data

  const puncakGrafik = grafik.length
    ? grafik.reduce((a, b) => (a.pesanan > b.pesanan ? a : b))
    : null

  const handleDownloadPDF = async () => {
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = (i + 1).toString().padStart(2, "0")
      return { month: m, dateStr: `${selectedYear}-${m}-01` }
    })
    const results = await Promise.all(
      months.map(m => getLaporanAll("bulanan", m.dateStr).catch(() => null))
    )
    const perMonth = months.map((m, i) => {
      const r = results[i]
      return {
        label: new Date(`${selectedYear}-${m.month}-01`).toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
        pendapatan: r?.pendapatan ?? null,
        menuTerlaris: r?.menuTerlaris ?? [],
        peakLabel: r?.grafik?.length
          ? r.grafik.reduce((a, b) => a.pesanan > b.pesanan ? a : b).label
          : undefined,
        peakPesanan: r?.grafik?.length
          ? r.grafik.reduce((a, b) => a.pesanan > b.pesanan ? a : b).pesanan
          : undefined,
      }
    })
    exportLaporanPDF(`Laporan_Tahunan_${selectedYear}`, selectedYear, perMonth)
  }

  const handleDownloadExcel = async () => {
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = (i + 1).toString().padStart(2, "0")
      return { month: m, dateStr: `${selectedYear}-${m}-01` }
    })
    const results = await Promise.all(
      months.map(m => getLaporanAll("bulanan", m.dateStr).catch(() => null))
    )
    const perMonth = months.map((m, i) => ({
      label: `${m.month} ${selectedYear}`,
      detailPesanan: results[i]?.pendapatan.detailPesanan ?? [],
    }))
    await exportLaporanExcel(`Laporan_Tahunan_${selectedYear}`, [], perMonth)
  }

  const tabs = ["harian", "mingguan", "bulanan", "tahunan", "menu", "kasir", "bandingkan"] as const

  const handleTabChange = (tab: string) => {
    setActiveTab(tab)
    if (tab === "mingguan") {
      setSelectedDate(today())
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-muted p-1 rounded-lg w-fit">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors " +
                (activeTab === tab
                  ? "bg-card shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground")
              }
            >
              {tab === "bandingkan" ? (
                <span className="flex items-center gap-1">
                  <GitCompareArrows className="w-3 h-3" />
                  <span>Bandingkan</span>
                </span>
              ) : (
                <span>{tab.charAt(0).toUpperCase() + tab.slice(1)}</span>
              )}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {activeTab !== "bandingkan" && (
            <>
              <Button variant="outline" size="sm" onClick={handleDownloadExcel} disabled={loading}>
                <FileSpreadsheet className="w-3 h-3 mr-1" />
                <span>Excel</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadPDF} disabled={loading}>
                <FileText className="w-3 h-3 mr-1" />
                <span>PDF</span>
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={() => fetchData()} disabled={loading || loadingBanding}>
            {loading || loadingBanding ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <RotateCcw className="w-3 h-3 mr-1" />}
            Refresh
          </Button>
        </div>
      </div>
      {errorMsg && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {errorMsg}
        </div>
      )}

      {activeTab === "harian" && (
        <TabHarian
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          pendapatan={pendapatan}
          grafik={grafik}
          menuTerlaris={menuTerlaris}
          perbandingan={perbandingan}
          analisis={analisis}
          loading={loading}
        />
      )}
      {activeTab === "mingguan" && (
        <TabMingguan
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          pendapatan={pendapatan}
          grafik={grafik}
          menuTerlaris={menuTerlaris}
          perbandingan={perbandingan}
          analisis={analisis}
          loading={loading}
        />
      )}
      {activeTab === "bulanan" && (
        <TabBulanan
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          pendapatan={pendapatan}
          grafik={grafik}
          menuTerlaris={menuTerlaris}
          perbandingan={perbandingan}
          analisis={analisis}
          loading={loading}
        />
      )}
      {activeTab === "tahunan" && (
        <TabTahunan
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          pendapatan={pendapatan}
          grafik={grafik}
          menuTerlaris={menuTerlaris}
          perbandingan={perbandingan}
          analisis={analisis}
          loading={loading}
        />
      )}
      {activeTab === "menu" && (
        <TabMenu
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          menuTerlaris={menuTerlaris}
          kategori={kategori}
          pendapatan={pendapatan}
          loading={loading}
          halaman={halMenu}
          onPindahHalaman={setHalMenu}
        />
      )}
      {activeTab === "kasir" && (
        <TabKasir
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          laporanKasir={laporanKasir}
          loading={loading}
          halaman={halKasir}
          onPindahHalaman={setHalKasir}
        />
      )}
      {activeTab === "bandingkan" && (
        <TabBanding
          banding1={banding1}
          setBanding1={setBanding1}
          banding2={banding2}
          setBanding2={setBanding2}
          data={dataBanding}
          loading={loadingBanding}
        />
      )}
    </div>
  )
}

function TabSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="flex items-center gap-4 bg-card rounded-xl px-4 py-3 border shadow-sm">
        <div className="w-4 h-5 bg-muted-foreground/20 rounded shrink-0" />
        <div className="grid gap-2 flex-1">
          <div className="h-3 w-20 bg-muted-foreground/20 rounded" />
          <div className="h-8 w-44 bg-muted-foreground/20 rounded" />
        </div>
        <div className="h-10 w-px bg-muted-foreground/20 shrink-0 hidden sm:block" />
        <div className="grid gap-1 shrink-0 hidden sm:block">
          <div className="h-3 w-24 bg-muted-foreground/20 rounded" />
          <div className="h-4 w-32 bg-muted-foreground/20 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-muted rounded-xl p-4">
            <div className="h-3 w-16 bg-muted-foreground/20 rounded mb-2" />
            <div className="h-6 w-24 bg-muted-foreground/20 rounded" />
          </div>
        ))}
      </div>
      <div className="bg-muted rounded-xl p-4">
        <div className="h-4 w-32 bg-muted-foreground/20 rounded mb-4" />
        <div className="h-48 bg-muted-foreground/20 rounded" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-muted rounded-xl p-3">
            <div className="h-3 w-20 bg-muted-foreground/20 rounded mb-1" />
            <div className="h-4 w-24 bg-muted-foreground/20 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}

function TabHarian({
  selectedDate,
  setSelectedDate,
  pendapatan,
  grafik,
  menuTerlaris,
  perbandingan,
  analisis,
  loading,
}: {
  selectedDate: string
  setSelectedDate: (v: string) => void
  pendapatan: typeof loadingState.pendapatan
  grafik: GrafikPoint[]
  menuTerlaris: MenuTerlaris[]
  perbandingan: PerbandinganData | null
  analisis: AnalisisTambahan
  loading: boolean
}) {
  if (loading) return <TabSkeleton />
  return (
    <div className="space-y-4">
      <FilterPeriode
        icon={Calendar}
        label="Pilih Tanggal"
        periodeLabel="Tanggal Laporan"
        periodeValue={pendapatan.label || new Date(selectedDate).toLocaleDateString("id-ID", {
          weekday: "long", year: "numeric", month: "long", day: "numeric",
        })}
        filter={
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value)
            }}
            max={today()}
            className="text-sm w-auto h-8"
          />
        }
      />
      <RingkasanCard pendapatan={pendapatan} perbandingan={perbandingan} loading={loading} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GrafikPendapatan data={grafik} loading={loading} />
        <GrafikPeakHours data={grafik} loading={loading} />
      </div>
      <AnalisisCard pendapatan={pendapatan} grafik={grafik} analisis={analisis} periodeType="harian" loading={loading} />
    </div>
  )
}

function TabMingguan({
  selectedDate,
  setSelectedDate,
  pendapatan,
  grafik,
  menuTerlaris,
  perbandingan,
  analisis,
  loading,
}: {
  selectedDate: string
  setSelectedDate: (v: string) => void
  pendapatan: typeof loadingState.pendapatan
  grafik: GrafikPoint[]
  menuTerlaris: MenuTerlaris[]
  perbandingan: PerbandinganData | null
  analisis: AnalisisTambahan
  loading: boolean
}) {
  if (loading) return <TabSkeleton />
  const week = getWeekRange(selectedDate)
  const weekValue = dateToWeekStr(selectedDate)

  const handleWeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const date = weekStrToDate(e.target.value)
    setSelectedDate(date)
  }

  return (
    <div className="space-y-4">
      <FilterPeriode
        icon={Calendar}
        label="Pilih Minggu"
        periodeLabel="Periode Mingguan"
        periodeValue={pendapatan.label || week.label}
        filter={
          <Input
            type="week"
            value={weekValue}
            onChange={handleWeekChange}
            max={dateToWeekStr(today())}
            className="text-sm w-auto h-8"
          />
        }
      />
      <RingkasanCard pendapatan={pendapatan} perbandingan={perbandingan} loading={loading} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GrafikPendapatan data={grafik} loading={loading} />
        <GrafikPeakHours data={grafik} loading={loading} />
      </div>
      <AnalisisCard pendapatan={pendapatan} grafik={grafik} analisis={analisis} periodeType="mingguan" loading={loading} />
    </div>
  )
}

function TabBulanan({
  selectedMonth,
  setSelectedMonth,
  pendapatan,
  grafik,
  menuTerlaris,
  perbandingan,
  analisis,
  loading,
}: {
  selectedMonth: string
  setSelectedMonth: (v: string) => void
  pendapatan: typeof loadingState.pendapatan
  grafik: GrafikPoint[]
  menuTerlaris: MenuTerlaris[]
  perbandingan: PerbandinganData | null
  analisis: AnalisisTambahan
  loading: boolean
}) {
  if (loading) return <TabSkeleton />
  return (
    <div className="space-y-4">
      <FilterPeriode
        icon={Calendar}
        label="Pilih Bulan"
        periodeLabel="Periode Bulanan"
        periodeValue={pendapatan.label || new Date(selectedMonth + "-01").toLocaleDateString("id-ID", {
          month: "long", year: "numeric",
        })}
        filter={
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            max={thisMonth()}
            className="text-sm w-auto h-8"
          />
        }
      />
      <RingkasanCard pendapatan={pendapatan} perbandingan={perbandingan} loading={loading} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GrafikPendapatan data={grafik} loading={loading} />
        <GrafikPeakHours data={grafik} loading={loading} />
      </div>
      <AnalisisCard pendapatan={pendapatan} grafik={grafik} analisis={analisis} periodeType="bulanan" loading={loading} />
    </div>
  )
}

function TabTahunan({
  selectedYear,
  setSelectedYear,
  pendapatan,
  grafik,
  menuTerlaris,
  perbandingan,
  analisis,
  loading,
}: {
  selectedYear: string
  setSelectedYear: (v: string) => void
  pendapatan: typeof loadingState.pendapatan
  grafik: GrafikPoint[]
  menuTerlaris: MenuTerlaris[]
  perbandingan: PerbandinganData | null
  analisis: AnalisisTambahan
  loading: boolean
}) {
  if (loading) return <TabSkeleton />
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i)

  return (
    <div className="space-y-4">
      <FilterPeriode
        icon={Calendar}
        label="Pilih Tahun"
        periodeLabel="Periode Tahunan"
        periodeValue={pendapatan.label || selectedYear}
        filter={
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="text-sm border rounded-md px-2 py-1 h-8"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        }
      />
      <RingkasanCard pendapatan={pendapatan} perbandingan={perbandingan} loading={loading} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GrafikPendapatan data={grafik} loading={loading} />
        <GrafikPeakHours data={grafik} loading={loading} />
      </div>
      <AnalisisCard pendapatan={pendapatan} grafik={grafik} analisis={analisis} periodeType="tahunan" loading={loading} />
    </div>
  )
}

function TabMenu({
  selectedMonth,
  setSelectedMonth,
  menuTerlaris,
  kategori,
  pendapatan,
  loading,
  halaman,
  onPindahHalaman,
}: {
  selectedMonth: string
  setSelectedMonth: (v: string) => void
  menuTerlaris: MenuTerlaris[]
  kategori: KategoriAnalisis[]
  pendapatan: typeof loadingState.pendapatan
  loading: boolean
  halaman: number
  onPindahHalaman: (h: number) => void
}) {
  if (loading) return <TabSkeleton />
  const totalHalaman = Math.max(1, Math.ceil(menuTerlaris.length / UKURAN_HALAMAN))
  const halamanAman = Math.min(halaman, totalHalaman)
  const mulai = (halamanAman - 1) * UKURAN_HALAMAN
  const menuSepi = [...menuTerlaris].reverse().slice(mulai, mulai + UKURAN_HALAMAN)
  return (
    <div className="space-y-4">
      <FilterPeriode
        icon={Calendar}
        label="Pilih Bulan"
        periodeLabel="Periode"
        periodeValue={pendapatan.label || new Date(selectedMonth + "-01").toLocaleDateString("id-ID", {
          month: "long", year: "numeric",
        })}
        filter={
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            max={thisMonth()}
            className="text-sm w-auto h-8"
          />
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <GrafikMenu data={menuTerlaris} loading={loading} />
        </div>
        <div className="lg:col-span-1">
          <Card className="h-full">
            <CardContent className="pt-4">
              {menuTerlaris.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Belum ada data.</p>
              ) : (
                <>
                  <h3 className="text-sm font-semibold mb-3">Menu Paling Sepi</h3>
                  <div className="space-y-1">
                  {menuSepi.map((menu, i) => {
                    const rank = menuTerlaris.length - (mulai + i)
                    return (
                      <div key={menu.namaMenu} className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-muted transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-5 shrink-0 text-[11px] tabular-nums text-muted-foreground/60">#{rank}</span>
                          <span className="truncate text-xs text-foreground">{menu.namaMenu}</span>
                        </div>
                        <span className="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">{menu.totalTerjual} terjual</span>
                      </div>
                    )
                  })}
                  <div className="mt-3 pt-2 border-t border-border text-center">
                    <p className="text-[10px] text-muted-foreground">
                      Dari {menuTerlaris.length} menu yang terjual
                    </p>
                  </div>
                  <NavigasiHalaman halaman={halamanAman} totalHalaman={totalHalaman} loading={false} onPindah={onPindahHalaman} />
                </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-1">
          <PieKategori data={kategori} loading={loading} />
        </div>
      </div>
    </div>
  )
}

function TabKasir({
  selectedMonth,
  setSelectedMonth,
  laporanKasir,
  loading,
  halaman,
  onPindahHalaman,
}: {
  selectedMonth: string
  setSelectedMonth: (v: string) => void
  laporanKasir: { periode: string; label: string; daftarKasir: LaporanKasirItem[] }
  loading: boolean
  halaman: number
  onPindahHalaman: (h: number) => void
}) {
  if (loading) return <TabSkeleton />
  const daftarKasir = laporanKasir.daftarKasir
  const totalTransaksi = daftarKasir.reduce((s, k) => s + k.totalTransaksi, 0)
  const totalPendapatan = daftarKasir.reduce((s, k) => s + k.totalPendapatan, 0)
  const rataRata = daftarKasir.length > 0 ? Math.round(totalPendapatan / daftarKasir.length) : 0
  const totalHalaman = Math.max(1, Math.ceil(daftarKasir.length / UKURAN_HALAMAN))
  const halamanAman = Math.min(halaman, totalHalaman)
  const mulai = (halamanAman - 1) * UKURAN_HALAMAN
  const daftarTampil = daftarKasir.slice(mulai, mulai + UKURAN_HALAMAN)

  return (
    <div className="space-y-4">
      <FilterPeriode
        icon={Calendar}
        label="Pilih Bulan"
        periodeLabel="Periode"
        periodeValue={laporanKasir.label || new Date(selectedMonth + "-01").toLocaleDateString("id-ID", {
          month: "long", year: "numeric",
        })}
        filter={
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            max={thisMonth()}
            className="text-sm w-auto h-8"
          />
        }
      />
      {daftarKasir.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Belum ada data kasir.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Total kasir", value: `${daftarKasir.length}` },
              { label: "Total transaksi", value: `${totalTransaksi}` },
              { label: "Total pendapatan", value: `Rp ${totalPendapatan.toLocaleString("id-ID")}` },
              { label: "Rata-rata", value: `Rp ${rataRata.toLocaleString("id-ID")}` },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border bg-card p-4">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-2 text-xl font-semibold tabular-nums text-foreground">{item.value}</p>
              </div>
            ))}
          </div>
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">#</TableHead>
                    <TableHead className="text-xs">Kasir</TableHead>
                    <TableHead className="text-xs">Transaksi</TableHead>
                    <TableHead className="text-xs">Pendapatan</TableHead>
                    <TableHead className="text-xs">Tunai</TableHead>
                    <TableHead className="text-xs">QRIS</TableHead>
                    <TableHead className="text-xs">Transfer</TableHead>
                    <TableHead className="text-xs">Rata-rata</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {daftarTampil.map((k, i) => {
                    const rank = mulai + i
                    return (
                      <TableRow key={k.username}>
                        <TableCell className="text-xs tabular-nums text-muted-foreground">#{rank + 1}</TableCell>
                        <TableCell className="text-sm font-medium text-foreground">{k.username}</TableCell>
                        <TableCell className="text-xs tabular-nums text-foreground">{k.totalTransaksi}</TableCell>
                        <TableCell className="text-xs">Rp {k.totalPendapatan.toLocaleString("id-ID")}</TableCell>
                        <TableCell className="text-xs">Rp {k.tunai.toLocaleString("id-ID")}</TableCell>
                        <TableCell className="text-xs">Rp {k.qris.toLocaleString("id-ID")}</TableCell>
                        <TableCell className="text-xs">Rp {k.transfer.toLocaleString("id-ID")}</TableCell>
                        <TableCell className="text-xs">Rp {k.rataRata.toLocaleString("id-ID")}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              <NavigasiHalaman halaman={halamanAman} totalHalaman={totalHalaman} loading={false} onPindah={onPindahHalaman} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function TabBanding({
  banding1,
  setBanding1,
  banding2,
  setBanding2,
  data,
  loading,
}: {
  banding1: string
  setBanding1: (v: string) => void
  banding2: string
  setBanding2: (v: string) => void
  data: { periode1: BandingData; periode2: BandingData } | null
  loading: boolean
}) {
  if (loading) return <TabSkeleton />

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card px-4 py-3 sm:flex-row sm:items-center">
        <GitCompareArrows className="h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="grid flex-1 gap-1">
          <span className="text-xs text-muted-foreground">Periode 1</span>
          <Input
            type="month"
            value={banding1}
            onChange={(e) => setBanding1(e.target.value)}
            max={thisMonth()}
            className="h-8 w-auto text-sm"
          />
        </div>
        <span className="text-xs text-muted-foreground">vs</span>
        <div className="grid flex-1 gap-1">
          <span className="text-xs text-muted-foreground">Periode 2</span>
          <Input
            type="month"
            value={banding2}
            onChange={(e) => setBanding2(e.target.value)}
            max={thisMonth()}
            className="h-8 w-auto text-sm"
          />
        </div>
      </div>

      {!data ? (
        <p className="text-center text-muted-foreground py-8">Pilih dua bulan untuk membandingkan.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[data.periode1, data.periode2].map((p, idx) => (
              <Card key={idx} className="overflow-hidden">
                <div className="border-b bg-muted/30 px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{p.label}</p>
                </div>
                <CardContent className="space-y-2 pt-4">
                  {[
                    { label: "Pendapatan", value: `Rp ${p.pendapatan.toLocaleString("id-ID")}` },
                    { label: "Pesanan", value: `${p.pesanan}` },
                    { label: "Item terjual", value: `${p.itemTerjual}` },
                    { label: "Rata-rata per pesanan", value: `Rp ${p.rataRata.toLocaleString("id-ID")}` },
                    { label: "Cancel rate", value: `${p.cancelRate}%` },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between border-b border-border pb-2 last:border-0">
                      <span className="text-xs text-muted-foreground">{row.label}</span>
                      <span className="text-sm font-medium tabular-nums text-foreground">{row.value}</span>
                    </div>
                  ))}
                  <p className="pt-2 text-xs text-muted-foreground">Metode pembayaran</p>
                  {[
                    { label: "Tunai", value: `Rp ${p.tunai.toLocaleString("id-ID")}` },
                    { label: "QRIS", value: `Rp ${p.qris.toLocaleString("id-ID")}` },
                    { label: "Transfer", value: `Rp ${p.transfer.toLocaleString("id-ID")}` },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">{row.label}</span>
                      <span className="text-xs tabular-nums text-foreground/80">{row.value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>


          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b bg-muted/30 px-4 py-3">
              <h3 className="text-sm font-medium text-foreground">Menu terlaris</h3>
            </div>
            <CardContent className="grid grid-cols-1 gap-8 p-5 md:grid-cols-2">
              {[data.periode1, data.periode2].map((p, idx) => (
                <div key={idx}>
                  <p className="mb-3 border-b pb-2 text-xs text-muted-foreground">{p.label}</p>
                  {p.topMenu.length === 0 ? (
                    <p className="py-4 text-xs text-muted-foreground">Tidak ada data menu</p>
                  ) : (
                    <div className="space-y-3">
                      {p.topMenu.slice(0, 5).map((menu, mi) => {
                        const maxTerjual = Math.max(...p.topMenu.map(m => m.totalTerjual), 1)
                        return (
                          <div key={menu.namaMenu} className="flex items-center gap-3">
                            <span className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">{mi + 1}</span>
                            <div className="min-w-0 flex-1">
                              <div className="mb-1 flex items-center justify-between">
                                <span className="truncate text-sm text-foreground">{menu.namaMenu}</span>
                                <span className="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">{menu.totalTerjual} terjual</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className={`h-full rounded-full ${mi === 0 ? "bg-primary" : "bg-muted-foreground/40"}`}
                                  style={{ width: `${(menu.totalTerjual / maxTerjual) * 100}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </div>


        </>
      )}
    </div>
  )
}

function AnalisisCard({
  pendapatan,
  grafik,
  analisis,
  periodeType,
  loading,
}: {
  pendapatan: typeof loadingState.pendapatan
  grafik: GrafikPoint[]
  analisis: AnalisisTambahan
  periodeType: "harian" | "mingguan" | "bulanan" | "tahunan"
  loading: boolean
}) {
  if (loading) {
    return (
      <div className="rounded-xl border bg-card p-5">
        <div className="h-5 w-32 bg-muted-foreground/20 rounded animate-pulse mb-4" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-16 bg-muted rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (!pendapatan.totalPesanan) return null

  const hariAktif = grafik.filter(g => g.pesanan > 0).length || 1
  const rataPerHari = Math.round(pendapatan.totalPendapatan / hariAktif)

  const palingRamai = grafik.length ? grafik.reduce((a, b) => (a.pesanan > b.pesanan ? a : b)) : null
  const palingSepi = grafik.filter(g => g.pesanan > 0).reduce((a, b) => (a.pesanan < b.pesanan ? a : b), grafik.filter(g => g.pesanan > 0)[0] || null)

  const nonTunai = pendapatan.qris + pendapatan.transfer
  const rasioNonTunai = pendapatan.totalPendapatan > 0 ? ((nonTunai / pendapatan.totalPendapatan) * 100).toFixed(1) : "0"

  const labelMap: Record<string, { ramai: string; sepi: string }> = {
    harian: { ramai: "Jam paling ramai", sepi: "Jam paling sepi" },
    mingguan: { ramai: "Hari paling ramai", sepi: "Hari paling sepi" },
    bulanan: { ramai: "Minggu paling ramai", sepi: "Minggu paling sepi" },
    tahunan: { ramai: "Bulan paling ramai", sepi: "Bulan paling sepi" },
  }
  const label = labelMap[periodeType] || labelMap.bulanan

  const rataLabelMap: Record<string, string> = {
    harian: "Rata-rata pendapatan per jam",
    mingguan: "Rata-rata pendapatan per hari",
    bulanan: "Rata-rata pendapatan per minggu",
    tahunan: "Rata-rata pendapatan per bulan",
  }
  const rataLabel = rataLabelMap[periodeType] || rataLabelMap.bulanan

  const items = [
    { icon: BarChart3, label: label.ramai, value: palingRamai ? `${palingRamai.label} (${palingRamai.pesanan} pesanan)` : "-" },
    { icon: TrendingUp, label: label.sepi, value: palingSepi ? `${palingSepi.label} (${palingSepi.pesanan} pesanan)` : "-" },
    { icon: CreditCard, label: "Rasio non-tunai", value: `${rasioNonTunai}%` },
    { icon: Wallet, label: rataLabel, value: `Rp ${rataPerHari.toLocaleString("id-ID")}` },
    { icon: ShoppingCart, label: "Rata-rata item per pesanan", value: `${analisis.rataItemPerPesanan} item` },
    { icon: XCircle, label: "Pembatalan", value: `${analisis.cancelRate}% (${analisis.totalBatal}/${analisis.totalPesanan})` },
  ]

  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground">
        <BarChart3 className="h-4 w-4 text-muted-foreground" />
        Analisis laporan
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="rounded-lg border bg-muted/20 p-3">
              <div className="mb-2 flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="text-[11px] leading-tight text-muted-foreground">{item.label}</span>
              </div>
              <p className="text-sm font-medium text-foreground break-words tabular-nums">{item.value}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RingkasanCard({
  pendapatan,
  perbandingan,
  loading,
}: {
  pendapatan: typeof loadingState.pendapatan
  perbandingan: PerbandinganData | null
  loading: boolean
}) {
  void perbandingan
  void loading
  const items = [
    {
      key: "Pendapatan",
      label: "Pendapatan",
      value: `Rp ${pendapatan.totalPendapatan.toLocaleString("id-ID")}`,
      sub: pendapatan.totalPesanan > 0 ? `Rata-rata Rp ${pendapatan.rataRataPesanan.toLocaleString("id-ID")}/pesanan` : null,
      icon: Wallet,
    },
    {
      key: "Pesanan",
      label: "Pesanan",
      value: `${pendapatan.totalPesanan}`,
      sub: `${pendapatan.totalItemTerjual} item terjual`,
      icon: ClipboardList,
    },
    {
      key: "Tunai",
      label: "Tunai",
      value: `Rp ${pendapatan.tunai.toLocaleString("id-ID")}`,
      sub: null,
      icon: Banknote,
    },
    {
      key: "Non-tunai",
      label: "Non-tunai",
      value: `Rp ${(pendapatan.qris + pendapatan.transfer).toLocaleString("id-ID")}`,
      sub: pendapatan.qris + pendapatan.transfer > 0
        ? `QRIS Rp ${pendapatan.qris.toLocaleString("id-ID")}\nTransfer Rp ${pendapatan.transfer.toLocaleString("id-ID")}`
        : null,
      icon: CreditCard,
    },
  ]

  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <div className="grid flex-1 grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.key} className="rounded-xl border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">{item.label}</span>
              </div>
              <p className="text-lg font-semibold tabular-nums text-foreground break-words">{item.value}</p>
              {item.sub && (
                <div className="mt-1 text-[11px] leading-tight text-muted-foreground">
                  {item.sub.split("\n").map((line, i) => <p key={i}>{line}</p>)}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex shrink-0 items-center justify-center rounded-xl border bg-card p-4">
        <PieMetode tunai={pendapatan.tunai} qris={pendapatan.qris} transfer={pendapatan.transfer} />
      </div>
    </div>
  )
}

function FilterPeriode({
  icon: Icon,
  label,
  periodeLabel,
  periodeValue,
  filter,
}: {
  icon: React.ElementType
  label: string
  periodeLabel: string
  periodeValue: string
  filter: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="grid min-w-0 gap-1">
          <span className="text-xs text-muted-foreground">{label}</span>
          <div className="flex items-center gap-2">{filter}</div>
        </div>
      </div>
      <div className="hidden h-10 w-px shrink-0 bg-border sm:block" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{periodeLabel}</p>
        <p className="text-sm font-medium text-foreground">{periodeValue}</p>
      </div>
    </div>
  )
}

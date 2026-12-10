"use client"

import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { PageTitle } from "@/components/ui/page-skeleton"
import { Banknote, CreditCard, ArrowLeft, AlertTriangle } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { getPembayaranInfo, confirmQrisPayment } from "@/app/actions/kasir"
import { bacaCache, simpanCache, hapusCache } from "@/lib/live-cache"
import { useState, useEffect } from "react"

interface PembayaranInfo {
  id: number
  midtransOrderId: string | null
  nomorMeja: string
  namaPelanggan: string | null
  totalHarga: number
  biayaAdmin: number
  ppn: number
  metodePembayaran: "qris" | "tunai" | "transfer" | null
  statusPembayaran: string
  jumlahBayar: number
  kembalian: number
  createdAt: string
  items: { id: number; namaMenu: string; jumlah: number; hargaSaatPesan: number }[]
  qrUrl: string
}

export default function PesananSelesaiPage() {
  const params = useParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [paymentInfo, setPaymentInfo] = useState<PembayaranInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showExitDialog, setShowExitDialog] = useState(false)

  const orderId = params.id as string

  useEffect(() => {
    const cacheKey = `pembayaran:${orderId}`
    const cache = bacaCache<PembayaranInfo>(cacheKey)
    if (cache) {
      setPaymentInfo(cache.data)
      setLoading(false)
    }

    async function loadData() {
      try {
        const result = await getPembayaranInfo(Number(orderId))
        if ('error' in result) {
          if (!cache) setError(result.error || "Gagal memuat data")
        } else {
          simpanCache(cacheKey, result)
          setPaymentInfo(result)
        }
      } catch {
        if (!cache) setError("Gagal memuat data pembayaran")
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [orderId])

  const metode = paymentInfo?.metodePembayaran || "tunai"
  const namaPelanggan = paymentInfo?.namaPelanggan || ""
  const nomorMeja = paymentInfo?.nomorMeja || ""
  const metodeLabel =
    metode === "tunai" ? "Tunai" : "QRIS"
  const metodeIcon =
    metode === "tunai" ? (
      <Banknote className="size-8" />
    ) : (
      <CreditCard className="size-8" />
    )

  const totalHarga = paymentInfo?.totalHarga || 0

  if (loading) {
    return (
      <div className="max-w-lg mx-auto pt-8 space-y-6">
        <Skeleton className="h-4 w-24" />
        <div className="text-center space-y-3">
          <PageTitle className="text-center text-2xl">Pembayaran</PageTitle>
          <Skeleton className="h-4 w-48 mx-auto" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto py-8 text-center">
        <p className="mb-4 text-destructive">{error}</p>
        <Button onClick={() => router.push("/dashboard/kasir/pesanan-baru")}>
          Kembali
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto pt-8 space-y-6">
      <button
        onClick={() => setShowExitDialog(true)}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground/80"
      >
        <ArrowLeft size={16} />
        Kembali
      </button>

      <div className="text-center">
        <h1 className="font-heading text-2xl font-bold text-foreground">
          {metode === "tunai" ? "Menunggu Pembayaran" : "Pembayaran QRIS"}
        </h1>
        <p className="text-muted-foreground mt-1">
          Pesanan #{orderId} — Meja {nomorMeja || "-"}
          {namaPelanggan && <> — Pelanggan: {namaPelanggan}</>}
        </p>
      </div>

      <Card className="border-2 border-green-200">
        <CardContent className="p-3 space-y-2">
          <div className="flex items-center gap-2 pb-1.5 border-b">
            <div className="p-1.5 bg-green-100 rounded-xl text-green-700">
              {metodeIcon}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Metode Pembayaran</p>
              <p className="font-semibold">{metodeLabel}</p>
            </div>
          </div>

          {metode === "qris" && (
            <div className="text-center space-y-2">
              <div className="inline-block bg-card p-1 rounded-lg border">
                {paymentInfo?.qrUrl ? (
                  <img
                    src={paymentInfo.qrUrl}
                    alt="QRIS Statis"
                    className="w-40 h-40 object-contain"
                  />
                ) : (
                  <QRCodeSVG
                    value={`Pringmoni-QRIS-${orderId}`}
                    size={150}
                    level="H"
                    includeMargin
                  />
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Scan QRIS di atas menggunakan aplikasi pembayaran
              </p>
              <div className="flex justify-between items-center bg-muted rounded-xl p-3">
                <span className="text-muted-foreground">Total Pesanan</span>
                <span className="font-semibold">Rp {totalHarga.toLocaleString()}</span>
              </div>
              <Button
                onClick={async () => {
                  const result = await confirmQrisPayment(Number(orderId))
                  if ('error' in result) {
                    alert(result.error)
                  } else {
                    hapusCache(`pembayaran:${orderId}`)
                    router.push("/dashboard/kasir")
                  }
                }}
                className="w-full h-10 text-sm font-semibold"
              >
                Konfirmasi Pembayaran
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Pastikan pembayaran QRIS sudah diterima sebelum konfirmasi
              </p>
            </div>
          )}

          {metode === "tunai" && (
            <div className="space-y-2">
              <div className="flex justify-between bg-amber-50 rounded-xl p-3 border border-amber-200">
                <span className="text-amber-700 font-medium">Status</span>
                <span className="font-bold text-amber-700">Menunggu Pembayaran</span>
              </div>
              <div className="flex justify-between bg-muted rounded-xl p-3">
                <span className="text-muted-foreground">Total Pesanan</span>
                <span className="font-semibold">Rp {totalHarga.toLocaleString()}</span>
              </div>
              <Button
                onClick={() => router.push("/dashboard/kasir")}
                className="w-full h-10 text-sm font-semibold"
              >
                Konfirmasi Pembayaran
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Konfirmasi pembayaran tunai akan dilakukan di halaman kasir
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showExitDialog} onOpenChange={setShowExitDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="size-5 text-amber-500" />
              Tinggalkan halaman?
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Halaman ini tidak dapat diakses lagi setelah Anda kembali. Pastikan customer sudah melihat kode pembayaran.
          </p>
          <DialogFooter className="gap-2 mt-2">
            <Button variant="outline" onClick={() => setShowExitDialog(false)} className="flex-1">
              Tetap di sini
            </Button>
            <Button variant="destructive" onClick={() => router.push("/dashboard/kasir/pesanan-baru")} className="flex-1">
              Kembali
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

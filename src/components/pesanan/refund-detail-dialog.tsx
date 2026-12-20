"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ExternalLink, ImageIcon, Loader2 } from "lucide-react"
import { getRefundInfo, type RefundInfo } from "@/app/actions/refund"
import { REFUND_PENDING_PREFIX, REFUND_REJECTED_PREFIX } from "@/lib/refund"

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value || 0)
}

function formatTanggal(value: Date | string | null) {
  if (!value) return "-"
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function labelStatusRefund(status: RefundInfo["statusRefund"]) {
  if (status === "pending") return "Menunggu persetujuan owner"
  if (status === "approved") return "Refund disetujui"
  if (status === "rejected") return "Refund ditolak"
  return "-"
}

function bersihkanCatatan(catatan: string | null, status: RefundInfo["statusRefund"]) {
  if (!catatan) return "-"
  if (status === "pending") return catatan.slice(REFUND_PENDING_PREFIX.length) || catatan
  if (status === "rejected") return catatan.slice(REFUND_REJECTED_PREFIX.length) || catatan
  return catatan
}

export function RefundDetailDialog({
  open,
  onOpenChange,
  pesananId,
  nomorMeja,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pesananId: number | null
  nomorMeja?: string
}) {
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<RefundInfo | null>(null)
  const [loading, setLoading] = useState(false)

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setInfo(null)
      setError(null)
      setLoading(false)
    }
    onOpenChange(next)
  }

  useEffect(() => {
    if (!open || !pesananId) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      setLoading(true)
      setError(null)
      setInfo(null)
    })
    getRefundInfo(pesananId)
      .then((res) => {
        if (cancelled) return
        if ("error" in res && res.error) {
          setError(res.error)
        } else {
          setInfo(res as RefundInfo)
        }
      })
      .catch(() => {
        if (cancelled) return
        setError("Gagal memuat data refund")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, pesananId])

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bukti Refund Pesanan #{pesananId}</DialogTitle>
          <DialogDescription>
            {info?.nomorMeja ?? nomorMeja ? `Meja ${info?.nomorMeja ?? nomorMeja}` : "Detail refund"}
            {info?.namaPelanggan ? ` · ${info.namaPelanggan}` : ""}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            Memuat data refund...
          </div>
        ) : error ? (
          <div className="flex items-start gap-2 rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
            <ImageIcon className="w-4 h-4 mt-0.5 shrink-0" />
            {error}
          </div>
        ) : info ? (
          <div className="space-y-4 py-1">
            <div className="rounded-md border bg-muted/40 p-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total Refund</span>
                <span className="font-bold">{formatRupiah(info.totalHarga)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Status Refund</span>
                <Badge
                  variant="outline"
                  className={
                    info.statusRefund === "approved"
                      ? "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      : info.statusRefund === "pending"
                        ? "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        : "border-destructive/30 bg-destructive/10 text-destructive"
                  }
                >
                  {labelStatusRefund(info.statusRefund)}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Metode</span>
                <span className="font-medium">{info.metodePembayaran || "-"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Diproses oleh</span>
                <span className="font-medium">{info.refundedByUsername || "-"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Waktu keputusan</span>
                <span className="font-medium">{formatTanggal(info.refundedAt)}</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Catatan Refund</p>
              <p className="text-sm rounded-md border p-3 whitespace-pre-wrap">
                {bersihkanCatatan(info.refundCatatan, info.statusRefund)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">
                Bukti Foto ({info.bukti.length})
              </p>
              {info.bukti.length === 0 ? (
                <p className="text-sm text-muted-foreground rounded-md border border-dashed p-4 text-center">
                  Tidak ada bukti foto
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {info.bukti.map((b, i) => (
                    <a
                      key={b.id}
                      href={b.fotoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative rounded-md overflow-hidden border"
                      title={`Buka bukti ${i + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={b.fotoUrl}
                        alt={`Bukti refund ${i + 1}`}
                        className="w-full h-24 object-cover"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                        <ExternalLink className="w-5 h-5 text-white" />
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} className="text-base">
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

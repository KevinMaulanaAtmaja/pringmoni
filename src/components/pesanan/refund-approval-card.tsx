"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Loader2, Undo2, CheckCircle2, XCircle, ImageIcon } from "lucide-react"
import { getRefundPendingForOwner, putuskanRefund } from "@/app/actions/refund"

type PendingRefund = {
  id: number
  nomorMeja: string
  namaPelanggan: string | null
  totalHarga: number
  createdAt: Date | string
  catatan: string
  bukti: Array<{ id: number; fotoUrl: string }>
}

export function RefundApprovalCard({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<PendingRefund[]>([])
  const [loading, setLoading] = useState(true)
  const [decision, setDecision] = useState<{ item: PendingRefund; aksi: "approve" | "reject" } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    try {
      const res = await getRefundPendingForOwner()
      if (!("error" in res) || !res.error) setItems((res.items as PendingRefund[]) || [])
      else setError(res.error)
    } catch {
      setError("Gagal memuat pengajuan refund")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0)
    return () => clearTimeout(timer)
  }, [])

  const confirm = async () => {
    if (!decision) return
    setSubmitting(true)
    setError(null)
    const res = await putuskanRefund(decision.item.id, decision.aksi)
    setSubmitting(false)
    if ("error" in res && res.error) {
      setError(res.error)
      return
    }
    setDecision(null)
    await load()
    onChanged?.()
  }

  if (loading) {
    return (
      <Card className="border-amber-200 bg-amber-50/40">
        <CardContent className="py-4 text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" /> Memuat pengajuan refund...
        </CardContent>
      </Card>
    )
  }

  if (items.length === 0) {
    if (error) {
      return (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
        </Card>
      )
    }
    return null
  }

  return (
    <>
      <Card className="border-amber-200 bg-amber-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Undo2 className="size-4 text-amber-700" />
            Pengajuan Refund Menunggu Persetujuan
            <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{items.length}</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">Kasir mengajukan refund. Setujui jika dana memang dikembalikan ke pelanggan.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border bg-background p-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Pesanan #{item.id} — Meja {item.nomorMeja}
                  {item.namaPelanggan ? <span className="text-muted-foreground font-normal"> - {item.namaPelanggan}</span> : null}
                </p>
                <p className="text-sm font-semibold text-foreground">Rp {Number(item.totalHarga).toLocaleString("id-ID")}</p>
                <p className="text-xs text-muted-foreground break-words">Alasan: {item.catatan || "-"}</p>
                {item.bukti.length > 0 && (
                  <div className="flex gap-2 pt-1">
                    {item.bukti.slice(0, 3).map((b) => (
                      <a key={b.id} href={b.fotoUrl} target="_blank" rel="noreferrer" className="block">
                        <Image src={b.fotoUrl} alt="Bukti refund" width={56} height={56} unoptimized className="h-14 w-14 rounded-md border object-cover" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => { setError(null); setDecision({ item, aksi: "reject" }) }}>
                  <XCircle className="size-4 mr-1" /> Tolak
                </Button>
                <Button size="sm" onClick={() => { setError(null); setDecision({ item, aksi: "approve" }) }}>
                  <CheckCircle2 className="size-4 mr-1" /> Setujui
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={!!decision} onOpenChange={(o) => { if (!o && !submitting) { setDecision(null); setError(null) } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{decision?.aksi === "approve" ? "Setujui Refund?" : "Tolak Refund?"}</DialogTitle>
            <DialogDescription>
              {decision?.aksi === "approve"
                ? `Pesanan #${decision.item.id} (Meja ${decision.item.nomorMeja}) sebesar Rp ${Number(decision?.item.totalHarga || 0).toLocaleString("id-ID")} akan ditandai REFUND dan dana dianggap dikembalikan/berkurang dari pendapatan. Lanjutkan?`
                : `Pengajuan refund pesanan #${decision?.item.id} akan ditolak. Status pembayaran tetap lunas.`}
            </DialogDescription>
          </DialogHeader>
          {error && <p className="text-sm text-destructive flex items-center gap-2"><ImageIcon className="size-4" />{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)} disabled={submitting}>Batal</Button>
            <Button variant={decision?.aksi === "reject" ? "destructive" : "default"} onClick={confirm} disabled={submitting}>
              {submitting ? <><Loader2 className="size-4 mr-1 animate-spin" />Memproses...</> : decision?.aksi === "approve" ? "Ya, Setujui Refund" : "Ya, Tolak"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

"use client"

import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"

export function NavigasiHalaman({
  halaman,
  totalHalaman,
  loading,
  onPindah,
}: {
  halaman: number
  totalHalaman: number
  loading: boolean
  onPindah: (halaman: number) => void
}) {
  if (totalHalaman <= 1) return null

  return (
    <div className="flex items-center justify-center gap-2 pt-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 w-7 p-0"
        aria-label="Halaman sebelumnya"
        onClick={() => onPindah(halaman - 1)}
        disabled={loading || halaman <= 1}
      >
        <ChevronLeft className="size-3" />
      </Button>
      <span className="inline-flex min-w-12 items-center justify-center gap-1 text-xs text-muted-foreground">
        {loading && <Loader2 className="size-3 animate-spin" />}
        {halaman}/{totalHalaman}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 w-7 p-0"
        aria-label="Halaman berikutnya"
        onClick={() => onPindah(halaman + 1)}
        disabled={loading || halaman >= totalHalaman}
      >
        <ChevronRight className="size-3" />
      </Button>
    </div>
  )
}

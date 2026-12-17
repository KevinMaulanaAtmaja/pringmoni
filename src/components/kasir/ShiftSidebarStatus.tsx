"use client"

import Link from "next/link"
import { LockKeyhole, Wallet } from "lucide-react"
import { getShiftAktif } from "@/app/actions/shift"
import { useLiveAction } from "@/hooks/use-live-action"
import type { ShiftAktif } from "@/types"

const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`

function jamLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function ShiftSidebarStatus({ collapsed }: { collapsed?: boolean }) {
  const { data: shift, loaded } = useLiveAction<ShiftAktif | null>(
    "shift:aktif",
    async () => {
      const hasil = await getShiftAktif()
      return "error" in hasil ? null : hasil.shift
    },
    { intervalMs: 30000 }
  )

  if (!loaded) return null

  const aktif = Boolean(shift)

  if (collapsed) {
    return (
      <Link
        href="/dashboard/kasir"
        title={aktif ? `Shift aktif sejak ${jamLabel(shift!.waktuMasuk)}` : "Shift belum dibuka"}
        className={`mt-4 flex shrink-0 items-center justify-center rounded-xl p-2.5 transition-colors ${
          aktif
            ? "bg-primary/15 text-primary hover:bg-primary/20"
            : "bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
        }`}
      >
        {aktif ? <Wallet size={18} /> : <LockKeyhole size={18} />}
      </Link>
    )
  }

  return (
    <Link
      href="/dashboard/kasir"
      className={`mt-4 flex shrink-0 items-start gap-3 rounded-xl p-3 transition-colors ${
        aktif
          ? "bg-primary/10 hover:bg-primary/15"
          : "bg-amber-500/10 hover:bg-amber-500/15"
      }`}
    >
      <span
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
          aktif ? "animate-pulse bg-primary" : "bg-amber-500"
        }`}
      />
      <span className="min-w-0">
        <span className="block whitespace-nowrap text-sm font-semibold text-sidebar-foreground">
          {aktif ? "Shift Aktif" : "Shift Belum Dibuka"}
        </span>
        <span className="mt-0.5 block text-xs text-sidebar-foreground/70">
          {aktif ? (
            <>
              Masuk {jamLabel(shift!.waktuMasuk)} · {shift!.totalTransaksi} transaksi
            </>
          ) : (
            "Buka shift dulu"
          )}
        </span>
        {aktif && (
          <span className="mt-0.5 block whitespace-nowrap text-xs text-sidebar-foreground/80">
            Modal {rupiah(shift!.uangAwal)}
          </span>
        )}
      </span>
    </Link>
  )
}

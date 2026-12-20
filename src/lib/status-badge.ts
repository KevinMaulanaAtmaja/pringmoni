import type { ComponentProps } from "react"

import type { Badge } from "@/components/ui/badge"

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>

export interface StatusBadge {
  label: string
  variant: BadgeVariant
  className?: string
}

const PESANAN: Record<string, StatusBadge> = {
  menunggu: { label: "Menunggu", variant: "secondary" },
  diproses: { label: "Diproses", variant: "default" },
  selesai: {
    label: "Selesai",
    variant: "outline",
    className: "border-primary/20 bg-primary/10 text-primary",
  },
  dibatalkan: { label: "Dibatalkan", variant: "destructive" },
  refund: {
    label: "Refund",
    variant: "outline",
    className: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  refund_pending: {
    label: "Refund Menunggu",
    variant: "outline",
    className: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
}

const PEMBAYARAN: Record<string, StatusBadge> = {
  menunggu: { label: "Belum Bayar", variant: "secondary" },
  berhasil: {
    label: "Lunas",
    variant: "outline",
    className: "border-primary/20 bg-primary/10 text-primary",
  },
  dibatalkan: { label: "Dibatalkan", variant: "destructive" },
  refund: {
    label: "Refund",
    variant: "outline",
    className: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  refund_pending: {
    label: "Refund Menunggu",
    variant: "outline",
    className: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
}

const MEJA: Record<string, StatusBadge> = {
  kosong: {
    label: "Kosong",
    variant: "outline",
    className: "border-primary/20 bg-primary/10 text-primary",
  },
  terpakai: { label: "Terpakai", variant: "default" },
  dipesan: { label: "Dipesan", variant: "secondary" },
}

const SHIFT: Record<string, StatusBadge> = {
  active: { label: "Aktif", variant: "default" },
  closed: { label: "Ditutup", variant: "outline" },
}

const MENU: Record<string, StatusBadge> = {
  tersedia: { label: "Tersedia", variant: "default" },
  habis: { label: "Habis", variant: "destructive" },
  nonaktif: { label: "Nonaktif", variant: "secondary" },
}

const STOK: Record<string, StatusBadge> = {
  tersedia: { label: "Tersedia", variant: "default" },
  menipis: {
    label: "Menipis",
    variant: "outline",
    className: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  habis: { label: "Habis", variant: "destructive" },
}

const PRIMARY: Record<string, StatusBadge> = {
  aktif: { label: "Aktif", variant: "default" },
  nonaktif: { label: "Nonaktif", variant: "secondary" },
}

const MAPS = {
  pesanan: PESANAN,
  pembayaran: PEMBAYARAN,
  meja: MEJA,
  shift: SHIFT,
  menu: MENU,
  stok: STOK,
  umum: PRIMARY,
} as const

export type StatusKind = keyof typeof MAPS

export function getStatusBadge(kind: StatusKind, value?: string | null): StatusBadge {
  if (!value) return { label: "-", variant: "secondary" }
  const key = value.trim().toLowerCase()
  return MAPS[kind][key] ?? { label: value, variant: "secondary" }
}

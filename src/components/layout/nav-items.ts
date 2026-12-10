import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Users,
  Armchair,
  Receipt,
  ShoppingCart,
  BarChart3,
  ScrollText,
  History,
  Boxes,
  CalendarCheck,
  Settings,
  FlaskConical,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  name: string
  icon: LucideIcon
  href: string
}

const dashboard: NavItem = { name: "Dashboard", icon: LayoutDashboard, href: "/dashboard" }
const pesanan: NavItem = { name: "Pesanan", icon: ClipboardList, href: "/dashboard/pesanan" }
const menu: NavItem = { name: "Menu", icon: UtensilsCrossed, href: "/dashboard/menu" }
const meja: NavItem = { name: "Meja", icon: Armchair, href: "/dashboard/meja" }
const kasir: NavItem = { name: "Kasir", icon: Receipt, href: "/dashboard/kasir" }
const buatPesanan: NavItem = { name: "Buat Pesanan", icon: ShoppingCart, href: "/dashboard/kasir/pesanan-baru" }
const reservasi: NavItem = { name: "Reservasi", icon: CalendarCheck, href: "/dashboard/reservasi" }
const shift: NavItem = { name: "Shift", icon: History, href: "/dashboard/shift" }
const riwayatShift: NavItem = { name: "Riwayat Shift", icon: History, href: "/dashboard/shift" }
const stokBahan: NavItem = { name: "Stok Bahan", icon: Boxes, href: "/dashboard/stok-bahan" }

const testing: NavItem = { name: "Testing", icon: FlaskConical, href: "/dashboard/testing" }

const showTesting = process.env.NODE_ENV !== "production"

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  owner: [
    dashboard,
    pesanan,
    menu,
    meja,
    { name: "Akun", icon: Users, href: "/dashboard/users" },
    { name: "Logging", icon: ScrollText, href: "/dashboard/logging" },
    { name: "Laporan", icon: BarChart3, href: "/dashboard/laporan" },
    shift,
    { name: "Pengaturan", icon: Settings, href: "/dashboard/pengaturan" },
    ...(showTesting ? [testing] : []),
  ],
  cashier: [dashboard, pesanan, buatPesanan, kasir, meja, reservasi, riwayatShift],
  waiter: [dashboard, pesanan, meja],
  kitchen: [dashboard, menu, pesanan],
  gudang: [dashboard, stokBahan],
}

export function normalizeRole(role?: string | null): string {
  const lowered = (role ?? "").toLowerCase()
  return lowered === "kasir" ? "cashier" : lowered
}

export function getNavItems(role?: string | null): NavItem[] {
  return NAV_BY_ROLE[normalizeRole(role)] ?? NAV_BY_ROLE.owner
}

export function isNavActive(pathname: string, items: NavItem[], href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard"
  if (pathname === href) return true
  if (!pathname.startsWith(href + "/")) return false
  return !items.some(
    (other) =>
      other.href !== href &&
      other.href.startsWith(href + "/") &&
      pathname.startsWith(other.href)
  )
}

"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { cn } from "@/lib/utils"
import { ShiftSidebarStatus } from "@/components/kasir/ShiftSidebarStatus"
import { getNavItems, isNavActive, normalizeRole } from "@/components/layout/nav-items"

interface SidebarProps {
  role?: string
  collapsed?: boolean
  onToggle?: () => void
}

export function Sidebar({ role, collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname()
  const effectiveRole = normalizeRole(role)
  const navItems = getNavItems(effectiveRole)

  return (
    <div
      className={cn(
        "flex h-screen flex-col overflow-y-auto rounded-r-2xl border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground shadow-sm transition-all duration-300",
        collapsed ? "w-20 items-center" : "w-64"
      )}
    >
      <div className={cn("flex flex-col", collapsed ? "items-center" : "w-full")}>
        <div className={cn("mb-6 flex items-center gap-3", collapsed && "flex-col")}>
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary font-heading text-lg font-bold text-sidebar-primary-foreground">
            P
          </div>
          {!collapsed && (
            <div className="flex-1 overflow-hidden">
              <h1 className="whitespace-nowrap font-heading text-lg font-semibold">
                Pringmoni
              </h1>
            </div>
          )}
          <button
            onClick={onToggle}
            className={cn(
              "shrink-0 rounded-lg bg-sidebar-accent p-1.5 text-sidebar-accent-foreground transition-colors hover:bg-sidebar-accent/70",
              collapsed && "mt-2"
            )}
            title={collapsed ? "Buka sidebar" : "Tutup sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={22} strokeWidth={2.5} />
            ) : (
              <PanelLeftClose size={22} strokeWidth={2.5} />
            )}
          </button>
        </div>

        <nav
          className={cn(
            "flex-1 space-y-2 overflow-y-auto pr-2",
            collapsed && "flex flex-col items-center"
          )}
        >
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = isNavActive(pathname, navItems, item.href)
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl p-3 transition-colors",
                  collapsed && "justify-center p-2.5",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                )}
                title={collapsed ? item.name : undefined}
              >
                <div
                  className={cn(
                    "shrink-0 rounded-lg p-2.5",
                    isActive
                      ? "bg-sidebar-primary/15 text-sidebar-primary"
                      : "bg-sidebar-accent/70"
                  )}
                >
                  <Icon size={18} />
                </div>
                {!collapsed && (
                  <span className="overflow-hidden whitespace-nowrap text-base">
                    {item.name}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>

      {effectiveRole === "cashier" && <ShiftSidebarStatus collapsed={collapsed} />}
    </div>
  )
}

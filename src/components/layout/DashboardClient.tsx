"use client"

import { useState, ReactNode, useEffect, useCallback } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { Sidebar } from "./Sidebar"
import { ShiftSidebarStatus } from "@/components/kasir/ShiftSidebarStatus"
import { getNavItems, isNavActive, normalizeRole } from "@/components/layout/nav-items"

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false
  )
  useEffect(() => {
    const mql = window.matchMedia(query)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener("change", handler)
    return () => mql.removeEventListener("change", handler)
  }, [query])
  return matches
}

interface DashboardClientProps {
  role?: string
  header: ReactNode
  children: ReactNode
}

export function DashboardClient({ role, header, children }: DashboardClientProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const effectiveRole = normalizeRole(role)

  const marginLeft = collapsed ? "ml-0 md:ml-20 lg:ml-20" : "ml-0 md:ml-20 lg:ml-64"

  const handleMobileToggle = useCallback(() => setMobileOpen((p) => !p), [])
  const handleMobileClose = useCallback(() => setMobileOpen(false), [])

  return (
    <div className="flex min-h-screen bg-background">
      {/* Mobile sidebar drawer (hanya di layar kecil) */}
      {!isDesktop && (
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="!w-72 border-0 bg-transparent p-0 [&>button]:hidden"
          >
            <SidebarMobile role={effectiveRole} onClose={handleMobileClose} />
          </SheetContent>
        </Sheet>
      )}

      {/* Desktop sidebar */}
      <div className="fixed top-0 left-0 z-50 hidden h-screen md:block">
        <Sidebar
          role={effectiveRole}
          collapsed={collapsed}
          onToggle={() => setCollapsed((prev) => !prev)}
        />
      </div>

      <main
        className={cn(
          "flex min-h-screen min-w-0 flex-1 flex-col transition-all duration-300",
          marginLeft
        )}
      >
        <div className="sticky top-0 z-10 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="flex min-w-0 items-center gap-3 px-4 pt-4 md:px-6 md:pt-6">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0 md:hidden"
              onClick={handleMobileToggle}
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            {header}
          </div>
        </div>
        <div className="min-w-0 flex-1 px-4 pb-4 md:px-6 md:pb-6">{children}</div>
      </main>
    </div>
  )
}

function SidebarMobile({ role, onClose }: { role?: string; onClose: () => void }) {
  const pathname = usePathname()
  const effectiveRole = normalizeRole(role)
  const navItems = getNavItems(effectiveRole)

  return (
    <div className="flex h-screen flex-col overflow-hidden rounded-r-2xl bg-sidebar p-4 text-sidebar-foreground shadow-2xl">
      <div className="flex w-full flex-col">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary font-heading text-lg font-bold text-sidebar-primary-foreground">
            P
          </div>
          <div className="flex-1 overflow-hidden">
            <h1 className="whitespace-nowrap font-heading text-lg font-semibold">
              Pringmoni
            </h1>
          </div>
        </div>

        <nav className="space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = isNavActive(pathname, navItems, item.href)
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl p-3 transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                )}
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
                <span className="overflow-hidden whitespace-nowrap text-base">
                  {item.name}
                </span>
              </Link>
            )
          })}
        </nav>
      </div>

      {effectiveRole === "cashier" && <ShiftSidebarStatus />}
    </div>
  )
}

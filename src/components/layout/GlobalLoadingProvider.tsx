"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { LoadingContextProvider } from "./loading-context"
import { cn } from "@/lib/utils"
import { ProgressRing, tahapProgres } from "@/components/ui/loading-progress"

const BATAS_TUNGGU = 88
const MAKS_TUNGGU_MS = 8000
const JEDA_CUSTOMER_MS = 250
const SELEKTOR_HALAMAN_ASLI = '[data-slot="dashboard-page"]:not([data-skeleton-page="true"])'

function adalahRuteCustomer(path: string): boolean {
  if (path === "/" || path.startsWith("/dashboard") || path.startsWith("/reservasi") || path.startsWith("/login")) {
    return false
  }
  return /^\/[^/]+(\/|$)/.test(path)
}

export function GlobalLoadingProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = React.useState(false)
  const [message, setMessage] = React.useState("Memuat halaman...")
  const [persen, setPersen] = React.useState(0)
  const pathname = usePathname()
  const customer = adalahRuteCustomer(pathname)

  const activeRef = React.useRef(false)
  const targetRef = React.useRef(BATAS_TUNGGU)
  const displayRef = React.useRef(0)
  const frameRef = React.useRef(0)
  const lepasTimerRef = React.useRef<number | null>(null)
  const maksTimerRef = React.useRef<number | null>(null)
  const observerRef = React.useRef<MutationObserver | null>(null)
  const pathnameRef = React.useRef(pathname)
  const customerRef = React.useRef(customer)

  const hentikanTimer = React.useCallback(() => {
    if (lepasTimerRef.current !== null) window.clearTimeout(lepasTimerRef.current)
    if (maksTimerRef.current !== null) window.clearTimeout(maksTimerRef.current)
    lepasTimerRef.current = null
    maksTimerRef.current = null
    if (observerRef.current) {
      observerRef.current.disconnect()
      observerRef.current = null
    }
  }, [])

  const jalankan = React.useCallback(() => {
    if (frameRef.current) return
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      const batas = targetRef.current
      const selisih = batas - displayRef.current

      if (selisih <= 0.05) {
        displayRef.current = batas
        setPersen(batas)
        frameRef.current = 0
        if (batas >= 100 && activeRef.current) {
          activeRef.current = false
          hentikanTimer()
          requestAnimationFrame(() =>
            requestAnimationFrame(() => setActive(false))
          )
        }
        return
      }

      const langkah = Math.min(
        selisih,
        Math.max(0.4 * (dt / 16), Math.min(selisih * 0.14, 2 * (dt / 16)))
      )
      displayRef.current = Math.min(batas, displayRef.current + langkah)
      setPersen(displayRef.current)
      frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
  }, [hentikanTimer])

  const lepaskan = React.useCallback(() => {
    if (!activeRef.current) return
    if (lepasTimerRef.current !== null) {
      window.clearTimeout(lepasTimerRef.current)
      lepasTimerRef.current = null
    }
    if (maksTimerRef.current !== null) {
      window.clearTimeout(maksTimerRef.current)
      maksTimerRef.current = null
    }
    if (observerRef.current) {
      observerRef.current.disconnect()
      observerRef.current = null
    }
    targetRef.current = 100
    jalankan()
  }, [jalankan])

  const tungguHalamanMuncul = React.useCallback(() => {
    if (observerRef.current) observerRef.current.disconnect()

    const cek = () => {
      if (!activeRef.current) return false
      if (customerRef.current) return true
      return Boolean(document.querySelector(SELEKTOR_HALAMAN_ASLI))
    }

    if (cek()) {
      requestAnimationFrame(() => requestAnimationFrame(lepaskan))
      return
    }

    const observer = new MutationObserver(() => {
      if (cek()) {
        observer.disconnect()
        observerRef.current = null
        requestAnimationFrame(() => requestAnimationFrame(lepaskan))
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    observerRef.current = observer
  }, [lepaskan])

  const show = React.useCallback((msg?: string) => {
    setMessage(msg || "Memuat halaman...")
    hentikanTimer()
    if (!activeRef.current) {
      displayRef.current = 0
      setPersen(0)
    }
    activeRef.current = true
    targetRef.current = BATAS_TUNGGU
    setActive(true)
    jalankan()
    maksTimerRef.current = window.setTimeout(lepaskan, MAKS_TUNGGU_MS)
  }, [hentikanTimer, jalankan, lepaskan])

  const hide = React.useCallback(() => {
    if (!activeRef.current) return
    lepaskan()
  }, [lepaskan])

  const naikkanPersen = React.useCallback((nilai: number, msg?: string) => {
    const dibatasi = Math.max(0, Math.min(100, nilai))
    if (msg) setMessage(msg)
    if (!activeRef.current) {
      displayRef.current = 0
      setPersen(0)
      activeRef.current = true
      targetRef.current = BATAS_TUNGGU
      setActive(true)
      jalankan()
      maksTimerRef.current = window.setTimeout(lepaskan, MAKS_TUNGGU_MS)
    }
    targetRef.current = Math.max(targetRef.current, dibatasi)
    if (dibatasi >= 100) lepaskan()
    else jalankan()
  }, [jalankan, lepaskan])

  const setLoading = React.useCallback((value: boolean, msg?: string) => {
    if (value) show(msg)
    else hide()
  }, [show, hide])

  React.useEffect(() => {
    pathnameRef.current = pathname
    customerRef.current = customer
    if (!activeRef.current) return
    if (lepasTimerRef.current !== null) window.clearTimeout(lepasTimerRef.current)
    if (customer) {
      lepasTimerRef.current = window.setTimeout(lepaskan, JEDA_CUSTOMER_MS)
    } else {
      tungguHalamanMuncul()
    }
  }, [pathname, customer, lepaskan, tungguHalamanMuncul])

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.target && anchor.target !== "_self") return
      if (anchor.hasAttribute("download") || anchor.getAttribute("aria-disabled") === "true") return
      const href = anchor.getAttribute("href")
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return
      const url = new URL(href, window.location.href)
      if (url.origin !== window.location.origin) return
      const nextPath = `${url.pathname}${url.search}`
      const currPath = `${window.location.pathname}${window.location.search}`
      if (nextPath === currPath) return
      if (nextPath === pathnameRef.current) return
      show("Memuat halaman...")
    }

    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [show])

  React.useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      hentikanTimer()
    }
  }, [hentikanTimer])

  return (
    <LoadingContextProvider value={{ show, hide, setLoading, naikkanPersen }}>
      {children}
      <div
        aria-hidden={!active}
        className={cn(
          "fixed inset-0 z-[120] flex items-center justify-center bg-background/70 backdrop-blur-sm transition-opacity duration-200",
          active ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
      >
        {customer ? (
          <ProgressRing
            ukuran="md"
            tanpaBar
            persen={persen}
            label={message}
            tahapTeks={tahapProgres(persen, "halaman")}
          />
        ) : (
          <div className="flex min-w-60 flex-col items-center rounded-2xl border bg-card px-8 py-7 shadow-lg">
            <ProgressRing
              ukuran="md"
              persen={persen}
              label={message}
              tahapTeks={tahapProgres(persen, "halaman")}
            />
          </div>
        )}
      </div>
    </LoadingContextProvider>
  )
}

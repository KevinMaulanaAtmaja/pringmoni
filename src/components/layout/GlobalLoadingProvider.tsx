"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { gsap } from "gsap"
import { LoadingContextProvider } from "./loading-context"
import { MOTION, prefersReducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

export function GlobalLoadingProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = React.useState(false)
  const [message, setMessage] = React.useState("Memuat...")
  const overlayRef = React.useRef<HTMLDivElement>(null)
  const ringRef = React.useRef<HTMLDivElement>(null)
  const dotsRef = React.useRef<HTMLDivElement>(null)
  const pathname = usePathname()

  const show = React.useCallback((msg?: string) => {
    setMessage(msg || "Memuat...")
    setActive(true)
  }, [])

  const hide = React.useCallback(() => {
    setActive(false)
  }, [])

  const setLoading = React.useCallback((value: boolean, msg?: string) => {
    if (value) show(msg)
    else hide()
  }, [show, hide])

  React.useEffect(() => {
    setActive(false)
  }, [pathname])

  React.useEffect(() => {
    const overlay = overlayRef.current
    const ring = ringRef.current
    const dots = dotsRef.current
    if (!overlay) return

    const ctx = gsap.context(() => {
      if (active) {
        gsap.to(overlay, { autoAlpha: 1, duration: MOTION.duration.base, ease: MOTION.ease.out, pointerEvents: "auto" })
        if (ring && !prefersReducedMotion()) {
          gsap.to(ring, { rotate: 360, duration: 1, ease: "none", repeat: -1, transformOrigin: "50% 50%" })
        }
        if (dots && !prefersReducedMotion()) {
          const items = dots.querySelectorAll("[data-dot]")
          gsap.fromTo(items, { y: 0, opacity: 0.35 }, { y: -6, opacity: 1, duration: 0.35, stagger: 0.12, repeat: -1, yoyo: true, ease: MOTION.ease.inOut })
        }
      } else {
        gsap.to(overlay, { autoAlpha: 0, duration: MOTION.duration.fast, ease: MOTION.ease.out, pointerEvents: "none" })
        if (ring) gsap.killTweensOf(ring)
        if (dots) gsap.killTweensOf(dots.querySelectorAll("[data-dot]"))
      }
    }, overlay)

    return () => ctx.revert()
  }, [active])

  return (
    <LoadingContextProvider value={{ show, hide, setLoading }}>
      {children}
      <div
        ref={overlayRef}
        aria-hidden={!active}
        className={cn(
          "fixed inset-0 z-[120] flex items-center justify-center bg-background/70 backdrop-blur-sm",
          "opacity-0 pointer-events-none"
        )}
      >
        <div className="flex min-w-56 flex-col items-center gap-4 rounded-2xl border bg-card px-8 py-7 shadow-lg">
          <div className="relative flex size-14 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-primary/15" />
            <div ref={ringRef} className="absolute inset-0 rounded-full border-4 border-transparent border-t-primary border-r-primary/60" />
            <div className="size-3 rounded-full bg-primary/80" />
          </div>
          <div className="space-y-2 text-center">
            <p className="text-sm font-medium text-foreground">{message}</p>
            <div ref={dotsRef} className="flex items-center justify-center gap-1.5" aria-hidden="true">
              <span data-dot className="size-1.5 rounded-full bg-primary" />
              <span data-dot className="size-1.5 rounded-full bg-primary" />
              <span data-dot className="size-1.5 rounded-full bg-primary" />
            </div>
          </div>
        </div>
      </div>
    </LoadingContextProvider>
  )
}

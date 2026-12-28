"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

interface LoadingProgressProps {
  title?: string
  label?: string
  target?: number
  mulaiDariTerakhir?: boolean
  variant?: "kartu" | "bulat"
  className?: string
  onComplete?: () => void
}

const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const MAX_STEP_PER_FRAME = 2

let progresTerakhir = 0

export function ambilProgresTerakhir(): number {
  return progresTerakhir
}

function simpanProgres(nilai: number) {
  progresTerakhir = nilai
}

export function tahapProgres(persen: number, konteks: "pesanan" | "halaman" = "pesanan"): string {
  const subjek = konteks === "halaman" ? "halaman" : "data pesanan"
  if (persen >= 100) return "Siap ditampilkan"
  if (persen >= 75) return `Menyiapkan ${subjek}`
  if (persen >= 35) return `Mengambil ${subjek}`
  return "Menghubungkan ke server"
}

export function ProgressRing({
  persen,
  label,
  tahapTeks,
  ukuran = "lg",
  tanpaBar = false,
  className,
}: {
  persen: number
  label: string
  tahapTeks?: string
  ukuran?: "lg" | "md"
  tanpaBar?: boolean
  className?: string
}) {
  const nilai = Math.max(0, Math.min(100, persen))
  const bulat = Math.round(nilai)
  const offset = CIRCUMFERENCE * (1 - nilai / 100)
  const dimensi = ukuran === "md" ? "h-28 w-28" : "h-32 w-32"
  const angka = ukuran === "md" ? "text-2xl" : "text-3xl"

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className={cn("relative", dimensi)}>
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full -rotate-90 motion-safe:animate-spin"
          style={{ animationDuration: "3.2s" }}
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="4 10"
            className="text-primary/25"
          />
          <circle
            cx="60"
            cy="60"
            r={RADIUS - 8}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="18 260"
            strokeLinecap="round"
            className="text-primary/60"
          />
        </svg>

        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 h-full w-full -rotate-90"
          role="progressbar"
          aria-valuenow={bulat}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${label} ${bulat}%`}
        >
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            className="text-muted"
          />
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            className="text-primary transition-[stroke-dashoffset] duration-100 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("font-heading font-bold tabular-nums text-foreground", angka)}>
            {bulat}%
          </span>
        </div>
      </div>

      <p className="mt-4 text-sm font-medium text-foreground">
        {label}
        <span className="inline-block w-6 text-left" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="motion-safe:animate-bounce"
              style={{ animationDelay: `${i * 160}ms`, animationDuration: "900ms" }}
            >
              .
            </span>
          ))}
        </span>
      </p>
      {tahapTeks ? <p className="mt-1 text-xs text-muted-foreground">{tahapTeks}</p> : null}

      {!tanpaBar && (
        <div className="mt-4 h-1.5 w-48 max-w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-100 ease-out"
            style={{ width: `${nilai}%` }}
          />
        </div>
      )}
    </div>
  )
}

export function LoadingProgress({
  title = "Kelola Pesanan",
  label = "Memuat data pesanan",
  target = 100,
  mulaiDariTerakhir = false,
  variant = "kartu",
  className,
  onComplete,
}: LoadingProgressProps) {
  const awal = mulaiDariTerakhir ? progresTerakhir : 0
  const [display, setDisplay] = useState(awal)
  const displayRef = useRef(awal)
  const completeRef = useRef(false)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    const batas = Math.max(0, Math.min(100, target))
    if (batas < 100) completeRef.current = false

    let frame = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      const selisih = batas - displayRef.current

      if (selisih <= 0.05) {
        displayRef.current = batas
        setDisplay(batas)
        simpanProgres(batas)
        if (batas >= 100 && !completeRef.current) {
          completeRef.current = true
          simpanProgres(0)
          onCompleteRef.current?.()
        }
        return
      }

      const langkah = Math.min(
        selisih,
        Math.max(0.35 * (dt / 16), Math.min(selisih * 0.14, MAX_STEP_PER_FRAME * (dt / 16)))
      )
      displayRef.current = Math.min(batas, displayRef.current + langkah)
      simpanProgres(displayRef.current)
      setDisplay(displayRef.current)
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])

  const ring = (
    <ProgressRing
      className={variant === "kartu" ? "mt-6" : undefined}
      persen={display}
      label={label}
      tahapTeks={tahapProgres(display)}
      tanpaBar={variant === "bulat"}
    />
  )

  if (variant === "bulat") {
    return (
      <div
        data-slot="loading-progress"
        className={cn("flex min-h-[60vh] flex-col items-center justify-center text-center", className)}
      >
        {ring}
      </div>
    )
  }

  return (
    <div data-slot="loading-progress" className={cn("mx-auto w-full max-w-6xl", className)}>
      <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl border bg-card px-6 py-12 text-center shadow-sm">
        <h1 className="font-heading text-2xl font-bold text-foreground">{title}</h1>
        {ring}
      </div>
    </div>
  )
}

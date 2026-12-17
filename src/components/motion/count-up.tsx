"use client"

import * as React from "react"
import { gsap } from "gsap"

import { MOTION, prefersReducedMotion } from "@/lib/motion"

type CountUpProps = {
  value: number
  duration?: number
  prefix?: string
  suffix?: string
  locale?: string
  className?: string
}

export function CountUp({
  value,
  duration = 0.8,
  prefix = "",
  suffix = "",
  locale = "id-ID",
  className,
}: CountUpProps) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const format = React.useCallback(
    (n: number) => `${prefix}${Math.round(n).toLocaleString(locale)}${suffix}`,
    [locale, prefix, suffix]
  )

  React.useEffect(() => {
    const el = ref.current
    if (!el) return

    if (prefersReducedMotion()) {
      el.textContent = format(value)
      return
    }

    const state = { n: 0 }
    el.textContent = format(0)
    const ctx = gsap.context(() => {
      gsap.to(state, {
        n: value,
        duration,
        ease: MOTION.ease.out,
        onUpdate: () => {
          el.textContent = format(state.n)
        },
      })
    }, el)

    return () => ctx.revert()
  }, [duration, format, value])

  return <span ref={ref} className={className}>{format(value)}</span>
}

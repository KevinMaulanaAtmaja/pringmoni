"use client"

import * as React from "react"
import { animate } from "animejs"

import { prefersReducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

type PopInProps = React.ComponentProps<"div"> & {
  scaleFrom?: number
  duration?: number
  fade?: boolean
}

export function PopIn({
  className,
  children,
  scaleFrom = 0.92,
  duration = 320,
  fade = true,
  ...props
}: PopInProps) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    const anim = animate(
      el,
      fade
        ? { opacity: [0, 1], scale: [scaleFrom, 1], duration, ease: "out(3)" }
        : { scale: [scaleFrom, 1], duration, ease: "out(3)" }
    )

    return () => {
      anim.pause()
    }
  }, [duration, fade, scaleFrom])

  return (
    <div ref={ref} className={cn(className)} {...props}>
      {children}
    </div>
  )
}

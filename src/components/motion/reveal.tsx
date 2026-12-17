"use client"

import * as React from "react"
import { gsap } from "gsap"

import { MOTION, prefersReducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

type RevealProps = React.ComponentProps<"div"> & {
  y?: number
  delay?: number
  duration?: number
  once?: boolean
}

export function Reveal({
  className,
  children,
  y = MOTION.distance.md,
  delay = 0,
  duration = MOTION.duration.enter,
  once = true,
  ...props
}: RevealProps) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { autoAlpha: 0, y },
        {
          autoAlpha: 1,
          y: 0,
          duration,
          delay,
          ease: MOTION.ease.out,
          clearProps: "transform,opacity,visibility",
          overwrite: "auto",
        }
      )
    }, el)

    return () => ctx.revert()
  }, [delay, duration, once, y])

  return (
    <div ref={ref} className={cn(className)} {...props}>
      {children}
    </div>
  )
}

"use client"

import * as React from "react"
import { gsap } from "gsap"

import { MOTION, prefersReducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

type StaggerGroupProps = React.ComponentProps<"div"> & {
  selector?: string
  y?: number
  delay?: number
  stagger?: number
  duration?: number
}

export function StaggerGroup({
  className,
  children,
  selector = "[data-stagger-item]",
  y = MOTION.distance.sm,
  delay = 0,
  stagger = MOTION.stagger,
  duration = MOTION.duration.enter,
  ...props
}: StaggerGroupProps) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) return

    const items = Array.from(el.querySelectorAll<HTMLElement>(selector))
    if (items.length === 0) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y },
        {
          autoAlpha: 1,
          y: 0,
          duration,
          delay,
          stagger,
          ease: MOTION.ease.out,
          clearProps: "transform,opacity,visibility",
          overwrite: "auto",
        }
      )
    }, el)

    return () => ctx.revert()
  }, [delay, duration, selector, stagger, y])

  return (
    <div ref={ref} className={cn(className)} {...props}>
      {children}
    </div>
  )
}

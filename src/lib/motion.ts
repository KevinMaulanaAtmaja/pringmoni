export const MOTION = {
  duration: {
    fast: 0.15,
    base: 0.22,
    enter: 0.32,
    exit: 0.2,
  },
  ease: {
    out: "power2.out",
    inOut: "power2.inOut",
    emphasize: "power3.out",
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 16,
  },
  stagger: 0.06,
} as const

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

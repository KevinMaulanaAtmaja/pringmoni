import * as React from "react"

import { cn } from "@/lib/utils"

function DashboardPage({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "wide" }) {
  return (
    <div
      data-slot="dashboard-page"
      className={cn(
        "mx-auto w-full space-y-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200",
        size === "wide" ? "max-w-7xl" : "max-w-6xl",
        className
      )}
      {...props}
    />
  )
}

function DashboardPageHeader({
  className,
  title,
  description,
  action,
  ...props
}: React.ComponentProps<"div"> & {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div
      data-slot="dashboard-page-header"
      className={cn(
        "flex flex-wrap items-start justify-between gap-3",
        className
      )}
      {...props}
    >
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  )
}

export { DashboardPage, DashboardPageHeader }

import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true">
      <DashboardPageHeader title="Reservasi" description="Kelola reservasi meja secara terpisah dari kasir." />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10 space-y-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-20 w-full" />
          </div>
        ))}
      </div>
    </DashboardPage>
  )
}
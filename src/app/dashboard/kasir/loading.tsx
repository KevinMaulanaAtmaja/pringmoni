import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true">
      <DashboardPageHeader title="Kasir" description="Kelola pembayaran pesanan." />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-36 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10 space-y-4">
            <div className="flex items-start justify-between">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-6 w-24" />
            </div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
    </DashboardPage>
  )
}
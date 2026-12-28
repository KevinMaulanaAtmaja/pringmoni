import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true" size="default" className="max-w-lg pt-8">
      <Skeleton className="h-4 w-24" />
      <DashboardPageHeader title="Pembayaran" description="Memuat detail pembayaran." />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </DashboardPage>
  )
}
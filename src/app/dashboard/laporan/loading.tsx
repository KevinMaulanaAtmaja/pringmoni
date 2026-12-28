import { DashboardPage } from "@/components/ui/dashboard-page"
import {
  ChartBlockSkeleton,
  MiniCardsSkeleton,
  PageTitle,
  StatCardsSkeleton,
  ToolbarSkeleton,
} from "@/components/ui/page-skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true">
      <PageTitle>Laporan &amp; Analitik</PageTitle>
      <div className="space-y-4">
        <ToolbarSkeleton />
        <StatCardsSkeleton variant="compact" />
        <ChartBlockSkeleton />
        <MiniCardsSkeleton />
      </div>
    </DashboardPage>
  )
}

import { DashboardPage } from "@/components/ui/dashboard-page"
import { TableSkeleton } from "@/components/ui/page-skeleton"

export default function Loading() {
  return (
    <DashboardPage>
      <TableSkeleton columns={7} rows={6} titleText="Kelola Meja" />
    </DashboardPage>
  )
}

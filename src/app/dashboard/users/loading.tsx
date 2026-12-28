import { DashboardPage } from "@/components/ui/dashboard-page"
import { TableSkeleton } from "@/components/ui/page-skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true">
      <TableSkeleton columns={6} rows={6} titleText="Kelola Akun" />
    </DashboardPage>
  )
}

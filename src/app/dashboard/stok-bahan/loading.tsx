import { DashboardPage } from "@/components/ui/dashboard-page"
import { TableSkeleton } from "@/components/ui/page-skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true" size="wide">
      <TableSkeleton columns={8} rows={6} titleText="Stok Bahan" />
    </DashboardPage>
  )
}

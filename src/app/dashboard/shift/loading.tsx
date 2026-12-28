import { DashboardPage } from "@/components/ui/dashboard-page"
import { CardGridSkeleton } from "@/components/ui/page-skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true">
      <CardGridSkeleton
        cards={2}
        cardHeight="h-40"
        gridClassName="grid grid-cols-1 gap-3 md:grid-cols-2"
        cardClassName="rounded-lg"
        titleText="Shift"
      />
    </DashboardPage>
  )
}

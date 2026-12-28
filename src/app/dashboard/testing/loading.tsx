import { DashboardPage } from "@/components/ui/dashboard-page"
import {
  CardGridSkeleton,
  PageTitle,
} from "@/components/ui/page-skeleton"

export default function Loading() {
  return (
    <DashboardPage data-skeleton-page="true">
      <PageTitle>Whitebox Testing</PageTitle>
      <CardGridSkeleton
        title={false}
        cards={5}
        cardHeight="h-20"
        gridClassName="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      />
      <CardGridSkeleton
        title={false}
        cards={4}
        cardHeight="h-32"
        gridClassName="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      />
    </DashboardPage>
  )
}

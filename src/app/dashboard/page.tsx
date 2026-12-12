import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getDashboardStats, getDashboardCharts, autoCancelStaleUnpaid } from "@/app/actions/dashboard"
import { StatGrid } from "@/components/dashboard/StatGrid"
import { DashboardCharts } from "@/components/dashboard/DashboardCharts"
import { DashboardRealtimeRefresh } from "@/components/dashboard/DashboardRealtimeRefresh"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { Reveal } from "@/components/motion/reveal"

export default async function DashboardHome() {
  const session = await auth()

  if (!session) {
    redirect("/login")
  }

  const role = session.user.role

  try {
    const { cancelled } = await autoCancelStaleUnpaid()
    if (cancelled > 0) {
      console.log(`Auto-cancelled ${cancelled} stale unpaid orders`)
    }
  } catch {}

  const [statsResult, chartsResult] = await Promise.allSettled([
    getDashboardStats(),
    getDashboardCharts(),
  ])

  const stats = statsResult.status === "fulfilled"
    ? statsResult.value
    : {
        pesananHariIni: 0,
        totalPendapatan: 0,
        mejaKosong: 0,
        mejaTerpakai: 0,
        pesananMenunggu: 0,
        pesananDiproses: 0,
        itemTerjual: 0,
        showMeja: true,
        showPesananDiproses: true,
      }

  const charts: Record<string, unknown> = chartsResult.status === "fulfilled"
    ? chartsResult.value
    : {}

  const roleLabel =
    role === "owner"
      ? "Owner"
      : role === "cashier"
        ? "Kasir"
        : role === "kitchen"
          ? "Kitchen"
          : role === "gudang"
            ? "Gudang"
            : "Waiter"

  return (
    <DashboardPage>
      <DashboardPageHeader
        title={`Dashboard ${roleLabel}`}
        description="Ringkasan operasional hari ini."
      />
      <StatGrid stats={stats} role={role} />
      <Reveal y={10} delay={0.08}>
        <DashboardCharts charts={charts} />
      </Reveal>
      <DashboardRealtimeRefresh />
    </DashboardPage>
  )
}

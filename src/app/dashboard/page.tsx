import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getDashboardStats, getDashboardCharts, autoCancelStaleUnpaid } from "@/app/actions/dashboard"
import { StatGrid } from "@/components/dashboard/StatGrid"
import { DashboardCharts } from "@/components/dashboard/DashboardCharts"
import { DashboardRealtimeRefresh } from "@/components/dashboard/DashboardRealtimeRefresh"

export default async function DashboardPage() {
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

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6 capitalize">
        Dashboard {role === 'owner' ? 'Owner' : role === 'cashier' ? 'Kasir' : role === 'kitchen' ? 'Kitchen' : role === 'gudang' ? 'Gudang' : 'Waiter'}
      </h1>
      <StatGrid stats={stats} role={role} />
      <DashboardCharts charts={charts} />
      <DashboardRealtimeRefresh />
    </div>
  )
}

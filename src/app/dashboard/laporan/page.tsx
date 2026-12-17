"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { LaporanClient } from "@/components/dashboard/LaporanClient"
import { useUserRole } from "@/lib/user-context"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"

export default function LaporanPage() {
  const role = useUserRole()
  const router = useRouter()

  useEffect(() => {
    if (role && role !== "owner") {
      router.replace("/dashboard")
    }
  }, [role, router])

  return (
    <DashboardPage>
      <DashboardPageHeader
        title="Laporan & Analitik"
        description="Pantau performa penjualan dan operasional."
      />
      <LaporanClient />
    </DashboardPage>
  )
}
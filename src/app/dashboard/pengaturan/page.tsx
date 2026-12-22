import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getJamOperasional, getPengaturan } from "@/app/actions/pengaturan"
import { formatJam } from "@/lib/jadwal"
import type { RoleUser } from "@/types"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { PengaturanForm } from "./pengaturan-form"

export default async function PengaturanPage() {
  const session = await auth()
  const role = session?.user?.role as RoleUser | undefined

  if (!session || role !== "owner") {
    redirect("/login")
  }

  const [expiryJamRaw, jam] = await Promise.all([
    getPengaturan("reservasi_expiry_jam"),
    getJamOperasional(),
  ])
  const expiryJam = expiryJamRaw ?? "3"

  return (
    <DashboardPage>
      <DashboardPageHeader
        title="Pengaturan"
        description="Atur parameter operasional sistem."
      />
      <PengaturanForm
        expiryJam={expiryJam}
        jamBuka={formatJam(jam.buka)}
        jamTutup={formatJam(jam.tutup)}
        istirahatMulai={formatJam(jam.istirahatMulai)}
        istirahatSelesai={formatJam(jam.istirahatSelesai)}
      />
    </DashboardPage>
  )
}

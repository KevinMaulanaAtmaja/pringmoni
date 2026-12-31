import { notFound } from "next/navigation"
import { canAccessSpeech, getHasilSpeech } from "@/app/actions/speech"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { UKURAN_HALAMAN } from "@/lib/paginasi"
import { SpeechTable } from "./speech-table"

export default async function SpeechDeveloperPage() {
  const allowed = await canAccessSpeech()
  if (!allowed) notFound()

  const result = await getHasilSpeech(200, { halaman: 1, ukuran: UKURAN_HALAMAN })
  const items = "error" in result ? [] : result.data
  const total = "error" in result ? 0 : (result.total ?? items.length)

  return (
    <DashboardPage size="wide">
      <DashboardPageHeader
        title="Transkrip Speech"
        description="Halaman internal developer untuk mengevaluasi hasil transkrip voice order."
      />
      <SpeechTable initial={items} initialTotal={total} />
    </DashboardPage>
  )
}

import { notFound } from "next/navigation"
import { canAccessSpeech, getHasilSpeech } from "@/app/actions/speech"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export default async function SpeechDeveloperPage() {
  const allowed = await canAccessSpeech()
  if (!allowed) notFound()

  const result = await getHasilSpeech(200)
  const items = result.data

  return (
    <DashboardPage size="wide">
      <DashboardPageHeader
        title="Transkrip Speech"
        description="Halaman internal developer untuk mengevaluasi hasil transkrip voice order."
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Fitur</TableHead>
                <TableHead>Sumber</TableHead>
                <TableHead>Token</TableHead>
                <TableHead>Kata</TableHead>
                <TableHead>Transkrip</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Belum ada transkrip tersimpan.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap">{new Date(item.createdAt).toLocaleString("id-ID")}</TableCell>
                    <TableCell>{item.fitur}</TableCell>
                    <TableCell>{item.sumber}</TableCell>
                    <TableCell className="max-w-[180px] truncate">{item.tokenMeja ?? "-"}</TableCell>
                    <TableCell>{item.panjangKata}</TableCell>
                    <TableCell className="min-w-[320px] whitespace-pre-wrap">{item.transkrip}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardPage>
  )
}

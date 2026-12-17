import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CountUp } from "@/components/motion/count-up"
import { LucideIcon } from "lucide-react"

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
}

export function StatCard({ title, value, icon: Icon }: StatCardProps) {
  const numeric = typeof value === "number" ? value : null
  const rupiah =
    typeof value === "string" ? value.match(/^Rp\s*([\d.]+)$/) : null
  const rupiahValue = rupiah ? Number(rupiah[1].replace(/\./g, "")) : null

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold tabular-nums">
          {numeric !== null ? (
            <CountUp value={numeric} />
          ) : rupiahValue !== null ? (
            <CountUp value={rupiahValue} prefix="Rp " />
          ) : (
            value
          )}
        </p>
      </CardContent>
    </Card>
  )
}

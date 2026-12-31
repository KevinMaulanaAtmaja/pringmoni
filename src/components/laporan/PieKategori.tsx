"use client"

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts"
import type { KategoriAnalisis } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

const COLORS = ["#4f7a5a", "#7a9a84", "#a8bfae", "#5f6f64", "#d3ddd6"]

interface PieTooltipPayload {
  name: string
  value: number
  payload: { terjual: number }
}

function PieTooltip({ active, payload }: { active?: boolean; payload?: PieTooltipPayload[] }) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <p className="font-medium">{d.name}</p>
      <p className="text-muted-foreground">{d.payload.terjual} terjual</p>
      <p className="text-muted-foreground">Rp {d.value.toLocaleString("id-ID")}</p>
    </div>
  )
}

export function PieKategori({ data, loading }: { data: KategoriAnalisis[]; loading: boolean }) {
  if (loading) {
    return (
      <Card>
        <CardContent className="pt-5">
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!data.length) {
    return (
      <Card className="h-full">
        <CardContent className="pt-5">
          <p className="py-12 text-center text-sm text-muted-foreground">Belum ada data kategori.</p>
        </CardContent>
      </Card>
    )
  }

  const chartData = data.map(d => ({
    name: d.namaKategori,
    value: d.totalPendapatan,
    terjual: d.totalTerjual,
  }))

  const totalPendapatan = data.reduce((s, d) => s + d.totalPendapatan, 0)

  return (
    <Card className="h-full">
      <CardContent className="pt-5">
        <h3 className="text-sm font-medium text-foreground">Kategori menu</h3>
        <p className="mt-1 text-xs text-muted-foreground">Porsi pendapatan per kategori</p>
        <div className="mt-4 flex flex-col items-center">
          <div className="h-44 w-44" style={{ minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={72}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                >
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 w-full space-y-2">
            {data.map((item, i) => (
              <div key={item.namaKategori} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}
                  />
                  <span className="truncate text-muted-foreground">{item.namaKategori}</span>
                </div>
                <span className="ml-2 font-medium text-foreground tabular-nums">{item.persentase}%</span>
              </div>
            ))}
          </div>
          <div className="mt-4 w-full border-t pt-3 text-center">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-sm font-medium text-foreground">Rp {totalPendapatan.toLocaleString("id-ID")}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

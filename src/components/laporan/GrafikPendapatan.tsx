"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"
import type { GrafikPoint } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

function formatRupiah(v: number) {
  if (v >= 1000000) return `Rp${(v / 1000000).toFixed(1)}jt`
  if (v >= 1000) return `Rp${(v / 1000).toFixed(0)}rb`
  return `Rp${v}`
}

interface TooltipPayload {
  payload: GrafikPoint
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null
  const data = payload[0].payload
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <p className="mb-1 font-medium">{label}</p>
      <p className="text-muted-foreground">Pendapatan: Rp {data.pendapatan.toLocaleString("id-ID")}</p>
      <p className="text-muted-foreground">Pesanan: {data.pesanan}</p>
    </div>
  )
}

export function GrafikPendapatan({ data, loading }: { data: GrafikPoint[]; loading: boolean }) {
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
      <Card>
        <CardContent className="pt-5">
          <p className="py-10 text-center text-sm text-muted-foreground">Belum ada data grafik.</p>
        </CardContent>
      </Card>
    )
  }

  const maxPendapatan = Math.max(...data.map(d => d.pendapatan), 1)
  const barSize = Math.max(8, Math.min(40, 400 / data.length))
  const highestTick = Math.ceil(maxPendapatan / 50000) * 50000
  const ticks: number[] = []
  for (let v = 0; v <= highestTick + 50000; v += 50000) ticks.push(v)

  return (
    <Card>
      <CardContent className="pt-5">
        <h3 className="text-sm font-medium text-foreground">Tren pendapatan</h3>
        <p className="mt-1 text-xs text-muted-foreground">Pendapatan per periode</p>
        <div className="mt-4 h-64" style={{ minWidth: 0, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <BarChart data={data} margin={{ top: 4, right: 8, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
                interval={data.length <= 31 ? 0 : "preserveStartEnd"}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatRupiah}
                domain={[0, highestTick + 50000]}
                ticks={ticks}
                width={56}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="pendapatan" radius={[4, 4, 0, 0]} barSize={barSize} activeBar={{ fill: "#3f6349" }}>
                {data.map((entry, index) => (
                  <Cell
                    key={index}
                    fill={entry.pendapatan === maxPendapatan ? "#4f7a5a" : "#c8d8cc"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

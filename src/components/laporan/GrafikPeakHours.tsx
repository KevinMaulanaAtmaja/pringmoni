"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"
import type { GrafikPoint } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2, Clock } from "lucide-react"

interface TooltipPayload {
  payload: GrafikPoint
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null
  const data = payload[0].payload
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <p className="mb-1 font-medium">{label}</p>
      <p className="text-muted-foreground">Pesanan: {data.pesanan}</p>
      <p className="text-muted-foreground">Pendapatan: Rp {data.pendapatan.toLocaleString("id-ID")}</p>
    </div>
  )
}

function calcTicks(maxVal: number): { ticks: number[]; domainMax: number } {
  let step: number
  if (maxVal <= 10) step = 2
  else if (maxVal <= 30) step = 5
  else if (maxVal <= 60) step = 10
  else if (maxVal <= 150) step = 20
  else if (maxVal <= 300) step = 50
  else step = 100

  const maxTick = Math.ceil(maxVal / step) * step
  const domainMax = maxTick + step
  const ticks: number[] = []
  for (let v = 0; v <= domainMax; v += step) ticks.push(v)
  return { ticks, domainMax }
}

export function GrafikPeakHours({ data, loading }: { data: GrafikPoint[]; loading: boolean }) {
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

  if (!data.length) return null

  const maxPesanan = Math.max(...data.map(d => d.pesanan), 1)
  const jamSibuk = data.reduce((a, b) => (a.pesanan > b.pesanan ? a : b))
  const { ticks, domainMax } = calcTicks(maxPesanan)

  return (
    <Card>
      <CardContent className="pt-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-foreground">Jam sibuk</h3>
            <p className="mt-1 text-xs text-muted-foreground">Jumlah pesanan per jam</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>Puncak {jamSibuk.label} · {jamSibuk.pesanan} pesanan</span>
          </div>
        </div>
        <div className="h-64" style={{ minWidth: 0, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <BarChart data={data} margin={{ top: 4, right: 8, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
                interval={2}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}`}
                domain={[0, domainMax]}
                ticks={ticks}
                width={28}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="pesanan" radius={[4, 4, 0, 0]} barSize={12} activeBar={{ fill: "#3f6349" }}>
                {data.map((entry) => (
                  <Cell key={entry.label} fill={entry.pesanan === maxPesanan ? "#4f7a5a" : "#c8d8cc"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

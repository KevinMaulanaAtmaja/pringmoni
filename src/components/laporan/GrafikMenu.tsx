"use client"

import { useState } from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"
import type { MenuTerlaris } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

const WARNA_UTAMA = "#4f7a5a"
const WARNA_LAIN = "#c8d8cc"

export function GrafikMenu({ data, loading }: { data: MenuTerlaris[]; loading: boolean }) {
  const [aktif, setAktif] = useState<number | null>(null)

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
          <p className="py-10 text-center text-sm text-muted-foreground">Belum ada data menu terjual.</p>
        </CardContent>
      </Card>
    )
  }

  const top10 = data.slice(0, 10)
  const maxTerjual = Math.max(...top10.map(d => d.totalTerjual), 1)

  const chartData = top10.map(d => ({
    ...d,
    namaPendek: d.namaMenu.length > 34 ? d.namaMenu.slice(0, 32) + ".." : d.namaMenu,
  })).reverse()

  const dipilih = aktif != null ? chartData[aktif] : undefined

  return (
    <Card>
      <CardContent className="pt-5">
        <h3 className="text-sm font-medium text-foreground">Menu terlaris</h3>
        <p className="mt-1 text-xs text-muted-foreground">Top {Math.min(10, data.length)} menu berdasarkan jumlah terjual</p>
        <div className="mt-3 flex min-h-10 items-center text-xs">
          {dipilih ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-muted-foreground">
              <span className="max-w-full truncate font-medium text-foreground">{dipilih.namaMenu}</span>
              <span className="tabular-nums">{dipilih.totalTerjual} terjual</span>
              <span className="tabular-nums">Rp {dipilih.totalPendapatan.toLocaleString("id-ID")}</span>
            </div>
          ) : (
            <span className="text-muted-foreground">Arahkan kursor ke bar untuk detail</span>
          )}
        </div>
        <div className="mt-2 h-72" style={{ minWidth: 0, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              onMouseMove={(state) => {
                const idx = state.activeTooltipIndex
                setAktif(idx == null ? null : Number(idx))
              }}
              onMouseLeave={() => setAktif(null)}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="namaPendek"
                tick={{ fontSize: 11, fill: "var(--foreground)" }}
                axisLine={false}
                tickLine={false}
                width={200}
              />
              <Tooltip content={() => null} cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="totalTerjual" radius={[0, 4, 4, 0]} barSize={18} activeBar={{ fill: "#3f6349" }}>
                {chartData.map((entry) => (
                  <Cell key={entry.namaMenu} fill={entry.totalTerjual === maxTerjual ? WARNA_UTAMA : WARNA_LAIN} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

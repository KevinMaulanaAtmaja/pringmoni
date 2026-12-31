"use client"

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts"
import { Banknote, CreditCard, QrCode } from "lucide-react"

const COLORS = {
  tunai: "#4f7a5a",
  qris: "#7a9a84",
  transfer: "#a8bfae",
}

interface PieMetodeProps {
  tunai: number
  qris: number
  transfer: number
}

function formatRupiah(v: number) {
  if (v >= 1000000) return `Rp${(v / 1000000).toFixed(1)}jt`
  if (v >= 1000) return `Rp${(v / 1000).toFixed(0)}rb`
  return `Rp${v}`
}

interface PieTooltipPayload {
  name: string
  value: number
}

function PieTooltip({ active, payload }: { active?: boolean; payload?: PieTooltipPayload[] }) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <p className="font-medium">{d.name}</p>
      <p className="text-muted-foreground">Rp {d.value.toLocaleString("id-ID")}</p>
    </div>
  )
}

export function PieMetode({ tunai, qris, transfer }: PieMetodeProps) {
  const total = tunai + qris + transfer
  if (total === 0) return null

  const data = [
    { name: "Tunai", value: tunai, color: COLORS.tunai },
    { name: "QRIS", value: qris, color: COLORS.qris },
    { name: "Transfer", value: transfer, color: COLORS.transfer },
  ].filter(d => d.value > 0)

  const items = [
    { label: "Tunai", value: tunai, color: COLORS.tunai, icon: Banknote },
    { label: "QRIS", value: qris, color: COLORS.qris, icon: QrCode },
    { label: "Transfer", value: transfer, color: COLORS.transfer, icon: CreditCard },
  ]

  return (
    <div className="flex items-center gap-4">
      <div className="h-24 w-24 shrink-0" style={{ minWidth: 0, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={22}
              outerRadius={38}
              paddingAngle={3}
              dataKey="value"
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<PieTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="grid gap-1.5">
        {items.map(item => {
          const Icon = item.icon
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0
          return (
            <div key={item.label} className="flex items-center gap-2 text-xs">
              <Icon className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="w-14 text-muted-foreground">{item.label}</span>
              <span className="font-medium tabular-nums text-foreground">{pct}%</span>
              <span className="tabular-nums text-muted-foreground">{formatRupiah(item.value)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

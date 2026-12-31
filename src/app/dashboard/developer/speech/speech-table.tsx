"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { NavigasiHalaman } from "@/components/ui/navigasi-halaman"
import { getHasilSpeech } from "@/app/actions/speech"
import { UKURAN_HALAMAN } from "@/lib/paginasi"

type Item = {
  id: number
  transkrip: string
  sumber: string
  fitur: string
  tokenMeja: string | null
  panjangKata: number
  createdAt: string
}

export function SpeechTable({ initial, initialTotal }: { initial: Item[]; initialTotal: number }) {
  const [items, setItems] = useState<Item[]>(initial)
  const [halaman, setHalaman] = useState(1)
  const [loading, setLoading] = useState(false)
  const [totalHal, setTotalHal] = useState(Math.max(1, Math.ceil(initialTotal / UKURAN_HALAMAN)))

  async function muat(nomor: number) {
    if (loading) return
    setLoading(true)
    try {
      const result = await getHasilSpeech(200, { halaman: nomor, ukuran: UKURAN_HALAMAN })
      if (!("error" in result)) {
        setItems((result.data as Item[]) ?? [])
        setHalaman(nomor)
        setTotalHal(Math.max(1, Math.ceil((result.total ?? 0) / UKURAN_HALAMAN)))
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setItems(initial)
    setHalaman(1)
    setTotalHal(Math.max(1, Math.ceil(initialTotal / UKURAN_HALAMAN)))
  }, [initial, initialTotal])

  return (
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
        <div className="p-3">
          <NavigasiHalaman halaman={halaman} totalHalaman={totalHal} loading={loading} onPindah={muat} />
        </div>
      </CardContent>
    </Card>
  )
}

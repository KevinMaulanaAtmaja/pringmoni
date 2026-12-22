"use client"

import { useState, useTransition } from "react"

import { updateExpiryJam, updateJamOperasional } from "@/app/actions/pengaturan"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface PengaturanFormProps {
  expiryJam: string
  jamBuka: string
  jamTutup: string
  istirahatMulai: string
  istirahatSelesai: string
}

type Pesan = { type: "success" | "error"; text: string }

export function PengaturanForm({
  expiryJam,
  jamBuka,
  jamTutup,
  istirahatMulai,
  istirahatSelesai,
}: PengaturanFormProps) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<Pesan | null>(null)
  const [jamMessage, setJamMessage] = useState<Pesan | null>(null)

  function handleSubmit(formData: FormData) {
    setMessage(null)
    startTransition(async () => {
      const result = await updateExpiryJam(formData)
      if (result && "error" in result && result.error) {
        setMessage({ type: "error", text: result.error })
        return
      }
      setMessage({ type: "success", text: "Pengaturan berhasil disimpan." })
    })
  }

  function handleJamSubmit(formData: FormData) {
    setJamMessage(null)
    startTransition(async () => {
      const result = await updateJamOperasional(formData)
      if (result && "error" in result && result.error) {
        setJamMessage({ type: "error", text: result.error })
        return
      }
      setJamMessage({ type: "success", text: "Jam operasional berhasil disimpan." })
    })
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle>Reservasi</CardTitle>
          <CardDescription>
            Batas waktu konfirmasi reservasi setelah jam kedatangan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="expiryJam">Batas konfirmasi (jam)</Label>
              <Input
                id="expiryJam"
                name="expiryJam"
                type="number"
                min={1}
                max={48}
                defaultValue={expiryJam}
                className="max-w-32"
                required
              />
              <p className="text-sm text-muted-foreground">
                Masukkan 1-48 jam. Default 3 jam setelah waktu kedatangan.
              </p>
            </div>

            {message && (
              <p
                className={
                  message.type === "success"
                    ? "text-sm text-primary"
                    : "text-sm text-destructive"
                }
              >
                {message.text}
              </p>
            )}

            <Button type="submit" disabled={pending}>
              {pending ? "Menyimpan..." : "Simpan"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Jam Operasional</CardTitle>
          <CardDescription>
            Mengatur jam reservasi, batas konfirmasi, dan jam istirahat meja.
            Order dine-in tetap bisa dibuat di luar jam ini.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleJamSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="jamBuka">Jam buka</Label>
                <Input
                  id="jamBuka"
                  name="jamBuka"
                  type="time"
                  defaultValue={jamBuka}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jamTutup">Jam tutup</Label>
                <Input
                  id="jamTutup"
                  name="jamTutup"
                  type="time"
                  defaultValue={jamTutup}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="istirahatMulai">Istirahat mulai</Label>
                <Input
                  id="istirahatMulai"
                  name="istirahatMulai"
                  type="time"
                  defaultValue={istirahatMulai}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="istirahatSelesai">Istirahat selesai</Label>
                <Input
                  id="istirahatSelesai"
                  name="istirahatSelesai"
                  type="time"
                  defaultValue={istirahatSelesai}
                  required
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Saat jam istirahat, meja tanpa reservasi/pesanan aktif dikosongkan otomatis.
            </p>

            {jamMessage && (
              <p
                className={
                  jamMessage.type === "success"
                    ? "text-sm text-primary"
                    : "text-sm text-destructive"
                }
              >
                {jamMessage.text}
              </p>
            )}

            <Button type="submit" disabled={pending}>
              {pending ? "Menyimpan..." : "Simpan Jam"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

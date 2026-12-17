"use client"

import { useState, useTransition } from "react"

import { updateExpiryJam } from "@/app/actions/pengaturan"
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
}

export function PengaturanForm({ expiryJam }: PengaturanFormProps) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  )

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

  return (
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
  )
}

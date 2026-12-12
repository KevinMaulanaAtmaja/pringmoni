"use client"

import { useActionState, useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { loginAction } from "@/app/actions/login"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Eye, EyeOff, ShieldAlert, UtensilsCrossed } from "lucide-react"

const initialState = {
  error: "",
  success: false,
  perluKonfirmasi: false,
  info: "",
}

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(loginAction, initialState)
  const [, startTransition] = useTransition()
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [sesiDiambilAlih, setSesiDiambilAlih] = useState(false)
  const [batalAlih, setBatalAlih] = useState(false)
  const konfirmasiAlih = state.perluKonfirmasi && !batalAlih
  const router = useRouter()

  useEffect(() => {
    if (state.success) {
      router.push("/dashboard")
      router.refresh()
    }
  }, [state.success, router])

  function ambilAlihSekarang() {
    const data = new FormData()
    data.set("username", username)
    data.set("password", password)
    data.set("takeover", "1")
    setBatalAlih(true)
    startTransition(() => formAction(data))
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("takenOver") !== "1") return
    const timer = setTimeout(() => setSesiDiambilAlih(true), 0)
    window.history.replaceState(null, "", "/login")
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-5xl items-center">
        <div className="grid w-full overflow-hidden rounded-2xl border bg-card ring-1 ring-foreground/5 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="hidden flex-col justify-between border-r bg-muted/30 p-10 lg:flex">
            <Reveal y={10}>
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground ring-1 ring-primary/20">
                    <UtensilsCrossed className="size-5" />
                  </div>
                  <div>
                    <p className="font-heading text-lg font-semibold text-foreground">Pringmoni</p>
                    <p className="text-sm text-muted-foreground">Resto POS & Monitoring</p>
                  </div>
                </div>
                <div className="max-w-md space-y-3">
                  <p className="font-heading text-3xl font-semibold leading-tight text-foreground">
                    Kelola operasional restoran dengan rapi.
                  </p>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Satu tempat untuk pesanan, kasir, menu, meja, dan laporan harian.
                  </p>
                </div>
              </div>
            </Reveal>
            <p className="text-xs text-muted-foreground">Akses internal staf Restoran Pringsewu.</p>
          </div>

          <div className="flex items-center p-6 sm:p-10">
            <Reveal className="w-full" y={12}>
              <div className="mx-auto w-full max-w-md space-y-6">
                <div className="space-y-2 lg:hidden">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground ring-1 ring-primary/20">
                      <UtensilsCrossed className="size-5" />
                    </div>
                    <div>
                      <p className="font-heading text-base font-semibold text-foreground">Pringmoni</p>
                      <p className="text-xs text-muted-foreground">Resto POS & Monitoring</p>
                    </div>
                  </div>
                </div>

                <Card className="border-0 bg-transparent py-0 shadow-none ring-0">
                  <CardHeader className="space-y-1 px-0 pb-2">
                    <CardTitle className="font-heading text-2xl font-semibold text-foreground">Masuk</CardTitle>
                    <CardDescription>Gunakan akun staf untuk melanjutkan.</CardDescription>
                  </CardHeader>
                  <CardContent className="px-0 pt-2">
                    <form
                      action={formAction}
                      onSubmit={() => setBatalAlih(false)}
                      className="space-y-4"
                    >
                      {state?.error && !state.success && (
                        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
                          {state.error}
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="username">Username / Email</Label>
                        <Input
                          id="username"
                          name="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="nama@contoh.com"
                          autoComplete="username"
                          required
                          className="h-11"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="password">Password</Label>
                        <div className="relative">
                          <Input
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Masukkan password"
                            autoComplete="current-password"
                            required
                            className="h-11 pr-11"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-3 flex items-center text-muted-foreground transition-colors hover:text-foreground"
                            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                          >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <Link href="/reset-password" className="text-sm font-medium text-primary hover:text-primary/80">
                          Lupa password?
                        </Link>
                      </div>

                      <Button type="submit" disabled={isPending} className="h-11 w-full">
                        {isPending ? "Memproses..." : "Masuk"}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            </Reveal>
          </div>
        </div>
      </div>

      <Dialog open={konfirmasiAlih} onOpenChange={(open) => !open && setBatalAlih(true)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <ShieldAlert className="size-5 text-amber-600" />
              Ambil alih sesi?
            </DialogTitle>
            <DialogDescription>{state.info}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setBatalAlih(true)}>
              Batal
            </Button>
            <Button className="flex-1" disabled={isPending} onClick={ambilAlihSekarang}>
              {isPending ? "Memproses..." : "Ya, ambil alih"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sesiDiambilAlih} onOpenChange={setSesiDiambilAlih}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <ShieldAlert className="size-5 text-amber-600" />
              Sesi diambil alih
            </DialogTitle>
            <DialogDescription>
              Akun ini baru saja dipakai login di perangkat lain, sehingga sesi Anda di perangkat ini telah berakhir. Silakan login kembali.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button className="w-full" onClick={() => setSesiDiambilAlih(false)}>
              Mengerti
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

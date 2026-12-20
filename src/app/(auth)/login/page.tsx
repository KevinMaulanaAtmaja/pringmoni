"use client"

import { useActionState, useEffect, useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { loginAction } from "@/app/actions/login"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Eye, EyeOff, ShieldAlert } from "lucide-react"
import { useOptionalGlobalLoading } from "@/components/layout/loading-context"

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
  const loading = useOptionalGlobalLoading()
  const router = useRouter()

  useEffect(() => {
    if (state.success) {
      loading?.show("Memasuki dashboard...")
      router.push("/dashboard")
      router.refresh()
    }
  }, [state.success, router, loading])

  useEffect(() => {
    if (!isPending && state.error) {
      loading?.hide()
    }
  }, [isPending, state.error, loading])

  function ambilAlihSekarang() {
    const data = new FormData()
    data.set("username", username)
    data.set("password", password)
    data.set("takeover", "1")
    setBatalAlih(true)
    loading?.show("Mengambil alih sesi...")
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border bg-background lg:grid-cols-2">
        <div className="hidden flex-col justify-between border-r p-10 lg:flex">
          <div className="max-w-sm space-y-3">
            <p className="font-heading text-2xl font-semibold leading-tight text-foreground">
              Kelola operasional restoran dengan rapi.
            </p>
            <p className="text-sm leading-6 text-muted-foreground">
              Satu tempat untuk pesanan, kasir, menu, meja, dan laporan harian.
            </p>
            <div className="hidden pt-2 lg:block">
              <Image
                priority
                src="/logo-pringmoni.png"
                alt="Logo PringMoni"
                width={730}
                height={204}
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Akses internal staf Restoran Pringsewu.</p>
        </div>

        <div className="flex items-center p-6 sm:p-10">
          <Reveal className="w-full" y={12}>
            <div className="mx-auto w-full max-w-sm space-y-6">
              <div className="flex justify-center lg:hidden">
                <Image
                  priority
                  src="/logo-pringmoni.png"
                  alt="Logo PringMoni"
                  width={730}
                  height={204}
                  className="h-auto w-full max-w-xs object-contain"
                />
              </div>

              <div className="space-y-1 text-center">
                <h1 className="font-heading text-xl font-semibold text-foreground">Masuk</h1>
                <p className="text-sm text-muted-foreground">Gunakan akun staf untuk melanjutkan.</p>
              </div>

              <form
                action={formAction}
                onSubmit={() => {
                  setBatalAlih(false)
                  loading?.show("Memeriksa akun...")
                }}
                className="space-y-3"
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
                    className="h-10"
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
                      className="h-10 pr-11"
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

                <div className="flex justify-end">
                  <Link href="/reset-password" className="text-sm font-medium text-primary hover:text-primary/80">
                    Lupa password?
                  </Link>
                </div>

                <Button type="submit" disabled={isPending} className="h-10 w-full">
                  {isPending ? "Memproses..." : "Masuk"}
                </Button>
              </form>
            </div>
          </Reveal>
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

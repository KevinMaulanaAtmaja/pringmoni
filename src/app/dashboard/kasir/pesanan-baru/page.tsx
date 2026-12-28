"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { DashboardPage, DashboardPageHeader } from "@/components/ui/dashboard-page"
import { PopIn } from "@/components/motion/pop-in"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Search, Plus, Minus, Trash2, ShoppingCart, Check, ImageIcon, Banknote, CreditCard, ChevronDown } from "lucide-react"
import { getMenus, getKategoriMenus } from "@/app/actions/menu"
import { getMeja, type MejaResult } from "@/app/actions/meja"
import { createPesanan } from "@/app/actions/pesanan"
import type { KategoriMenu } from "@prisma/client"

type KategoriMenuState = Omit<KategoriMenu, 'createdAt' | 'updatedAt' | 'deletedAt' | 'cetakCopyMinuman'> & {
  createdAt: Date | string
  updatedAt?: Date | string | null
  deletedAt: Date | string | null
  cetakCopyMinuman?: boolean
}
import type { MenuWithKategori } from "@/app/actions/menu"

interface CartItem {
  menuId: number
  namaMenu: string
  harga: number
  jumlah: number
  catatan: string
}

export default function PesananBaruPage() {
  const router = useRouter()
  const [menus, setMenus] = useState<MenuWithKategori[]>([])
  const [kategoris, setKategoris] = useState<KategoriMenuState[]>([])
  const [mejas, setMejas] = useState<MejaResult[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [activeKategori, setActiveKategori] = useState<number | "all">("all")
  const [cart, setCart] = useState<CartItem[]>([])
  const [selectedMejaId, setSelectedMejaId] = useState<string>("")
  const [namaPelanggan, setNamaPelanggan] = useState("")
  const [metodePembayaran, setMetodePembayaran] = useState<string>("")
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [successMsg, setSuccessMsg] = useState("")
  const [visibleCount, setVisibleCount] = useState(8)

  useEffect(() => {
    Promise.all([
      getMenus(),
      getKategoriMenus(),
      getMeja(),
    ]).then(([menusData, kategorisData, mejaData]) => {
      setMenus(menusData)
      setKategoris(kategorisData)
      setMejas(
        Array.isArray(mejaData)
          ? mejaData.filter((m) => m.statusMeja === "kosong")
          : []
      )
    }).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    setVisibleCount(8)
  }, [activeKategori, search])

  const filteredMenus = useMemo(() => {
    let result = menus
    if (activeKategori !== "all") {
      result = result.filter((m) => m.kategoriId === activeKategori)
    }
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (m) =>
          m.namaMenu.toLowerCase().includes(q) ||
          (m.deskripsi?.toLowerCase() || "").includes(q)
      )
    }
    return result.filter((m) => m.statusMenu === "tersedia")
  }, [menus, activeKategori, search])

  const totalItems = cart.reduce((sum, item) => sum + item.jumlah, 0)
  const totalHarga = cart.reduce((sum, item) => sum + item.harga * item.jumlah, 0)

  function tambahKeCart(menu: MenuWithKategori) {
    setCart((prev) => {
      const exist = prev.find((item) => item.menuId === menu.id)
      return exist
        ? prev.map((item) =>
            item.menuId === menu.id
              ? { ...item, jumlah: item.jumlah + 1 }
              : item
          )
        : [
            ...prev,
            {
              menuId: menu.id,
              namaMenu: menu.namaMenu,
              harga: Number(menu.harga),
              jumlah: 1,
              catatan: "",
            },
          ]
    })
    setSuccessMsg(`+1 ${menu.namaMenu} ditambahkan`)
    setSuccess(true)
    setTimeout(() => setSuccess(false), 1500)
  }

  function updateJumlah(menuId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.menuId === menuId
            ? { ...item, jumlah: Math.max(0, item.jumlah + delta) }
            : item
        )
        .filter((item) => item.jumlah > 0)
    )
  }

  function updateCatatan(menuId: number, catatan: string) {
    setCart((prev) =>
      prev.map((item) =>
        item.menuId === menuId ? { ...item, catatan } : item
      )
    )
  }

  function hapusDariCart(menuId: number) {
    setCart((prev) => prev.filter((item) => item.menuId !== menuId))
  }

  async function handleSubmit() {
    if (!selectedMejaId) {
      alert("Pilih meja terlebih dahulu")
      return
    }
    if (cart.length === 0) {
      alert("Pilih menu terlebih dahulu")
      return
    }
    if (!namaPelanggan.trim()) {
      alert("Nama pelanggan wajib diisi")
      return
    }
    if (!metodePembayaran) {
      alert("Pilih metode pembayaran")
      return
    }

    const meja = mejas.find((m) => m.id === Number(selectedMejaId))
    if (!meja?.tokenMeja) {
      alert("Meja tidak memiliki token")
      return
    }

    setSubmitting(true)
    try {
      const result = await createPesanan({
        tokenMeja: meja.tokenMeja,
        items: cart.map((item) => ({
          menuId: item.menuId,
          jumlah: item.jumlah,
          catatan: item.catatan || null,
        })),
        namaPelanggan: namaPelanggan || null,
        catatan: "Dibuat oleh kasir",
        metodePembayaran,
      })

      if ("error" in result) {
        alert(result.error)
        return
      }

      router.push(`/dashboard/kasir/pesanan-baru/${result.id}`)
    } catch {
      alert("Gagal membuat pesanan")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <DashboardPage className="h-[calc(100vh-4rem)] max-w-none space-y-0">
        <div className="mb-4 shrink-0">
          <DashboardPageHeader title="Buat Pesanan Baru" description="Buat pesanan manual untuk pelanggan." />
        </div>
        <div className="flex gap-2 mb-3 shrink-0">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="flex-1 flex gap-4 min-h-0">
          <div className="flex-1 rounded-2xl border overflow-hidden bg-card">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 p-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="w-96 rounded-2xl border bg-card flex flex-col min-h-0">
            <div className="p-3 border-b">
              <Skeleton className="h-6 w-24" />
            </div>
            <div className="flex-1 p-3 space-y-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
            <div className="border-t p-3">
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        </div>
      </DashboardPage>
    )
  }

  return (
    <DashboardPage className="h-[calc(100vh-4rem)] max-w-none space-y-0">
      <div className="mb-4 shrink-0">
        <DashboardPageHeader title="Buat Pesanan Baru" description="Buat pesanan manual untuk pelanggan." />
      </div>

      {success && (
        <PopIn className="fixed top-20 right-8 z-50 flex items-center gap-2 rounded-xl border border-primary/20 bg-card px-4 py-2.5 text-sm text-foreground shadow-lg ring-1 ring-foreground/5">
          <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Check size={14} />
          </span>
          {successMsg}
        </PopIn>
      )}

      {/* Nama Pelanggan & Meja */}
      <div className="flex gap-2 mb-3 shrink-0">
        <div className="flex-1 min-w-0">
          <label className="text-sm font-medium mb-1 block">
            Nama Pelanggan <span className="text-destructive">*</span>
          </label>
          <Input
            placeholder="Nama pelanggan"
            value={namaPelanggan}
            onChange={(e) => setNamaPelanggan(e.target.value)}
          />
        </div>
        <div className="w-44 shrink-0">
          <label className="text-sm font-medium mb-1 block">
            Meja <span className="text-destructive">*</span>
          </label>
          <Select value={selectedMejaId} onValueChange={setSelectedMejaId}>
            <SelectTrigger>
              <SelectValue placeholder="Pilih Meja" />
            </SelectTrigger>
            <SelectContent position="popper" align="center">
              {mejas.map((m) => (
                <SelectItem key={m.id} value={String(m.id)}>
                  Meja {m.nomorMeja} ({m.kapasitas} kursi)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex gap-4 min-h-0">
        {/* Left: Menu Panel */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Search & Category */}
          <div className="flex flex-wrap items-center gap-2 mb-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari menu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-[220px] text-sm pl-9"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1">
              <Button
                variant={activeKategori === "all" ? "default" : "outline"}
                size="sm"
                className="h-9 px-4 shrink-0 rounded-full text-sm"
                onClick={() => setActiveKategori("all")}
              >
                Semua
              </Button>
              {kategoris.map((k) => (
                <Button
                  key={k.id}
                  variant={activeKategori === k.id ? "default" : "outline"}
                  size="sm"
                  className="h-9 px-4 shrink-0 rounded-full text-sm"
                  onClick={() => setActiveKategori(k.id)}
                >
                  {k.namaKategori}
                </Button>
              ))}
            </div>
          </div>

          {/* Menu Grid */}
          <div className="flex-1 overflow-y-auto">
            {filteredMenus.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Tidak ada menu ditemukan
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {filteredMenus.slice(0, visibleCount).map((menu) => (
                    <button
                      key={menu.id}
                      onClick={() => tambahKeCart(menu)}
                      className="bg-card rounded-lg border hover:border-primary/50 hover:shadow-sm active:scale-[0.97] transition-all text-left flex flex-col cursor-pointer overflow-hidden group"
                    >
                      <div className="w-full h-14 bg-muted flex items-center justify-center overflow-hidden">
                        {menu.fotoUrl ? (
                          <img
                            src={menu.fotoUrl}
                            alt={menu.namaMenu}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="size-6 text-muted-foreground/50" />
                        )}
                      </div>
                      <div className="p-1.5 flex flex-col flex-1">
                        <span className="font-semibold text-xs leading-tight line-clamp-1 group-hover:text-primary">
                          {menu.namaMenu}
                        </span>
                        <span className="mt-auto pt-0.5 text-xs font-bold text-primary">
                          Rp {Number(menu.harga).toLocaleString()}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
                {visibleCount < filteredMenus.length && (
                  <div className="flex justify-center pt-3 pb-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setVisibleCount((prev) => prev + 8)}
                      className="text-primary hover:text-primary hover:bg-primary/5 gap-1"
                    >
                      <ChevronDown size={18} />
                      Lihat Menu Lainnya ({filteredMenus.length - visibleCount} lainnya)
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Cart Panel */}
        <div className="w-96 bg-card rounded-xl border flex flex-col min-h-0">
          <div className="p-3 border-b shrink-0">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <ShoppingCart size={20} />
              Keranjang
              {totalItems > 0 && (
                <Badge className="ml-auto">{totalItems}</Badge>
              )}
            </div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
            {cart.length === 0 ? (
              <div className="text-center text-muted-foreground py-12 text-sm">
                Belum ada item
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.menuId} className="bg-muted rounded-xl p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{item.namaMenu}</p>
                      <p className="text-sm text-muted-foreground">
                        Rp {item.harga.toLocaleString()}
                      </p>
                    </div>
                    <button
                      onClick={() => hapusDariCart(item.menuId)}
                      className="text-muted-foreground hover:text-destructive p-1 shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0 rounded-lg"
                      onClick={() => updateJumlah(item.menuId, -1)}
                    >
                      <Minus size={14} />
                    </Button>
                    <span className="w-8 text-center font-bold text-sm">
                      {item.jumlah}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0 rounded-lg"
                      onClick={() => updateJumlah(item.menuId, 1)}
                    >
                      <Plus size={14} />
                    </Button>
                    <input
                      placeholder="Catatan..."
                      value={item.catatan}
                      onChange={(e) => updateCatatan(item.menuId, e.target.value)}
                      className="flex-1 min-w-0 h-8 px-3 text-sm bg-card border rounded-lg outline-none focus:border-ring"
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Bottom: Order Info + Submit */}
          <div className="border-t p-3 space-y-2 shrink-0">
            <div>
              <label className="text-sm font-medium mb-2 block">
                Metode Pembayaran <span className="text-destructive">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: "tunai", label: "Tunai", icon: Banknote },
                  { value: "qris", label: "QRIS", icon: CreditCard },
                ].map((m) => {
                  const Icon = m.icon
                  const active = metodePembayaran === m.value
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setMetodePembayaran(m.value)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all text-sm ${
                        active
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                      }`}
                    >
                      <Icon size={22} />
                      <span className="font-medium">{m.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total item</span>
              <span className="font-semibold">{totalItems}</span>
            </div>
            <div className="flex items-center justify-between font-bold text-lg">
              <span>Total</span>
              <span className="text-primary">
                Rp {totalHarga.toLocaleString()}
              </span>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={submitting || cart.length === 0 || !selectedMejaId || !namaPelanggan.trim() || !metodePembayaran}
              className="w-full h-12 text-base font-semibold"
            >
              {submitting ? "Memproses..." : "Buat Pesanan"}
            </Button>
          </div>
        </div>
      </div>
    </DashboardPage>
  )
}

"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PopIn } from "@/components/motion/pop-in";
import { Minus, Plus, ChevronLeft, ChevronRight, Flame, Snowflake, Ban } from "lucide-react";

interface MenuFoto {
  id: number;
  fotoUrl: string;
}

interface Menu {
  id: number;
  namaMenu: string;
  harga: number;
  deskripsi: string | null;
  fotoUrl: string | null;
  menuFoto?: MenuFoto[];
  kategori: string;
  statusMenu: "tersedia" | "habis" | "nonaktif";
  jumlahDipesan?: number;
  /** Kategori punya pilihan panas/dingin → tampilkan pemilih varian */
  pilihanSuhu?: boolean;
  /** Punya >= 1 bahan di resep → stok dilacak otomatis */
  adaResep?: boolean;
  /** Resep lengkap sesuai kategori: Makanan butuh bahan utama + bumbu, lainnya cukup bahan utama */
  resepLengkap?: boolean;
  porsiTersedia?: number;
  bahanPembatas?: string[];
  detailMenu?: string | null;
  tagIds?: number[];
  tags?: { id: number; namaTag: string; slug: string }[];
}

interface MenuCardProps {
  menu: Menu;
  onTambah?: (menu: Menu, jumlah: number, catatan: string | null, varian?: string | null) => void;
  onSuccess: () => void;
  jumlahDipesan?: number;
}

export function MenuCard({ menu, onTambah, onSuccess, jumlahDipesan }: MenuCardProps) {
  const resepLengkap = menu.resepLengkap ?? false;
  const resepTidakSiap = !resepLengkap;
  const adaResep = menu.adaResep ?? false;
  const diKeranjang = Math.max(0, jumlahDipesan ?? 0);
  // `porsiTersedia` adalah stok harian (stokManual) yang sudah dikurangi item
  // di keranjang.
  const porsiTersedia = Math.max(0, (menu.porsiTersedia ?? 0) - diKeranjang);
  const stokHarianHabis = porsiTersedia <= 0;
  const statusHabis = menu.statusMenu !== "tersedia";
  const isDisabled = statusHabis || resepTidakSiap || stokHarianHabis;
  const [jumlah, setJumlah] = useState(1);
  const [catatan, setCatatan] = useState("");
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  // Varian suhu hanya untuk kategori yang mencentang "bisa panas atau dingin".
  // Default: "Dingin" untuk menu berawalan "es", selain itu "Panas".
  const [varianSuhu, setVarianSuhu] = useState<"Panas" | "Dingin">(
    menu.namaMenu.toLowerCase().includes("es") ? "Dingin" : "Panas"
  );
  const punyaPilihanSuhu = menu.pilihanSuhu === true;
  // Jumlah tidak boleh melebihi stok harian yang tersisa, diderivate langsung
  // tanpa efek untuk menjepit nilai.
  const jumlahValid = Math.min(jumlah, Math.max(1, porsiTersedia));

  // Use menuFoto for slider, fallback to fotoUrl
  const allImages = menu.menuFoto && menu.menuFoto.length > 0
    ? menu.menuFoto.map(f => f.fotoUrl)
    : (menu.fotoUrl ? [menu.fotoUrl] : []);
  const hasMultiple = allImages.length > 1;

  const handleReset = () => {
    setJumlah(1);
    setCatatan("");
    setCurrentImageIndex(0);
  };

  const handleImageNav = (direction: 'prev' | 'next') => {
    if (!hasMultiple) return;
    setCurrentImageIndex(prev => 
      direction === 'next' 
        ? (prev + 1) % allImages.length
        : (prev - 1 + allImages.length) % allImages.length
    );
  };

  const handleTambah = () => {
    if (isDisabled) return;
    onTambah?.(menu, jumlahValid, catatan || null, punyaPilihanSuhu ? varianSuhu : null);
    handleReset();
    onSuccess();
  };

  return (
    <Dialog onOpenChange={(open) => !open && handleReset()}>
      <DialogTrigger asChild>
        <div
          aria-disabled={isDisabled}
          className={`bg-card rounded-2xl overflow-hidden border transition-all cursor-pointer ${
            isDisabled
              ? "border-border/70 bg-muted/20"
              : "hover:shadow-lg hover:border-primary/20 active:scale-95 md:hover:-translate-y-0.5"
          }`}
        >
          {/* Image */}
          <div className="aspect-square w-full bg-muted flex items-center justify-center relative">
            {menu.fotoUrl ? (
              <Image
                src={menu.fotoUrl}
                alt={menu.namaMenu}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className={`object-cover transition-opacity ${isDisabled ? "opacity-60 grayscale-[35%]" : ""}`}
                loading="lazy"
              />
            ) : (
              <span className={`text-4xl ${isDisabled ? "opacity-60 grayscale-[35%]" : ""}`}>🍽️</span>
            )}
            {isDisabled && (
              <Badge
                variant="secondary"
                className="absolute top-2 right-2 gap-1 rounded-full bg-background/95 px-2.5 text-[11px] font-semibold text-muted-foreground shadow-sm ring-1 ring-border"
              >
                <Ban className="size-3" />
                Habis
              </Badge>
            )}
            {jumlahDipesan !== undefined && jumlahDipesan > 0 && (
              <div className="absolute bottom-2 left-2 bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded-full">
                {jumlahDipesan}x
              </div>
            )}
          </div>

          <div className="p-2.5">
            <h3 className="font-medium text-sm line-clamp-2">{menu.namaMenu}</h3>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
              <p className={`font-bold text-sm ${isDisabled ? "text-muted-foreground" : "text-primary"}`}>
                Rp {menu.harga.toLocaleString("id-ID")}
              </p>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isDisabled
                    ? "bg-muted text-muted-foreground"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {isDisabled ? "Sisa 0" : `Sisa ${porsiTersedia}`}
              </span>
            </div>
          </div>
        </div>
      </DialogTrigger>

      <DialogContent className="max-h-[92dvh] max-w-sm rounded-3xl overflow-hidden p-0 gap-0 grid grid-rows-[auto_minmax(0,1fr)_auto]" showCloseButton={true} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogTitle className="sr-only">{menu.namaMenu}</DialogTitle>
        {/* Image Slider */}
        <div className="aspect-video w-full bg-muted flex items-center justify-center rounded-t-3xl relative shrink-0">
          {allImages.length > 0 ? (
            <>
              <Image
                src={allImages[currentImageIndex]}
                alt={`${menu.namaMenu} ${currentImageIndex + 1}`}
                fill
                sizes="(max-width: 640px) 90vw, 448px"
                className="object-cover"
                loading="lazy"
              />
              {hasMultiple && (
                <>
                  <button
                    type="button"
                    onClick={() => handleImageNav('prev')}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleImageNav('next')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  {/* Dots indicator */}
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                    {allImages.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCurrentImageIndex(idx)}
                        className={`w-1.5 h-1.5 rounded-full transition-colors ${
                          idx === currentImageIndex ? 'bg-white' : 'bg-white/50 hover:bg-white/70'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <span className="text-6xl">🍽️</span>
          )}
        </div>

        <div className="p-5 pt-4 overflow-y-auto min-h-0">
          {/* Title & Price */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-lg">{menu.namaMenu}</h3>
            {isDisabled && (
              <Badge
                variant="outline"
                className="shrink-0 gap-1 border-border bg-muted/60 text-muted-foreground"
              >
                <Ban className="size-3" />
                Habis
              </Badge>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-primary font-bold text-xl">
              Rp {menu.harga.toLocaleString("id-ID")}
            </p>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                isDisabled
                  ? "bg-muted text-muted-foreground"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {isDisabled ? "Sisa 0 porsi" : `Sisa ${porsiTersedia} porsi`}
            </span>
          </div>
          {menu.deskripsi && (
            <p className="text-sm text-muted-foreground mt-2">{menu.deskripsi}</p>
          )}
          {(menu.tags?.length ?? 0) > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {menu.tags?.map((tag) => (
                <Badge key={tag.id} variant="outline" className="border-[#e78828]/40 bg-[#e78828]/10 text-[#9a5a16] text-[10px]">
                  {tag.namaTag}
                </Badge>
              ))}
            </div>
          )}

          {adaResep && (menu.bahanPembatas?.length ?? 0) > 0 && (
            <p className="text-xs text-muted-foreground mt-3">
              Stok bahan terbatas: {menu.bahanPembatas?.join(", ")}
            </p>
          )}

          {isDisabled ? (
            <div className="mt-5 rounded-2xl border border-border bg-muted/40 px-4 py-5 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-background text-muted-foreground shadow-sm ring-1 ring-border">
                <Ban className="size-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-foreground">
                {stokHarianHabis
                  ? "Stok menu ini habis"
                  : resepTidakSiap
                    ? "Menu belum siap dipesan"
                    : "Menu tidak tersedia"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stokHarianHabis
                  ? "Stok harian sudah habis hari ini. Silakan pilih menu lain atau cek kembali nanti."
                  : resepTidakSiap
                    ? "Menu ini belum siap dipesan. Silakan pilih menu lain."
                    : "Menu ini sedang tidak tersedia. Silakan pilih menu lain."}
              </p>
              <DialogClose asChild>
                <Button variant="outline" className="mt-4 rounded-full">
                  Lihat menu lain
                </Button>
              </DialogClose>
            </div>
          ) : (
            <>
              {/* Pilihan panas / dingin (hanya untuk kategori yang mengaktifkan) */}
              {punyaPilihanSuhu && (
                <div className="mt-4">
                  <p className="text-sm font-medium mb-2">Suhu</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { key: "Panas", icon: Flame },
                      { key: "Dingin", icon: Snowflake },
                    ] as const).map(({ key, icon: SuhuIcon }) => {
                      const aktif = varianSuhu === key;
                      return (
                        <button
                          type="button"
                          key={key}
                          onClick={() => setVarianSuhu(key)}
                          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-[transform,background-color,border-color] active:scale-[0.97] ${
                            aktif
                              ? "border-primary bg-primary/10 text-primary"
                              : "bg-background hover:bg-muted"
                          }`}
                        >
                          <SuhuIcon className="size-4" />
                          {key}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Catatan */}
              <div className="mt-4">
                <p className="text-sm font-medium mb-2">Catatan (opsional)</p>
                <input
                  type="text"
                  placeholder="Contoh: tanpa bawang, extra mayo..."
                  className="w-full px-3 py-2 text-sm rounded-xl border bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                />
              </div>

              {/* Jumlah & Tombol (footer tetap, tidak ikut scroll) */}
            </>
          )}
        </div>

        {!isDisabled && (
          <div className="border-t border-border bg-card/95 px-5 py-3 backdrop-blur">
            <div className="flex items-center gap-3">
                {/* Quantity Control */}
                <div className="flex items-center gap-2 bg-muted rounded-full px-2 py-1">
                  <button
                    onClick={() => setJumlah(Math.max(1, jumlahValid - 1))}
                    disabled={jumlahValid <= 1}
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-background transition-[transform,background-color] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Minus className="size-4" />
                  </button>
                  <PopIn
                    key={jumlahValid}
                    fade={false}
                    scaleFrom={0.7}
                    duration={180}
                    className="font-bold w-6 text-center"
                  >
                    {jumlahValid}
                  </PopIn>
                  <button
                    onClick={() => setJumlah(jumlahValid + 1)}
                    disabled={jumlahValid >= porsiTersedia}
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-background transition-[transform,background-color] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed"
                    title={
                      jumlahValid >= porsiTersedia
                        ? "Jumlah sudah mencapai stok yang bisa dipesan"
                        : undefined
                    }
                  >
                    <Plus className="size-4" />
                  </button>
                </div>

                {/* Tombol Tambah */}
                <DialogClose asChild>
                  <Button
                    className="flex-1 rounded-full h-11 active:scale-[0.98]"
                    onClick={handleTambah}
                  >
                    Tambah Rp {(menu.harga * jumlahValid).toLocaleString("id-ID")}
                  </Button>
                </DialogClose>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
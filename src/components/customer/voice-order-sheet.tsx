"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { AlertCircle, Loader2, Mic, MicOff, Plus, Sparkles } from "lucide-react"
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useVoiceInput } from "@/hooks/use-voice-input"
import { useAudioTranscribe } from "@/hooks/use-audio-transcribe"
import type { RekomendasiMenu, TagRekomendasi, VoiceRecommendation } from "@/types"
import type { CustomerMenu } from "@/types"

interface VoiceOrderSheetProps {
    tokenMeja: string
    menus: CustomerMenu[]
    tags: TagRekomendasi[]
    onTambah: (menu: CustomerMenu) => void
    children: React.ReactNode
}

function persen(nilai: number): string {
    return `${Math.round(nilai * 100)}%`
}

const KUNCI_IZIN_MIC = "pringmoni:izin-mikrofon"

const URUTAN_TAG_UTAMA = [
    "pedas",
    "manis",
    "gurih",
    "asam",
    "segar",
    "dingin",
    "hangat",
    "creamy",
    "goreng",
    "ayam",
    "udang",
    "telur",
]

async function izinMikrofonDiberikan(): Promise<boolean> {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return false
    try {
        const status = await navigator.permissions.query({ name: "microphone" as PermissionName })
        return status.state === "granted"
    } catch {
        return false
    }
}

function sudahKonfirmasiMic(): boolean {
    try {
        return sessionStorage.getItem(KUNCI_IZIN_MIC) === "1"
    } catch {
        return false
    }
}

function tandaiKonfirmasiMic(): void {
    try {
        sessionStorage.setItem(KUNCI_IZIN_MIC, "1")
    } catch {
        return
    }
}

export function VoiceOrderSheet({
    tokenMeja,
    menus,
    tags,
    onTambah,
    children,
}: VoiceOrderSheetProps) {
    const [open, setOpen] = useState(false)
    const [tagTerpilih, setTagTerpilih] = useState<number[]>([])
    const [lihatSemuaTag, setLihatSemuaTag] = useState(false)
    const [teksManual, setTeksManual] = useState("")
    const [hasil, setHasil] = useState<VoiceRecommendation | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [dialogIzinMic, setDialogIzinMic] = useState(false)
    const aksiMicRef = useRef<(() => void) | null>(null)
    const pernahMendengar = useRef(false)
    const { transkrip, listening, menyiapkan, didukung, error: errorVoice, mulaiDengar, berhentiDengar, reset } = useVoiceInput()

    const mintaIzinMic = useCallback(async (aksi: () => void) => {
        if (sudahKonfirmasiMic() || await izinMikrofonDiberikan()) {
            aksi()
            return
        }
        aksiMicRef.current = aksi
        setDialogIzinMic(true)
    }, [])

    function lanjutkanIzinMic() {
        tandaiKonfirmasiMic()
        setDialogIzinMic(false)
        const aksi = aksiMicRef.current
        aksiMicRef.current = null
        aksi?.()
    }

    function batalkanIzinMic() {
        aksiMicRef.current = null
        setDialogIzinMic(false)
    }

    const ambilRekomendasi = useCallback(async (teks: string) => {
        const bersih = teks.trim()
        if (!bersih) {
            setError("Silakan ucapkan atau ketik permintaan Anda terlebih dahulu.")
            return
        }

        setLoading(true)
        setError(null)
        setHasil(null)

        try {
            const response = await fetch("/api/rekomendasi", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transkrip: bersih, tokenMeja, tagIds: tagTerpilih }),
            })
            const data = await response.json()

            if (!response.ok) {
                if (response.status === 429 && typeof data.retryAfterDetik === "number") {
                    setError(`Terlalu banyak permintaan. Coba lagi dalam ${data.retryAfterDetik} detik.`)
                } else {
                    setError(data.error ?? "Gagal mencari rekomendasi. Silakan coba lagi.")
                }
                return
            }

            setHasil(data as VoiceRecommendation)
        } catch {
            setError("Tidak dapat terhubung ke server. Silakan coba lagi.")
        } finally {
            setLoading(false)
        }
    }, [tokenMeja, tagTerpilih])

    const audio = useAudioTranscribe(tokenMeja, (teks) => {
        setTeksManual(teks)
        void ambilRekomendasi(teks)
    })
    const errorTampil = error || audio.error

    useEffect(() => {
        if (transkrip) {
            setTeksManual(transkrip)
        }
    }, [transkrip])

    useEffect(() => {
        if (pernahMendengar.current && !listening && transkrip.trim()) {
            void ambilRekomendasi(transkrip)
        }
        pernahMendengar.current = listening
    }, [listening, transkrip, ambilRekomendasi])

    useEffect(() => {
        if (errorVoice) {
            setError(errorVoice)
        }
    }, [errorVoice])

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen)
        if (!nextOpen) {
            reset()
            audio.reset()
            setTeksManual("")
            setHasil(null)
            setError(null)
            setTagTerpilih([])
            setLihatSemuaTag(false)
            setLoading(false)
            pernahMendengar.current = false
        }
    }

    function handleMulaiDengar() {
        setError(null)
        setHasil(null)
        setTeksManual("")
        pernahMendengar.current = true
        mulaiDengar()
    }

    function handleBerhentiDengar() {
        berhentiDengar()
    }

    function handleTambah(item: RekomendasiMenu) {
        const menu = menus.find((m) => m.id === item.menuId)
        if (!menu) return
        onTambah(menu)
        setOpen(false)
    }

    const tagsUtama = URUTAN_TAG_UTAMA.flatMap((slug) => {
        const tag = tags.find((item) => item.slug === slug)
        return tag ? [tag] : []
    })
    const tagsTampil = lihatSemuaTag || tagsUtama.length === 0 ? tags : tagsUtama

    return (
        <Sheet open={open} onOpenChange={handleOpenChange}>
            <SheetTrigger asChild>{children}</SheetTrigger>
            <SheetContent
                side="bottom"
                className="flex max-h-[85vh] flex-col gap-0 overflow-hidden rounded-t-2xl p-0"
            >
                <div className="flex justify-center pt-2">
                    <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
                </div>

                <SheetHeader className="border-b px-4 py-3">
                    <SheetTitle className="flex items-center justify-center gap-2 font-heading text-base">
                        <Mic className="size-4 text-primary" />
                        Pesan Pakai Suara
                    </SheetTitle>
                    <p className="mt-1 text-center text-[11px] text-muted-foreground">
                        Opsional · kuota rekomendasi AI terbatas
                    </p>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto px-4 py-4">
                    {!didukung && (
                        <div className="mb-4 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-700 dark:text-amber-300">
                            <AlertCircle className="mt-0.5 size-4 shrink-0" />
                            <span>
                                {audio.didukung
                                    ? "Input suara langsung tidak didukung. Anda bisa rekam audio di bawah atau ketik manual."
                                    : "Browser ini tidak mendukung input suara. Silakan ketik permintaan Anda di bawah."}
                            </span>
                        </div>
                    )}

                    {hasil ? (
                        <div className="flex flex-col items-center gap-2 rounded-2xl border bg-muted/40 px-4 py-4 text-center">
                            <p className="text-sm font-medium">Rekomendasi siap.</p>
                            <p className="text-xs text-muted-foreground">
                                Pilih menu di bawah atau tutup sheet. Buka lagi bila ingin mencari lain.
                            </p>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="mt-1 rounded-full"
                                onClick={() => {
                                    pernahMendengar.current = false
                                    setHasil(null)
                                    setTeksManual("")
                                    reset()
                                }}
                            >
                                Cari lagi
                            </Button>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-muted/40 px-4 py-5">
                            <button
                                type="button"
                                onClick={listening ? handleBerhentiDengar : () => void mintaIzinMic(handleMulaiDengar)}
                                disabled={!didukung || loading || menyiapkan}
                                aria-label={menyiapkan ? "Menyiapkan model suara" : listening ? "Hentikan perekaman suara" : "Mulai bicara"}
                                className={`flex size-16 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
                                    listening
                                        ? "bg-destructive text-destructive-foreground animate-pulse"
                                        : "bg-primary text-primary-foreground"
                                }`}
                            >
                                {menyiapkan ? <Loader2 className="size-7 animate-spin" /> : listening ? <MicOff className="size-7" /> : <Mic className="size-7" />}
                            </button>
                            <p className="text-sm font-medium">
                                {menyiapkan
                                    ? "Menyiapkan model suara..."
                                    : listening
                                        ? "Mendengarkan... Tekan untuk menghentikan"
                                        : "Tekan dan ceritakan yang Anda inginkan"}
                            </p>
                            <p className="text-center text-xs text-muted-foreground">
                                Contoh: &ldquo;Aduh panas, enaknya yang seger&rdquo;
                            </p>
                            <p className="text-center text-[11px] text-muted-foreground">
                                Rekomendasi AI dibatasi 10x per 10 menit. Satu kali bicara cukup untuk satu permintaan.
                            </p>
                        </div>
                    )}

                    {(!didukung || Boolean(errorVoice)) && audio.didukung && (
                        <div className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-dashed px-3 py-3">
                            <p className="text-center text-xs text-muted-foreground">
                                Rekam audio lalu unggah (cadangan untuk Firefox, Zen, dan iOS)
                            </p>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="rounded-full"
                                disabled={audio.loading || loading}
                                onClick={() => audio.recording ? audio.berhentiRekam() : void mintaIzinMic(() => void audio.mulaiRekam())}
                            >
                                {audio.loading ? <Loader2 className="size-4 animate-spin" /> : audio.recording ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                                <span className="ml-1.5">
                                    {audio.loading
                                        ? "Mengenali suara..."
                                        : audio.recording
                                            ? "Hentikan Rekaman"
                                            : "Rekam Audio"}
                                </span>
                            </Button>
                        </div>
                    )}

                    {!hasil && tags.length > 0 && (
                        <div className="mt-4">
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Bahan / selera (opsional, maksimal 10)
                                </p>
                                {tags.length > tagsUtama.length && (
                                    <button
                                        type="button"
                                        className="shrink-0 text-[11px] font-medium text-[#e78828] hover:underline"
                                        onClick={() => setLihatSemuaTag((sebelum) => !sebelum)}
                                    >
                                        {lihatSemuaTag ? "Tampilkan sedikit" : `Lihat semua (${tags.length})`}
                                    </button>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {tagsTampil.map((tag) => {
                                    const aktif = tagTerpilih.includes(tag.id)
                                    return (
                                        <button
                                            key={tag.id}
                                            type="button"
                                            aria-pressed={aktif}
                                            onClick={() =>
                                                setTagTerpilih((sebelum) =>
                                                    aktif
                                                        ? sebelum.filter((id) => id !== tag.id)
                                                        : sebelum.length < 10
                                                            ? [...sebelum, tag.id]
                                                            : sebelum
                                                )
                                            }
                                            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${aktif
                                                ? "border-[#e78828] bg-[#e78828] text-white"
                                                : "border-stone-200 bg-white text-stone-600 hover:border-[#e78828]/50"}`}
                                        >
                                            {tag.namaTag}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    <div className="mt-4">
                        <label htmlFor="voice-transkrip" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                            Atau ketik manual
                        </label>
                        <textarea
                            id="voice-transkrip"
                            value={teksManual}
                            maxLength={500}
                            rows={2}
                            onChange={(event) => setTeksManual(event.target.value)}
                            placeholder="Contoh: saya capek, mau yang manis"
                            className="w-full resize-none rounded-xl border bg-muted/50 px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
                        />
                        <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">{teksManual.length}/500</span>
                            <Button
                                type="button"
                                size="sm"
                                className="rounded-full"
                                onClick={() => void ambilRekomendasi(teksManual)}
                                disabled={loading || !teksManual.trim() || Boolean(hasil)}
                            >
                                {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                                <span className="ml-1.5">Lihat Rekomendasi</span>
                            </Button>
                        </div>
                    </div>

                    {errorTampil && (
                        <div className="mt-4 flex gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                            <AlertCircle className="mt-0.5 size-4 shrink-0" />
                            <span>{errorTampil}</span>
                        </div>
                    )}

                    {hasil && (
                        <div className="mt-5 space-y-4">
                            <div className="rounded-xl border bg-primary/5 px-3 py-2.5">
                                <p className="text-sm font-semibold">Mood: {hasil.mood}</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">{hasil.alasan}</p>
                                {hasil.tagDipakai && hasil.tagDipakai.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-1">
                                        {hasil.tagDipakai.map((tag) => (
                                            <span key={tag.id} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-[#9a5a16]">
                                                {tag.namaTag}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <p className="mb-2 text-xs font-semibold">Pilihan terbaik untuk Anda</p>
                                {hasil.rekomendasi.length === 0 && (
                                    <p className="py-4 text-center text-sm text-muted-foreground">
                                        Belum ada menu yang cocok saat ini.
                                    </p>
                                )}
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    {hasil.rekomendasi.slice(0, 4).map((item, indeks) => {
                                        const menu = menus.find((m) => m.id === item.menuId)
                                        if (!menu) return null
                                        const habis = menu.statusMenu !== "tersedia" || (menu.adaResep && (menu.porsiTersedia ?? 0) <= 0)
                                        return (
                                            <div key={item.menuId} className="flex gap-3 rounded-xl border bg-white p-2.5 shadow-sm">
                                                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                                                    {menu.fotoUrl && (
                                                        <Image src={menu.fotoUrl} alt={menu.namaMenu} fill sizes="64px" className="object-cover" />
                                                    )}
                                                    <span className="absolute left-1 top-1 rounded-full bg-[#e78828] px-1.5 text-[10px] font-bold text-white">
                                                        #{indeks + 1}
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <p className="truncate text-sm font-semibold">{menu.namaMenu}</p>
                                                        <p className="shrink-0 text-sm font-bold text-primary">{persen(item.skor)}</p>
                                                    </div>
                                                    <p className="text-[11px] text-muted-foreground">{menu.kategori} · Rp {menu.harga.toLocaleString('id-ID')}</p>
                                                    <p className="mt-1 line-clamp-2 text-[11px] text-[#9a5a16]">{item.alasanSingkat}</p>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        className="mt-2 h-7 w-full rounded-full text-[11px]"
                                                        onClick={() => handleTambah(item)}
                                                        disabled={habis}
                                                    >
                                                        <Plus className="size-3" />
                                                        <span className="ml-1">{habis ? "Menu Habis" : "Tambah"}</span>
                                                    </Button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            {hasil.statistik && hasil.rekomendasi.length > 0 && (
                                <div className="rounded-xl border border-dashed px-3 py-3">
                                    <p className="text-xs font-semibold">Kenapa rekomendasi ini muncul?</p>
                                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                                        Kami mengevaluasi {hasil.statistik.jumlahKandidat} menu: <b>CBF</b> dari kriteria &amp; detail menu,
                                        <b> CF</b> dari menu lain yang disukai pelanggan, dan <b>ketersediaan</b> stok saat ini.
                                        Bobotnya {Math.round(hasil.statistik.bobot.cbf * 100)}% / {Math.round(hasil.statistik.bobot.cf * 100)}% / {Math.round(hasil.statistik.bobot.stok * 100)}%.
                                    </p>
                                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                                        {([
                                            ["CBF", hasil.statistik.rataRata.cbf],
                                            ["CF", hasil.statistik.rataRata.cf],
                                            ["Stok", hasil.statistik.rataRata.stok],
                                        ] as const).map(([label, nilai]) => (
                                            <div key={label} className="rounded-lg bg-muted/60 py-1.5">
                                                <p className="text-[10px] text-muted-foreground">{label} rata-rata</p>
                                                <p className="text-xs font-semibold">{persen(nilai)}</p>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-3 space-y-1.5">
                                        {hasil.rekomendasi.map((item, indeks) => {
                                            const menu = menus.find((m) => m.id === item.menuId)
                                            if (!menu) return null
                                            return (
                                                <div key={item.menuId} className="flex items-center gap-2">
                                                    <span className="w-4 shrink-0 text-[10px] text-muted-foreground">{indeks + 1}</span>
                                                    <span className="w-24 shrink-0 truncate text-[11px]">{menu.namaMenu}</span>
                                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className="h-full rounded-full bg-[#e78828]"
                                                            style={{ width: `${Math.max(3, Math.round(item.skor * 100))}%` }}
                                                        />
                                                    </div>
                                                    <span className="w-8 shrink-0 text-right text-[10px] font-medium">{persen(item.skor)}</span>
                                                </div>
                                            )
                                        })}
                                    </div>
                                    <p className="mt-2 text-[10px] text-muted-foreground">
                                        {hasil.statistik.cfAktif
                                            ? "CF aktif berdasarkan pola pesanan pelanggan lain."
                                            : "CF belum tersedia; peringkat memakai CBF dan ketersediaan."}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </SheetContent>

            <Dialog open={dialogIzinMic} onOpenChange={(buka) => { if (!buka) batalkanIzinMic() }}>
                <DialogContent className="max-w-xs rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>Aktifkan mikrofon?</DialogTitle>
                        <DialogDescription>
                            Mikrofon hanya dipakai untuk mengenali pesanan suaramu.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="flex-row justify-end gap-2">
                        <Button type="button" variant="outline" onClick={batalkanIzinMic}>Batal</Button>
                        <Button type="button" onClick={lanjutkanIzinMic}>Izinkan</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Sheet>
    )
}

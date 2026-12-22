import { getMejaByToken, getMenusForCustomer } from "@/app/actions/pesanan"
import { getTagMenus } from "@/app/actions/menu"
import { analisaKriteriaGemini } from "@/lib/gemini"
import { analisaMoodFallback } from "@/lib/mood-fallback"
import { consumeRateLimit } from "@/lib/rate-limiter"
import { bobotEfektif, rangkumanStatistik, rankingHybrid, type MenuPenilaian } from "@/lib/spk/scoring"
import { matriksTersedia } from "@/lib/spk/cf"
import type { KriteriaSaran } from "@/lib/spk/cbf"
import type { VoiceRecommendation } from "@/types"
import prisma from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

interface PayloadValid {
  transkrip: string
  tokenMeja: string
  tagIds: number[]
}

function validasiPayload(body: unknown): PayloadValid | { error: string } {
  if (!body || typeof body !== "object") {
    return { error: "Body harus berupa JSON" }
  }

  const obj = body as Record<string, unknown>
  const transkrip = typeof obj.transkrip === "string" ? obj.transkrip.trim() : ""
  const tokenMeja = typeof obj.tokenMeja === "string" ? obj.tokenMeja.trim() : ""

  if (transkrip.length < 1 || transkrip.length > 500) {
    return { error: "transkrip harus 1..500 karakter" }
  }
  if (!tokenMeja) {
    return { error: "tokenMeja wajib diisi" }
  }

  let tagIds: number[] = []
  if (obj.tagIds !== undefined) {
    if (!Array.isArray(obj.tagIds) || obj.tagIds.length > 10) {
      return { error: "tagIds maksimal 10 tag" }
    }
    tagIds = obj.tagIds
      .filter((id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0)
      .slice(0, 10)
  }

  return { transkrip, tokenMeja, tagIds }
}

function keMenuPenilaian(menus: Awaited<ReturnType<typeof getMenusForCustomer>>): MenuPenilaian[] {
  return menus.map((menu) => ({
    id: menu.id,
    namaMenu: menu.namaMenu,
    deskripsi: menu.deskripsi,
    kategori: menu.kategori,
    lokasi: menu.lokasi ?? null,
    pilihanSuhu: menu.pilihanSuhu ?? false,
    detailMenu: menu.detailMenu ?? null,
    tags: menu.tags?.map((tag) => tag.slug) ?? [],
    tagNama: menu.tags?.map((tag) => tag.namaTag) ?? [],
    statusMenu: menu.statusMenu,
    stokManual: menu.porsiTersedia ?? 0,
    deletedAt: null,
  }))
}

async function analisaTranskrip(transkrip: string): Promise<{ mood: string; alasan: string; kriteria: KriteriaSaran }> {
  try {
    return await analisaKriteriaGemini(transkrip)
  } catch (error) {
    const pesan = error instanceof Error ? error.message : String(error)
    console.warn("Gemini gagal, memakai fallback leksikon:", pesan)
    return analisaMoodFallback(transkrip)
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => null)
    const payload = validasiPayload(body)
    if ("error" in payload) {
      return Response.json({ error: payload.error }, { status: 400 })
    }

    const hasilLimit = consumeRateLimit(payload.tokenMeja, "voice")
    if (!hasilLimit.allowed) {
      return Response.json(
        { error: "Terlalu banyak permintaan voice order", retryAfterDetik: hasilLimit.retryAfterDetik },
        {
          status: 429,
          headers: { "Retry-After": String(hasilLimit.retryAfterDetik) },
        }
      )
    }

    const meja = await getMejaByToken(payload.tokenMeja)
    if (!meja) {
      return Response.json({ error: "Token meja tidak valid" }, { status: 400 })
    }

    const tagAktif = await getTagMenus()
    const dipilih = new Set(payload.tagIds)
    const tagDipakai = tagAktif.filter((tag) => dipilih.has(tag.id))
    const katalog = keMenuPenilaian(await getMenusForCustomer())
    const analisis = await analisaTranskrip(payload.transkrip)
    analisis.kriteria.tags = tagDipakai.map((tag) => tag.slug)

    const rekomendasi = rankingHybrid(analisis.kriteria, katalog, {
      topN: 8,
      mood: analisis.mood,
    })
    const hasil: VoiceRecommendation = {
      mood: analisis.mood,
      alasan: analisis.alasan,
      rekomendasi,
      statistik: rangkumanStatistik(rekomendasi, bobotEfektif(), matriksTersedia()),
      tagDipakai,
    }

    try {
      await prisma.hasilSpeech.create({
        data: {
          transkrip: payload.transkrip,
          sumber: "voice-input",
          fitur: "rekomendasi",
          tokenMeja: payload.tokenMeja,
          panjangKata: payload.transkrip.trim().split(/\s+/).filter(Boolean).length,
        },
      })
    } catch (error) {
      console.error("Gagal menyimpan hasil speech rekomendasi:", error)
    }

    return Response.json(hasil)
  } catch (error) {
    console.error("POST /api/rekomendasi gagal:", error)
    return Response.json({ error: "Gagal memproses rekomendasi" }, { status: 500 })
  }
}

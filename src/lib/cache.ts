import { unstable_cache } from "next/cache"
import { Redis } from "@upstash/redis"
import { Prisma } from "@prisma/client"

export type JSONSafe<T> =
  T extends Date ? string :
  T extends Prisma.Decimal ? string :
  T extends readonly (infer U)[] ? JSONSafe<U>[] :
  T extends object ? { [K in keyof T]: JSONSafe<T[K]> } :
  T

function keJSONSafe(nilai: unknown): unknown {
  if (nilai instanceof Date) return nilai.toISOString()
  if (nilai instanceof Prisma.Decimal) return nilai.toString()
  if (Array.isArray(nilai)) return nilai.map(keJSONSafe)
  if (nilai !== null && typeof nilai === "object") {
    const hasil: Record<string, unknown> = {}
    for (const [kunci, isi] of Object.entries(nilai)) hasil[kunci] = keJSONSafe(isi)
    return hasil
  }
  return nilai
}

/**
 * Cache dua lapis:
 * - L2: Next.js `unstable_cache` (in-memory per instance, lintas request)
 * - L3: Upstash Redis (bersama antar instance / cold start) — opsional
 *
 * Tanpa env Upstash, fungsi tetap berjalan (fail-open) dan hanya memakai
 * cache memori Next.js. Versi domain disimpan di Upstash; bila Redis tidak
 * tersedia, versi disimpan di memori proses.
 */

const PREFIX = "pringmoni:cache"

/** Umur memo versi domain di memori (ms). Membatasi 1 Redis GET per domain per jendela ini. */
const MEMO_VERSI_MS = 5_000

let redisClient: Redis | null | undefined

function getRedis(): Redis | null {
  if (redisClient !== undefined) return redisClient

  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) {
    redisClient = null
    return null
  }

  try {
    redisClient = new Redis({ url, token })
  } catch (error) {
    console.warn("[cache] Gagal membuat klien Upstash:", error)
    redisClient = null
  }
  return redisClient
}

const memoVersi = new Map<string, { nilai: number; pada: number }>()

type StatistikCache = {
  l3Hit: number
  l3Miss: number
  l3Error: number
  sumber: number
  singleFlight: number
}

const statistikCache: StatistikCache = {
  l3Hit: 0,
  l3Miss: 0,
  l3Error: 0,
  sumber: 0,
  singleFlight: 0,
}

export function getStatistikCache(): StatistikCache {
  return { ...statistikCache }
}

function logCache(kejadian: string, domain: string) {
  if (process.env.CACHE_DEBUG === "1") {
    console.debug(`[cache] ${kejadian} domain=${domain}`)
  }
}

async function bacaVersi(domain: string): Promise<number> {
  const sekarang = Date.now()
  const memo = memoVersi.get(domain)

  if (memo && sekarang - memo.pada < MEMO_VERSI_MS) {
    return memo.nilai
  }

  const redis = getRedis()
  if (!redis) {
    return memo?.nilai ?? 0
  }

  try {
    const mentah = await redis.get<number | string>(`${PREFIX}:ver:${domain}`)
    const nilai = mentah == null ? 0 : Number(mentah)
    const aman = Number.isFinite(nilai) ? nilai : 0
    memoVersi.set(domain, { nilai: aman, pada: sekarang })
    return aman
  } catch {
    return memo?.nilai ?? 0
  }
}

/**
 * Domain turunan yang ikut invalid saat domain utama berubah.
 * - laporan merangkum pesanan/menu/kategori/meja/user.
 * - dashboard menampilkan nama menu (top menu) dan hitungan status meja.
 * - log/shift/reservasi/pesanan menampilkan username, jadi rename user ikut invalid.
 * - reservasi menampilkan kode/nama voucher.
 * - pesanan menampilkan nama tipe meja.
 */
const DEPENDENSI_DOMAIN: Record<string, readonly string[]> = {
  pesanan: ["laporan"],
  menu: ["laporan", "dashboard"],
  kategori: ["laporan"],
  meja: ["laporan", "dashboard"],
  users: ["laporan", "logs", "shift", "reservasi", "pesanan"],
  voucher: ["reservasi"],
  tipeMeja: ["pesanan"],
}

function perluasDomain(domains: string[]): string[] {
  const hasil = new Set<string>()

  const tambah = (domain: string) => {
    if (hasil.has(domain)) return
    hasil.add(domain)
    for (const turunan of DEPENDENSI_DOMAIN[domain] ?? []) tambah(turunan)
  }

  for (const domain of domains) tambah(domain)
  return [...hasil]
}

/** Naikkan versi satu/lebih domain sehingga semua key lama otomatis tidak terpakai. */
export async function bumpVersi(...domains: string[]): Promise<void> {
  const redis = getRedis()

  for (const domain of perluasDomain(domains)) {
    let baru = (memoVersi.get(domain)?.nilai ?? 0) + 1

    if (redis) {
      try {
        const hasil = await redis.incr(`${PREFIX}:ver:${domain}`)
        const angka = Number(hasil)
        if (Number.isFinite(angka)) baru = angka
      } catch {
        // biarkan pakai nilai memo lokal
      }
    }

    memoVersi.set(domain, { nilai: baru, pada: Date.now() })
  }
}

export type OpsiCache = {
  /** Domain invalidasi (mis. "menu", "pesanan", "dashboard"). */
  domain: string
  /** Bagian key yang membedakan varian data (mis. filter atau role). */
  key: string
  /** Umur cache dalam detik. */
  ttl: number
  /** Tag Next.js opsional untuk `revalidateTag`. */
  tags?: string[]
}

const pending = new Map<string, Promise<unknown>>()

/**
 * Bungkus pembacaan data dengan cache dua lapis.
 * Hasil dinormalisasi ke bentuk JSON-safe (Date/Decimal -> string) agar konsisten
 * antara L2 (memori) dan L3 (Redis/JSON).
 */
export async function cachedJSON<T>(
  opsi: OpsiCache,
  fn: () => Promise<T>
): Promise<JSONSafe<T>> {
  const versi = await bacaVersi(opsi.domain)
  const cacheKey = `${PREFIX}:${opsi.domain}:v${versi}:${opsi.key}`

  const sedangBerjalan = pending.get(cacheKey) as Promise<JSONSafe<T>> | undefined
  if (sedangBerjalan) {
    statistikCache.singleFlight += 1
    logCache("single-flight", opsi.domain)
    return sedangBerjalan
  }

  const baca = unstable_cache(
    async () => {
      const redis = getRedis()

        if (redis) {
          try {
            const hit = await redis.get<JSONSafe<T>>(cacheKey)
            if (hit !== null && hit !== undefined) {
              statistikCache.l3Hit += 1
              logCache("l3-hit", opsi.domain)
              return hit
            }
            statistikCache.l3Miss += 1
            logCache("l3-miss", opsi.domain)
          } catch {
            statistikCache.l3Error += 1
            logCache("l3-error", opsi.domain)
          }
        }

        const data = keJSONSafe(await fn()) as JSONSafe<T>
        statistikCache.sumber += 1
        logCache("sumber", opsi.domain)

        if (redis) {
          try {
            await redis.set(cacheKey, data, { ex: Math.max(1, Math.floor(opsi.ttl)) })
          } catch {
            statistikCache.l3Error += 1
            logCache("l3-error", opsi.domain)
          }
        }

        return data
    },
    [cacheKey],
    {
      revalidate: opsi.ttl,
      ...(opsi.tags ? { tags: opsi.tags } : {}),
    }
  )

  const janji = baca()
  pending.set(cacheKey, janji)

  try {
    return await janji
  } finally {
    if (pending.get(cacheKey) === janji) pending.delete(cacheKey)
  }
}

import { unstable_cache } from "next/cache"
import { Redis } from "@upstash/redis"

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

/**
 * Bungkus pembacaan data dengan cache dua lapis.
 * `fn` harus mengembalikan data yang aman diserialisasi JSON.
 */
export async function cachedJSON<T>(
  opsi: OpsiCache,
  fn: () => Promise<T>
): Promise<T> {
  const versi = await bacaVersi(opsi.domain)
  const cacheKey = `${PREFIX}:${opsi.domain}:v${versi}:${opsi.key}`

  const baca = unstable_cache(
    async () => {
      const redis = getRedis()

      if (redis) {
        try {
          const hit = await redis.get<T>(cacheKey)
          if (hit !== null && hit !== undefined) return hit
        } catch {
          // cache miss karena error → lanjut ke sumber
        }
      }

      const data = await fn()

      if (redis) {
        try {
          await redis.set(cacheKey, data, { ex: Math.max(1, Math.floor(opsi.ttl)) })
        } catch {
          // gagal simpan tidak fatal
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

  return baca()
}

import { Redis } from "@upstash/redis"
import { getStatistikCache } from "@/lib/cache"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function tidakDitemukan() {
  return Response.json({ error: "Not found" }, { status: 404 })
}

export async function GET(request: Request) {
  const produksi = process.env.NODE_ENV === "production"
  const token = process.env.CACHE_HEALTH_TOKEN
  const dikirim = request.headers.get("x-cache-health-token")

  if (produksi ? !token || dikirim !== token : Boolean(token) && dikirim !== token) {
    return tidakDitemukan()
  }

  const url = process.env.UPSTASH_REDIS_REST_URL
  const sandi = process.env.UPSTASH_REDIS_REST_TOKEN
  const terkonfigurasi = Boolean(url && sandi)

  const l3 = {
    configured: terkonfigurasi,
    ping: null as string | null,
    error: null as string | null,
    versiKeys: [] as string[],
  }

  if (url && sandi) {
    try {
      const redis = new Redis({ url, token: sandi })
      l3.ping = await redis.ping()
      const scan = await redis.scan(0, { match: "pringmoni:cache:ver:*", count: 100 })
      l3.versiKeys = (scan?.[1] ?? []).map(String)
    } catch (error) {
      l3.error = error instanceof Error ? error.message : String(error)
    }
  }

  const mode = new URL(request.url).searchParams.get("probe")
  let probeResult: Record<string, unknown> | undefined
  let probeL3: Record<string, unknown> | undefined

  if (mode === "l3") {
    const sebelum = getStatistikCache()
    const mulai = Date.now()
    const suffix = `probe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const keyL3 = `pringmoni:cache:uji:v0:${suffix}`
    let asal: string | null = null
    let error: string | null = null

    if (url && sandi) {
      const redis = new Redis({ url, token: sandi })
      try {
        await redis.set(keyL3, { asal: "l3" }, { ex: 60 })
        const { cachedJSON } = await import("@/lib/cache")
        const data = await cachedJSON(
          { domain: "uji", key: suffix, ttl: 60 },
          async () => ({ asal: "db" })
        )
        asal = (data as { asal?: string }).asal ?? null
      } catch (err) {
        error = err instanceof Error ? err.message : String(err)
      } finally {
        try {
          await redis.del(keyL3)
        } catch {
          // bersih-bersih best effort
        }
      }
    } else {
      error = "Upstash tidak terkonfigurasi"
    }

    probeL3 = {
      ok: asal === "l3" && !error,
      asal,
      error,
      durasiMs: Date.now() - mulai,
      statistikSebelum: sebelum,
      statistikSesudah: getStatistikCache(),
    }
  }

  if (mode === "1") {
    const sebelum = getStatistikCache()
    const mulai = Date.now()
    try {
      const { getKategoriMenus } = await import("@/app/actions/menu")
      const kategori = await getKategoriMenus()
      const sesudah = getStatistikCache()
      const redisKeys: Array<{ key: string; ttl: number }> = []

      if (url && sandi) {
        const redis = new Redis({ url, token: sandi })
        let cursor = "0"
        for (let i = 0; i < 5; i++) {
          const [next, batch] = await redis.scan(cursor, {
            match: "pringmoni:cache:kategori:*",
            count: 100,
          })
          for (const key of batch) redisKeys.push({ key, ttl: await redis.ttl(key) })
          cursor = next
          if (cursor === "0") break
        }
      }

      probeResult = {
        ok: true,
        jumlahKategori: Array.isArray(kategori) ? kategori.length : null,
        durasiMs: Date.now() - mulai,
        statistikSebelum: sebelum,
        statistikSesudah: sesudah,
        redisKeys,
      }
    } catch (error) {
      probeResult = {
        ok: false,
        durasiMs: Date.now() - mulai,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  return Response.json(
    {
      ok: !l3.error && (!terkonfigurasi || l3.ping === "PONG"),
      at: new Date().toISOString(),
      l3,
      statistik: getStatistikCache(),
      ...(probeResult ? { probe: probeResult } : {}),
      ...(probeL3 ? { probeL3 } : {}),
    },
    { headers: { "Cache-Control": "no-store" } }
  )
}

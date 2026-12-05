#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs"
import { Redis } from "@upstash/redis"

function parseEnvFile(path) {
  if (!existsSync(path)) return {}
  const hasil = {}
  for (const baris of readFileSync(path, "utf8").split(/\r?\n/)) {
    const cocok = baris.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!cocok) continue
    let nilai = cocok[2]
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1)
    }
    hasil[cocok[1]] = nilai
  }
  return hasil
}

const args = process.argv.slice(2)
const opsi = {
  json: args.includes("--json"),
  write: args.includes("--write"),
  pages: args.includes("--pages"),
  keys: args.includes("--keys"),
  base: (args.find((a) => a.startsWith("--base=")) || "--base=http://localhost:3000").split("=")[1],
  tokenMeja: (args.find((a) => a.startsWith("--token-meja=")) || "").split("=")[1] || "",
  timeoutMs: Number((args.find((a) => a.startsWith("--timeout=")) || "--timeout=60000").split("=")[1]) || 60000,
  login: (() => {
    const nilai = (args.find((a) => a.startsWith("--login=")) || "").slice("--login=".length)
    const pisah = nilai.indexOf(":")
    return pisah > 0 ? { user: nilai.slice(0, pisah), pass: nilai.slice(pisah + 1) } : null
  })(),
  role: ((args.find((a) => a.startsWith("--role=")) || "--role=owner").split("=")[1] || "owner").toLowerCase(),
}

const env = {
  ...parseEnvFile(".env"),
  ...parseEnvFile(".env.local"),
  ...process.env,
}

const url = env.UPSTASH_REDIS_REST_URL
const token = env.UPSTASH_REDIS_REST_TOKEN
const terkonfigurasi = Boolean(url && token)

const hasil = {
  at: new Date().toISOString(),
  env: {
    upstash: terkonfigurasi,
    cacheDebug: env.CACHE_DEBUG === "1",
  },
  l3: {
    configured: terkonfigurasi,
    ping: null,
    error: null,
    versiKeys: [],
    cacheKeys: [],
    writeOk: null,
    ttl: null,
  },
  pages: [],
  auth: null,
}

let redis = null

async function cekL3() {
  if (!terkonfigurasi) {
    hasil.l3.error = "UPSTASH_REDIS_REST_URL/TOKEN tidak diset (fail-open ke L2/DB)"
    return
  }

  redis = new Redis({ url, token })

  try {
    hasil.l3.ping = await redis.ping()
    const scan = await redis.scan(0, { match: "pringmoni:cache:ver:*", count: 100 })
    hasil.l3.versiKeys = (scan && scan[1]) || []

    if (opsi.keys) {
      let cursor = "0"
      for (let i = 0; i < 20; i++) {
        const [next, batch] = await redis.scan(cursor, { match: "pringmoni:cache:*", count: 100 })
        cursor = next
        for (const key of batch) {
          if (key.startsWith("pringmoni:cache:ver:")) continue
          hasil.l3.cacheKeys.push({ key, ttl: await redis.ttl(key) })
        }
        if (cursor === "0") break
      }
    }
  } catch (error) {
    hasil.l3.error = error instanceof Error ? error.message : String(error)
    return
  }

  if (!opsi.write) return

  const kunci = `pringmoni:cache:health:${Date.now()}`
  try {
    await redis.set(kunci, { ok: true, at: new Date().toISOString() }, { ex: 60 })
    const isi = await redis.get(kunci)
    hasil.l3.ttl = await redis.ttl(kunci)
    hasil.l3.writeOk = Boolean(isi && isi.ok === true)
    await redis.del(kunci)
  } catch (error) {
    hasil.l3.writeOk = false
    hasil.l3.error = error instanceof Error ? error.message : String(error)
  }
}

async function cekHalaman() {
  const rute = [
    "/",
    "/login",
    "/reservasi/PRINGSEWU26",
    "/reservasi/PRINGSEWU26/cek",
    "/reservasi/status",
    "/api/cache/health",
    "/dashboard",
    "/dashboard/pesanan",
    "/dashboard/kasir",
    "/dashboard/kasir/pesanan-baru",
    "/dashboard/menu",
    "/dashboard/meja",
    "/dashboard/users",
    "/dashboard/stok-bahan",
    "/dashboard/shift",
    "/dashboard/logging",
    "/dashboard/laporan",
    "/dashboard/reservasi",
  ]
  if (opsi.tokenMeja) rute.push(`/${opsi.tokenMeja}`)

  for (const path of rute) {
    const mulai = Date.now()
    try {
      const res = await fetch(`${opsi.base}${path}`, {
        redirect: "manual",
        signal: AbortSignal.timeout(opsi.timeoutMs),
      })
      hasil.pages.push({
        path,
        status: res.status,
        ok: res.status < 500,
        ms: Date.now() - mulai,
      })
    } catch (error) {
      hasil.pages.push({
        path,
        status: null,
        ok: false,
        ms: Date.now() - mulai,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

function buatJar() {
  const map = new Map()
  return {
    simpan(res) {
      const daftar =
        typeof res.headers.getSetCookie === "function"
          ? res.headers.getSetCookie()
          : res.headers.get("set-cookie")
            ? [res.headers.get("set-cookie")]
            : []
      for (const mentah of daftar) {
        const pasangan = mentah.split(";")[0]
        const idx = pasangan.indexOf("=")
        if (idx < 0) continue
        const nama = pasangan.slice(0, idx).trim()
        const nilai = pasangan.slice(idx + 1).trim()
        if (!nama) continue
        if (/max-age=0/i.test(mentah)) map.delete(nama)
        else map.set(nama, nilai)
      }
    },
    header() {
      return [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ")
    },
    punyaSession() {
      return [...map.keys()].some((k) => k.includes("session-token"))
    },
  }
}

const RUTE_ROLE = {
  owner: [
    "/dashboard",
    "/dashboard/pesanan",
    "/dashboard/kasir",
    "/dashboard/kasir/pesanan-baru",
    "/dashboard/menu",
    "/dashboard/meja",
    "/dashboard/users",
    "/dashboard/shift",
    "/dashboard/logging",
    "/dashboard/laporan",
  ],
  cashier: [
    "/dashboard",
    "/dashboard/pesanan",
    "/dashboard/kasir",
    "/dashboard/kasir/pesanan-baru",
    "/dashboard/meja",
    "/dashboard/reservasi",
    "/dashboard/shift",
  ],
  waiter: ["/dashboard", "/dashboard/pesanan", "/dashboard/meja"],
}

async function cekHalamanAuth() {
  const jar = buatJar()
  const hasilAuth = {
    user: opsi.login.user,
    role: opsi.role,
    loginStatus: null,
    session: false,
    error: null,
    pages: [],
  }
  hasil.auth = hasilAuth

  try {
    const csrfRes = await fetch(`${opsi.base}/api/auth/csrf`, {
      signal: AbortSignal.timeout(opsi.timeoutMs),
    })
    jar.simpan(csrfRes)
    const csrf = await csrfRes.json()

    const body = new URLSearchParams({
      csrfToken: csrf.csrfToken,
      username: opsi.login.user,
      password: opsi.login.pass,
      callbackUrl: `${opsi.base}/dashboard`,
      json: "true",
    })
    const loginRes = await fetch(`${opsi.base}/api/auth/callback/credentials`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        cookie: jar.header(),
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(opsi.timeoutMs),
    })
    jar.simpan(loginRes)
    hasilAuth.loginStatus = loginRes.status
    hasilAuth.session = jar.punyaSession()

    if (!hasilAuth.session) {
      hasilAuth.error = `Login gagal (status ${loginRes.status})`
      return
    }

    const rute = RUTE_ROLE[opsi.role] || RUTE_ROLE.owner
    for (const path of rute) {
      const mulai = Date.now()
      try {
        const res = await fetch(`${opsi.base}${path}`, {
          headers: { cookie: jar.header() },
          redirect: "manual",
          signal: AbortSignal.timeout(opsi.timeoutMs),
        })
        hasilAuth.pages.push({
          path,
          status: res.status,
          ok: res.status === 200,
          ms: Date.now() - mulai,
        })
      } catch (error) {
        hasilAuth.pages.push({
          path,
          status: null,
          ok: false,
          ms: Date.now() - mulai,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  } catch (error) {
    hasilAuth.error = error instanceof Error ? error.message : String(error)
  }
}

await cekL3()
if (opsi.pages) await cekHalaman()
if (opsi.login) await cekHalamanAuth()

if (opsi.json) {
  console.log(JSON.stringify(hasil, null, 2))
} else {
  console.log(`Cache health — ${hasil.at}`)
  console.log(`Upstash : ${terkonfigurasi ? "terkonfigurasi" : "TIDAK terkonfigurasi (fail-open)"}`)
  if (terkonfigurasi) {
    console.log(`PING    : ${hasil.l3.ping ?? "-"}${hasil.l3.error ? ` (error: ${hasil.l3.error})` : ""}`)
    console.log(`Versi   : ${hasil.l3.versiKeys.length ? hasil.l3.versiKeys.join(", ") : "(belum ada key versi)"}`)
    if (opsi.keys) {
      const domains = {}
      for (const { key } of hasil.l3.cacheKeys) {
        const domain = key.split(":")[2] || "?"
        domains[domain] = (domains[domain] || 0) + 1
      }
      console.log(`Keys    : ${hasil.l3.cacheKeys.length} ${Object.keys(domains).length ? JSON.stringify(domains) : ""}`)
    }
    if (opsi.write) {
      console.log(`Write   : ${hasil.l3.writeOk ? "OK" : "GAGAL"} (ttl ${hasil.l3.ttl ?? "-"}s)`)
    }
  }
  if (opsi.pages) {
    console.log("\nHalaman:")
    for (const p of hasil.pages) {
      console.log(`  ${p.ok ? "OK " : "ERR"} ${String(p.status ?? "-").padStart(3)}  ${p.path} (${p.ms}ms)${p.error ? ` — ${p.error}` : ""}`)
    }
  }
  if (hasil.auth) {
    const a = hasil.auth
    console.log(`\nLogin   : ${a.user} (${a.role}) status=${a.loginStatus ?? "-"} session=${a.session ? "OK" : "TIDAK"}`)
    if (a.error) console.log(`  error : ${a.error}`)
    for (const p of a.pages) {
      console.log(`  ${p.ok ? "OK " : "ERR"} ${String(p.status ?? "-").padStart(3)}  ${p.path} (${p.ms}ms)${p.error ? ` — ${p.error}` : ""}`)
    }
  }
}

const gagal =
  hasil.l3.error ||
  (terkonfigurasi && hasil.l3.ping !== "PONG") ||
  (opsi.write && hasil.l3.writeOk === false) ||
  hasil.pages.some((p) => !p.ok) ||
  (opsi.login && (hasil.auth.error || !hasil.auth.session || hasil.auth.pages.some((p) => !p.ok)))

process.exit(gagal ? 1 : 0)

import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { auth } from "@/lib/auth"
import { COOKIE_PERANGKAT } from "@/lib/sesi"
import type { RoleUser } from "@/types"

const ALL_ROLES: readonly RoleUser[] = ["owner", "cashier", "waiter", "kitchen", "gudang"]

// Route access mapping: which roles can access which dashboard paths
const roleRouteAccess: Record<string, RoleUser[]> = {
  "/dashboard": ["owner", "cashier", "waiter", "kitchen", "gudang"],
  "/dashboard/pesanan": ["owner", "cashier", "waiter", "kitchen"],
  "/dashboard/kasir": ["owner", "cashier"],
  "/dashboard/menu": ["owner", "kitchen"],
  "/dashboard/stok-bahan": ["gudang"],
  "/dashboard/meja": ["owner", "cashier", "waiter"],
  "/dashboard/reservasi": ["cashier"],
  "/dashboard/users": ["owner"],
  "/dashboard/laporan": ["owner"],
  "/dashboard/logging": ["owner"],
  "/dashboard/testing": ["owner"],
  "/dashboard/shift": ["owner", "cashier"],
  "/dashboard/pengaturan": ["owner"],
}

// Root segments that belong to the app, not to the customer token route
const RESERVED_ROOT_SEGMENTS = new Set([
  "dashboard",
  "login",
  "reset-password",
  "api",
])

// Public pages that never need a session
const PUBLIC_ROUTES = ["/", "/login", "/reset-password"]

// Customer reservation routes (tanpa login): /reservasi/[kodeAkses],
// /reservasi/[kodeAkses]/cek (halaman cek reservasi), /reservasi/status (legacy redirect)
const RESERVASI_PUBLIC_PATTERN = /^\/reservasi(\/[^/]+(\/cek)?)?$/

// Customer kiosk routes: /[tokenMeja], /[tokenMeja]/pesanan, /[tokenMeja]/checkout, ...
const CUSTOMER_TOKEN_PATTERN = /^[a-zA-Z0-9-]+$/
const CUSTOMER_SUBPATH_PATTERN =
  /^(pesanan|checkout|pembayaran|pembayaran-langkah)(\/.*)?$/

// Server Actions are POST requests to the page route. Redirecting one to an
// HTML page makes the client throw "An unexpected response was received from
// the server." Bypass only routes whose Server Actions already enforce auth
// themselves, so unauthorised calls still get a normal action error.
const SERVER_ACTION_BYPASS = new Set(["/dashboard/reservasi"])

function isRoleUser(value: unknown): value is RoleUser {
  return (
    typeof value === "string" &&
    (ALL_ROLES as readonly string[]).includes(value)
  )
}

function normalizeRoleValue(value: unknown): RoleUser | undefined {
  if (typeof value !== "string") return undefined
  const lowered = value.toLowerCase()
  const canonical = lowered === "kasir" ? "cashier" : lowered
  return isRoleUser(canonical) ? canonical : undefined
}

function getRouteRole(pathname: string): RoleUser[] | null {
  // Exact match first
  if (roleRouteAccess[pathname]) return roleRouteAccess[pathname]

  // Prefix match, longest route wins (e.g. /dashboard/kasir/pesanan-baru/456
  // -> /dashboard/kasir, not /dashboard)
  let matched: string | null = null
  for (const route of Object.keys(roleRouteAccess)) {
    if (!pathname.startsWith(route + "/")) continue
    if (matched === null || route.length > matched.length) {
      matched = route
    }
  }

  return matched ? roleRouteAccess[matched] : null
}

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_ROUTES.includes(pathname)) return true
  if (/^\/reset-password\/[^/]+$/.test(pathname)) return true
  if (RESERVASI_PUBLIC_PATTERN.test(pathname)) return true

  const segments = pathname.split("/").filter(Boolean)
  if (segments.length === 0) return false

  const [root, ...rest] = segments
  if (RESERVED_ROOT_SEGMENTS.has(root)) return false
  if (!CUSTOMER_TOKEN_PATTERN.test(root)) return false

  return rest.length === 0 || CUSTOMER_SUBPATH_PATTERN.test(rest.join("/"))
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const session = await auth()
  const isLoggedIn = !!session?.user
  const rawRole = session?.user?.role
  const userRole: RoleUser | undefined = normalizeRoleValue(rawRole)
  const hasValidRole = userRole !== undefined
  const takenOver = session?.user?.takenOver === true
  const isServerAction =
    request.method === "POST" && request.headers.has("next-action")
  const bypassServerAction =
    isServerAction && SERVER_ACTION_BYPASS.has(pathname)

  // Server Action: beri kesempatan action sendiri mengembalikan error auth
  // (bukan redirect HTML yang membuat client melempar E394).
  if (bypassServerAction) {
    const res = NextResponse.next()
    if (takenOver) {
      for (const cookie of request.cookies.getAll()) {
        if (cookie.name.startsWith("authjs.") || cookie.name.startsWith("__Secure-authjs.")) {
          res.cookies.delete(cookie.name)
        }
      }
    }
    return res
  }

  // Sesi ini sudah digantikan login dari perangkat lain -> hapus cookie sesi
  // lalu arahkan ke login. Dikecualikan untuk halaman login itu sendiri supaya
  // tidak terjadi redirect loop. Route publik (termasuk halaman customer/token meja)
  // tetap boleh diakses; cookie sesi saja yang dibersihkan.
  if (takenOver && pathname !== "/login") {
    const res = isPublicRoute(pathname)
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/login?takenOver=1", request.url))
    for (const cookie of request.cookies.getAll()) {
      if (cookie.name.startsWith("authjs.") || cookie.name.startsWith("__Secure-authjs.")) {
        res.cookies.delete(cookie.name)
      }
    }
    if (!isPublicRoute(pathname)) return res
    // public route: lanjut dengan cookie perangkat di bawah
    if (!request.cookies.get(COOKIE_PERANGKAT)) {
      res.cookies.set(COOKIE_PERANGKAT, crypto.randomUUID(), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      })
    }
    return res
  }

  // Belum login dan bukan route publik -> ke halaman login
  if (!isLoggedIn && !isPublicRoute(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  // Sudah login dengan role valid -> akses /login dialihkan ke dashboard
  if (isLoggedIn && hasValidRole && pathname === "/login" && !takenOver) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  // Role-based access: cek apakah user punya akses ke route ini
  const allowedRoles = getRouteRole(pathname)
  if (allowedRoles) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    if (!userRole || !allowedRoles.includes(userRole)) {
      // Role tidak dikenal -> keluar dari dashboard.
      if (!userRole) {
        return NextResponse.redirect(new URL("/login", request.url))
      }
      // Role dikenal tapi tidak punya akses halaman ini (mis. waiter -> shift).
      return NextResponse.redirect(new URL("/dashboard", request.url))
    }
  }

  const response = NextResponse.next()

  // Penanda perangkat, dipakai untuk mendeteksi login dari perangkat lain.
  if (!request.cookies.get(COOKIE_PERANGKAT)) {
    response.cookies.set(COOKIE_PERANGKAT, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    })
  }

  return response
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
}

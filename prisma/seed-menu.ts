import "dotenv/config"
import { PrismaClient, Prisma, LokasiMenu } from "@prisma/client"

const prisma = new PrismaClient()

/**
 * Seed data menu + kategori Resto/Cafe.
 *
 * ⚠️ ATURAN (lihat AGENTS.md & SECURITY.md):
 * - TIDAK ada DELETE / deleteMany / truncate. Hanya UPSERT.
 * - Kategori & menu yang sudah ada di database TIDAK dihapus, hanya
 *   dilengkapi (icon, lokasi, harga) bila datanya memang belum sesuai.
 * - Menu dengan nama yang sudah dipakai kategori lokasi lain TIDAK dipindah
 *   (dilewati + dilaporkan) supaya tidak diam-diam mengubah tampilan kiosk.
 *
 * Jalankan: npm run seed-menu
 */

type KategoriSeed = {
  namaKategori: string
  lokasi: LokasiMenu
  icon: string
}

type MenuSeed = {
  namaMenu: string
  harga: number
  deskripsi: string
  kategori: string
  detailMenu?: string
  stokManual?: number
}

const KATEGORI_SEED: KategoriSeed[] = [
  { namaKategori: "Makanan", lokasi: "resto", icon: "Utensils" },
  { namaKategori: "Minuman", lokasi: "resto", icon: "GlassWater" },
  { namaKategori: "Camilan", lokasi: "resto", icon: "Cookie" },
  { namaKategori: "Cafe", lokasi: "cafe", icon: "Coffee" },
  { namaKategori: "Paket Ramadhan", lokasi: "cafe", icon: "Package" },
]

const MENU_CAFE_SEED: MenuSeed[] = [
  {
    namaMenu: "Espresso",
    harga: 12000,
    deskripsi: "Single shot espresso house blend, pahit bersih",
    kategori: "Cafe",
    detailMenu: "kopi, pahit, panas",
    stokManual: 40,
  },
  {
    namaMenu: "Americano",
    harga: 14000,
    deskripsi: "Espresso dengan air panas, ringan dan menyegarkan",
    kategori: "Cafe",
    detailMenu: "kopi, pahit, panas",
    stokManual: 40,
  },
  {
    namaMenu: "Cappuccino",
    harga: 18000,
    deskripsi: "Espresso, susu steamed, dan foam lembut",
    kategori: "Cafe",
    detailMenu: "kopi, susu, gurih, panas",
    stokManual: 35,
  },
  {
    namaMenu: "Cafe Susu Gula Aren",
    harga: 17000,
    deskripsi: "Espresso dengan susu gula aren khas Pringsewu",
    kategori: "Cafe",
    detailMenu: "kopi, susu, manis, dingin",
    stokManual: 50,
  },
  {
    namaMenu: "Latte",
    harga: 18000,
    deskripsi: "Espresso dengan susu steamed berlemak",
    kategori: "Cafe",
    detailMenu: "kopi, susu, gurih, panas",
    stokManual: 35,
  },
  {
    namaMenu: "Mocha",
    harga: 19000,
    deskripsi: "Espresso, cokelat, dan susu steamed",
    kategori: "Cafe",
    detailMenu: "kopi, cokelat, susu, manis, panas",
    stokManual: 30,
  },
  {
    namaMenu: "Caramel Macchiato",
    harga: 22000,
    deskripsi: "Espresso, vanila, susu, dan drizzle karamel",
    kategori: "Cafe",
    detailMenu: "kopi, susu, karamel, manis, dingin",
    stokManual: 30,
  },
  {
    namaMenu: "Matcha Latte",
    harga: 20000,
    deskripsi: "Matcha premium dengan susu steamed",
    kategori: "Cafe",
    detailMenu: "matcha, susu, pahit-manis, panas",
    stokManual: 30,
  },
  {
    namaMenu: "Iced Coffee",
    harga: 16000,
    deskripsi: "Espresso dituang es batu, segar dan pahit",
    kategori: "Cafe",
    detailMenu: "kopi, pahit, dingin",
    stokManual: 40,
  },
  {
    namaMenu: "Iced Matcha",
    harga: 19000,
    deskripsi: "Matcha premium dengan susu dan es",
    kategori: "Cafe",
    detailMenu: "matcha, susu, dingin",
    stokManual: 30,
  },
  {
    namaMenu: "Kopi Susu Gula Aren",
    harga: 18000,
    deskripsi: "Kopi tubruk, susu kental manis, dan gula aren",
    kategori: "Cafe",
    detailMenu: "kopi, susu, gula aren, manis, dingin",
    stokManual: 60,
  },
  {
    namaMenu: "Es Kopi Susu Salted Caramel",
    harga: 23000,
    deskripsi: "Espresso, susu fresh, karamel asin, dan es",
    kategori: "Cafe",
    detailMenu: "kopi, susu, karamel, asin-manis, dingin",
    stokManual: 40,
  },
  {
    namaMenu: "Es Kopi Cokelat",
    harga: 21000,
    deskripsi: "Espresso dipadukan cokelat dan susu dingin",
    kategori: "Cafe",
    detailMenu: "kopi, cokelat, susu, manis, dingin",
    stokManual: 35,
  },
  {
    namaMenu: "Vanilla Latte",
    harga: 20000,
    deskripsi: "Espresso, sirup vanila, dan susu steamed",
    kategori: "Cafe",
    detailMenu: "kopi, susu, vanila, manis, panas",
    stokManual: 30,
  },
  {
    namaMenu: "Affogato",
    harga: 22000,
    deskripsi: "Es krim vanila disiram hot espresso",
    kategori: "Cafe",
    detailMenu: "kopi, susu, manis, dingin",
    stokManual: 20,
  },
  {
    namaMenu: "Es Teh Manis",
    harga: 8000,
    deskripsi: "Teh dingin-manis, cocok menemani santai",
    kategori: "Cafe",
    detailMenu: "teh, manis, dingin",
    stokManual: 80,
  },
  {
    namaMenu: "Teh Tarik",
    harga: 12000,
    deskripsi: "Teh susu ditarik kental dan berbusa",
    kategori: "Cafe",
    detailMenu: "teh, susu, manis, panas",
    stokManual: 40,
  },
  {
    namaMenu: "Taro Milk Tea",
    harga: 16000,
    deskripsi: "Milk tea taro dengan susu fresh",
    kategori: "Cafe",
    detailMenu: "taro, susu, manis, dingin",
    stokManual: 30,
  },
  {
    namaMenu: "Brown Sugar Milk Tea",
    harga: 18000,
    deskripsi: "Milk tea dengan gula merah dan tapioka",
    kategori: "Cafe",
    detailMenu: "teh, susu, gula aren, manis, dingin",
    stokManual: 30,
  },
  {
    namaMenu: "Hot Chocolate",
    harga: 18000,
    deskripsi: "Cokelat hangat pekat dengan susu",
    kategori: "Cafe",
    detailMenu: "cokelat, susu, manis, panas",
    stokManual: 30,
  },
  {
    namaMenu: "Croissant",
    harga: 15000,
    deskripsi: "Croissant mentega oven fresh, renyah berlapis",
    kategori: "Cafe",
    detailMenu: "pastry, mentega, gurih",
    stokManual: 25,
  },
  {
    namaMenu: "Croissant Cokelat",
    harga: 18000,
    deskripsi: "Croissant dengan isian cokelat lumer",
    kategori: "Cafe",
    detailMenu: "pastry, cokelat, manis",
    stokManual: 20,
  },
  {
    namaMenu: "Bolu Kukus",
    harga: 12000,
    deskripsi: "Bolu kukus khas Pringsewu, lembut dan manis",
    kategori: "Cafe",
    detailMenu: "kue, manis",
    stokManual: 25,
  },
  {
    namaMenu: "Donut Gula",
    harga: 14000,
    deskripsi: "Donut goreng empuk dengan taburan gula",
    kategori: "Cafe",
    detailMenu: "kue, manis",
    stokManual: 25,
  },
  {
    namaMenu: "Sandwich Ayam",
    harga: 22000,
    deskripsi: "Sandwich roti gambang dengan isi ayam dan sayur",
    kategori: "Cafe",
    detailMenu: "roti, ayam, gurih",
    stokManual: 20,
  },
  {
    namaMenu: "French Fries",
    harga: 16000,
    deskripsi: "Kentang goreng renyah dengan saus",
    kategori: "Cafe",
    detailMenu: "kentang, gurih, renyah",
    stokManual: 25,
  },
]

const MENU_PAKET_SEED: MenuSeed[] = [
  {
    namaMenu: "Paket Puasa Lengkap",
    harga: 25000,
    deskripsi: "Nasi, sup ayam, sayur lodeh, dan es teh",
    kategori: "Paket Ramadhan",
    detailMenu: "nasi, ayam, berkuah, paket",
    stokManual: 30,
  },
  {
    namaMenu: "Paket Puasa Ringan",
    harga: 18000,
    deskripsi: "Nasi, telur balado, sayur asinan, dan es teh",
    kategori: "Paket Ramadhan",
    detailMenu: "nasi, telur, pedas, paket",
    stokManual: 30,
  },
  {
    namaMenu: "Paket Sahur Komplit",
    harga: 22000,
    deskripsi: "Nasi goreng, telur mata sapi, sop, dan kopi",
    kategori: "Paket Ramadhan",
    detailMenu: "nasi, telur, kopi, paket",
    stokManual: 30,
  },
  {
    namaMenu: "Paket Ramadan Kare",
    harga: 28000,
    deskripsi: "Nasi, kare ayam, sup, dan es campur",
    kategori: "Paket Ramadhan",
    detailMenu: "nasi, ayam, kare, berkuah, paket",
    stokManual: 30,
  },
]

async function upsertKategori(seed: KategoriSeed) {
  // Cari kategori AKTIF dengan nama case-insensitive, supaya kategori yang
  // tersimpan dengan huruf kecil (mis. "paket ramadhan") tidak jadi duplikat
  // dan kategori soft-deleted tidak ikut ter-update.
  const existing = await prisma.kategoriMenu.findFirst({
    where: {
      deletedAt: null,
      namaKategori: { equals: seed.namaKategori, mode: "insensitive" },
    },
  })

  const kategori = existing
    ? await prisma.kategoriMenu.update({
        where: { id: existing.id },
        data: {
          namaKategori: seed.namaKategori,
          lokasi: seed.lokasi,
          icon: seed.icon,
          deletedAt: null,
        },
      })
    : await prisma.kategoriMenu.create({
        data: {
          namaKategori: seed.namaKategori,
          lokasi: seed.lokasi,
          icon: seed.icon,
        },
      })

  const aksi = !existing
    ? "dibuat"
    : existing.namaKategori !== seed.namaKategori ||
      existing.lokasi !== seed.lokasi ||
      existing.icon !== seed.icon ||
      existing.deletedAt
      ? "diperbarui"
      : "sama"

  return { kategori, aksi }
}

async function upsertMenu(seed: MenuSeed, kategoriId: number, lokasiKategori: LokasiMenu) {
  const existing = await prisma.menu.findUnique({
    where: { namaMenu: seed.namaMenu },
    include: { kategori: true },
  })

  // Nama menu sudah dipakai kategori dengan lokasi lain -> jangan dipindah diam-diam.
  if (existing && existing.kategori.lokasi !== lokasiKategori) {
    return { aksi: "dilewati" as const, namaMenu: seed.namaMenu }
  }

  await prisma.menu.upsert({
    where: { namaMenu: seed.namaMenu },
    update: {
      harga: new Prisma.Decimal(seed.harga),
      deskripsi: seed.deskripsi,
      detailMenu: seed.detailMenu ?? null,
      kategoriId,
      statusMenu: "tersedia",
      deletedAt: null,
    },
    create: {
      namaMenu: seed.namaMenu,
      harga: new Prisma.Decimal(seed.harga),
      deskripsi: seed.deskripsi,
      detailMenu: seed.detailMenu ?? null,
      stokManual: seed.stokManual ?? 0,
      kategoriId,
      statusMenu: "tersedia",
    },
  })

  return {
    aksi: (existing ? "diperbarui" : "dibuat") as "diperbarui" | "dibuat",
    namaMenu: seed.namaMenu,
  }
}

async function main() {
  console.log("=== Seed kategori menu (resto & cafe) ===")

  const kategoriMap = new Map<string, number>()
  const lokasiMap = new Map<string, LokasiMenu>()

  for (const seed of KATEGORI_SEED) {
    const { kategori, aksi } = await upsertKategori(seed)
    kategoriMap.set(seed.namaKategori, kategori.id)
    lokasiMap.set(seed.namaKategori, seed.lokasi)
    console.log(`  ${aksi.padEnd(11)} ${seed.namaKategori} (${seed.lokasi}) icon=${seed.icon}`)
  }

  console.log("\n=== Seed menu ===")
  for (const daftarSeed of [MENU_CAFE_SEED, MENU_PAKET_SEED]) {
    for (const seed of daftarSeed) {
      const kategoriId = kategoriMap.get(seed.kategori)
      if (!kategoriId) continue
      const lokasiKategori = lokasiMap.get(seed.kategori)!
      const { aksi, namaMenu } = await upsertMenu(seed, kategoriId, lokasiKategori)
      console.log(
        `  ${aksi.padEnd(11)} ${namaMenu.padEnd(22)} Rp${seed.harga.toLocaleString("id-ID")}`
      )
    }
  }

  console.log("\n=== Ringkasan ===")
  const kategori = await prisma.kategoriMenu.findMany({
    where: { deletedAt: null },
    orderBy: [{ lokasi: "asc" }, { namaKategori: "asc" }],
    select: {
      id: true,
      namaKategori: true,
      lokasi: true,
      icon: true,
      _count: { select: { menus: { where: { deletedAt: null } } } },
    },
  })
  for (const k of kategori) {
    console.log(
      `  ${k.lokasi.padEnd(6)} ${k.namaKategori.padEnd(18)} icon=${String(k.icon).padEnd(11)} menu=${k._count.menus}`
    )
  }

  const totalMenu = await prisma.menu.count({ where: { deletedAt: null } })
  console.log(`\nTotal menu aktif: ${totalMenu}`)
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error("ERROR:", e)
    await prisma.$disconnect()
    process.exit(1)
  })

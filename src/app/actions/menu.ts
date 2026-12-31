'use server';

import prisma from '@/lib/prisma';
import { JenisTagMenu, KategoriMenu, LokasiMenu, StatusMenu } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { cachedJSON, bumpVersi } from '@/lib/cache';
import { buatHasilHalaman, opsiHalaman, type HasilHalaman, type OpsiHalaman } from '@/lib/paginasi';
import { deleteAllMenuFotos } from './menu-foto';
import { createLog } from '@/lib/log';
import { generateDeskripsiMenuGemini } from '@/lib/gemini';


export type TagMenuInfo = {
  id: number;
  namaTag: string;
  slug: string;
  jenis: JenisTagMenu;
  aktif?: boolean;
};

type KategoriMenuCache = Omit<KategoriMenu, 'createdAt' | 'updatedAt' | 'deletedAt' | 'cetakCopyMinuman'> & {
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  deletedAt: Date | string | null;
  cetakCopyMinuman?: boolean;
};

export type MenuWithKategori = {
  id: number;
  namaMenu: string;
  deskripsi: string | null;
  harga: number;
  kategoriId: number;
  statusMenu: StatusMenu;
  stokManual?: number;
  detailMenu?: string | null;
  tagIds?: number[];
  tags?: TagMenuInfo[];
  createdAt: Date | string;
  updatedAt: Date | string | null;
  deletedAt: Date | string | null;
  kategori: KategoriMenuCache;
  fotoUrl: string | null;
  fotoUrls?: string[];
  adaResep?: boolean;
  resepLengkap?: boolean;
  porsiTersedia?: number;
  bahanPembatas?: string[];
};

export type CreateMenuInput = {
  namaMenu: string;
  deskripsi?: string;
  harga: number;
  kategoriId: number;
  statusMenu?: StatusMenu;
  stokManual?: number;
  detailMenu?: string | null;
  tagIds?: number[];
};

export type UpdateMenuInput = Partial<CreateMenuInput> & { id: number };

export async function getMenus(): Promise<MenuWithKategori[]>
export async function getMenus(halaman: OpsiHalaman): Promise<HasilHalaman<MenuWithKategori>>
export async function getMenus(halaman?: OpsiHalaman): Promise<MenuWithKategori[] | HasilHalaman<MenuWithKategori>> {
  const session = await auth()
  if (!session?.user) {
    throw new Error("Unauthorized")
  }
  const bisaLihatFlag = session.user.role === 'owner'
  const p = opsiHalaman(halaman)
  const f = halaman?.filter
  const where: Prisma.MenuWhereInput = {
    deletedAt: null,
    ...(f?.search
      ? {
          OR: [
            { namaMenu: { contains: f.search, mode: 'insensitive' } },
            { deskripsi: { contains: f.search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(f?.kategoriId && f.kategoriId !== 'all' && !Number.isNaN(Number(f.kategoriId))
      ? { kategoriId: Number(f.kategoriId) }
      : {}),
    ...(f?.lokasi && f.lokasi !== 'all' ? { kategori: { lokasi: f.lokasi as LokasiMenu } } : {}),
    ...(f?.status && f.status !== 'all' ? { statusMenu: f.status as StatusMenu } : {}),
  }
  return cachedJSON(
    {
      domain: 'menu',
      key: halaman
        ? `dashboard-list:${bisaLihatFlag ? 'owner' : 'staff'}:p${p.halaman}:${p.ukuran}:${JSON.stringify(f ?? {})}`
        : `dashboard-list:${bisaLihatFlag ? 'owner' : 'staff'}`,
      ttl: 60,
    },
    () => ambilMenus(bisaLihatFlag, halaman ? p : undefined, where)
  )
}

async function ambilMenus(
  bisaLihatFlag: boolean,
  p?: ReturnType<typeof opsiHalaman>,
  where: Prisma.MenuWhereInput = { deletedAt: null }
): Promise<MenuWithKategori[] | HasilHalaman<MenuWithKategori>> {
  const [menus, total] = await Promise.all([
    prisma.menu.findMany({
      where,
      select: {
        id: true,
        namaMenu: true,
        deskripsi: true,
        harga: true,
        kategoriId: true,
        statusMenu: true,
        stokManual: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
        kategori: true,
        detailMenu: true,
        menuTags: {
          select: {
            tag: { select: { id: true, namaTag: true, slug: true, jenis: true } },
          },
        },
        menuFoto: {
          select: {
            id: true,
            fotoUrl: true,
            urutan: true,
          },
          orderBy: { urutan: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      ...(p ? { skip: p.skip, take: p.take } : {}),
    }),
    p ? prisma.menu.count({ where }) : Promise.resolve(0),
  ]);
  const data = menus.map((m) => {
    const kategori: KategoriMenuCache = { ...m.kategori }
    if (!bisaLihatFlag) delete kategori.cetakCopyMinuman
    return {
      ...m,
      kategori,
      harga: Number(m.harga),
      detailMenu: m.detailMenu,
      tagIds: m.menuTags.map((item) => item.tag.id),
      tags: m.menuTags.map((item) => item.tag),
      fotoUrl: m.menuFoto[0]?.fotoUrl || null,
      fotoUrls: m.menuFoto.map(f => f.fotoUrl),
      adaResep: false,
      resepLengkap: true,
      porsiTersedia: 0,
      bahanPembatas: [],
    };
  });
  return p ? buatHasilHalaman(data, total, p.halaman, p.ukuran) : data;
}

export async function getKategoriMenus(): Promise<KategoriMenuCache[]> {
  const session = await auth()
  const bisaLihatFlag = session?.user?.role === 'owner'
  const daftar = await cachedJSON(
    { domain: 'kategori', key: `list:${bisaLihatFlag ? 'owner' : 'public'}`, ttl: 300 },
    () =>
      prisma.kategoriMenu.findMany({
        where: { deletedAt: null },
        orderBy: { namaKategori: 'asc' },
      })
  )
  if (bisaLihatFlag) return daftar
  return daftar.map((k) => {
    const salinan: KategoriMenuCache = { ...k }
    delete salinan.cetakCopyMinuman
    return salinan
  })
}

async function requireOwner() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'owner') {
    throw new Error("Unauthorized")
  }
}

async function requireOwnerOrKitchen() {
  const session = await auth()
  if (!session?.user) {
    throw new Error("Unauthorized")
  }
  if (session.user.role !== 'owner' && session.user.role !== 'kitchen') {
    throw new Error("Unauthorized")
  }
  return session
}

async function tagIdsValid(tagIds: number[] | undefined): Promise<number[]> {
  if (!Array.isArray(tagIds) || tagIds.length === 0) return []
  const unik = [...new Set(tagIds.filter((id) => Number.isInteger(id) && id > 0))].slice(0, 20)
  if (unik.length === 0) return []
  const aktif = await prisma.tagMenu.findMany({
    where: { id: { in: unik }, aktif: true, deletedAt: null },
    select: { id: true },
  })
  const tersedia = new Set(aktif.map((tag) => tag.id))
  return unik.filter((id) => tersedia.has(id))
}

export async function getTagMenus(): Promise<TagMenuInfo[]> {
  return cachedJSON(
    { domain: 'tag', key: 'aktif', ttl: 300 },
    () =>
      prisma.tagMenu.findMany({
        where: { aktif: true, deletedAt: null },
        select: { id: true, namaTag: true, slug: true, jenis: true },
        orderBy: { namaTag: 'asc' },
      })
  );
}

function slugTag(nama: string): string {
  return nama
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export async function createTagMenu(data: { namaTag: string; jenis?: JenisTagMenu }) {
  await requireOwner()
  const namaTag = data.namaTag?.trim()
  if (!namaTag) return { error: 'Nama tag wajib diisi' }
  if (namaTag.length > 40) return { error: 'Nama tag maksimal 40 karakter' }

  const slug = slugTag(namaTag)
  if (!slug) return { error: 'Nama tag tidak valid' }

  const existing = await prisma.tagMenu.findFirst({
    where: { OR: [{ namaTag }, { slug }] },
  })
  if (existing && existing.aktif && !existing.deletedAt) {
    return { error: 'Tag dengan nama ini sudah ada. Pilih tag tersebut di form menu.' }
  }

  if (existing) {
    await prisma.tagMenu.update({
      where: { id: existing.id },
      data: { namaTag, slug, jenis: data.jenis ?? 'lainnya', aktif: true, deletedAt: null },
    })
  } else {
    await prisma.tagMenu.create({
      data: { namaTag, slug, jenis: data.jenis ?? 'lainnya' },
    })
  }

  revalidatePath('/dashboard/menu')
  await bumpVersi('tag', 'menu')
  return { success: true }
}

export async function updateTagMenu(id: number, data: { namaTag: string; jenis?: JenisTagMenu; aktif?: boolean }) {
  await requireOwner()
  const namaTag = data.namaTag?.trim()
  if (!namaTag) return { error: 'Nama tag wajib diisi' }
  if (namaTag.length > 40) return { error: 'Nama tag maksimal 40 karakter' }

  const slug = slugTag(namaTag)
  if (!slug) return { error: 'Nama tag tidak valid' }

  const duplicate = await prisma.tagMenu.findFirst({
    where: { id: { not: id }, OR: [{ namaTag }, { slug }] },
  })
  if (duplicate) {
    return { error: 'Tag dengan nama atau slug ini sudah ada. Pilih tag tersebut atau gunakan nama lain.' }
  }

  await prisma.tagMenu.update({
    where: { id },
    data: {
      namaTag,
      slug,
      jenis: data.jenis ?? 'lainnya',
      aktif: data.aktif ?? true,
      deletedAt: data.aktif === false ? new Date() : null,
    },
  })
  revalidatePath('/dashboard/menu')
  await bumpVersi('tag', 'menu')
  return { success: true }
}

export async function deleteTagMenu(id: number) {
  await requireOwner()
  await prisma.tagMenu.update({
    where: { id },
    data: { deletedAt: new Date(), aktif: false },
  })
  revalidatePath('/dashboard/menu')
  await bumpVersi('tag', 'menu')
  return { success: true }
}

export async function createMenu(data: CreateMenuInput) {
  await requireOwnerOrKitchen()
  // Validation
  if (!data.namaMenu?.trim()) {
    return { error: "Nama menu wajib diisi" }
  }
  if (data.harga <= 0) {
    return { error: "Harga harus lebih dari 0" }
  }

  const stokManual = data.stokManual === undefined
    ? 0
    : Math.max(0, Math.floor(Number(data.stokManual)))
  const statusMenu = data.statusMenu && data.statusMenu !== 'nonaktif'
    ? (stokManual > 0 ? 'tersedia' : 'habis')
    : (data.statusMenu || 'tersedia')

  const tagIds = await tagIdsValid(data.tagIds)
  const menu = await prisma.$transaction(async (tx) => {
    const dibuat = await tx.menu.create({
      data: {
        namaMenu: data.namaMenu,
        deskripsi: data.deskripsi,
        harga: new Prisma.Decimal(data.harga),
        kategoriId: data.kategoriId,
        statusMenu,
        stokManual,
        detailMenu: data.detailMenu?.trim() || null,
      },
    })
    if (tagIds.length > 0) {
      await tx.menuTag.createMany({
        data: tagIds.map((tagId) => ({ menuId: dibuat.id, tagId })),
      })
    }
    return dibuat
  });
  revalidatePath('/dashboard/menu');
  await bumpVersi('menu', 'tag');
  // Jangan return row Prisma mentah: `harga` bertipe Decimal dan tidak bisa
  // diserialisasi ke Client Component ("Decimal objects are not supported").
  return { id: menu.id };
}

export async function updateMenu(data: UpdateMenuInput) {
  await requireOwnerOrKitchen()
  const { id, namaMenu, deskripsi, kategoriId, statusMenu, harga, stokManual, detailMenu, tagIds } = data;

  // Validation
  if (namaMenu !== undefined && !namaMenu?.trim()) {
    return { error: "Nama menu tidak boleh kosong" }
  }
  if (harga !== undefined && harga <= 0) {
    return { error: "Harga harus lebih dari 0" }
  }

  const nextStok = stokManual !== undefined
    ? Math.max(0, Math.floor(Number(stokManual)))
    : undefined
  const nextStatus = statusMenu && statusMenu !== 'nonaktif' && nextStok !== undefined
    ? (nextStok > 0 ? 'tersedia' : 'habis')
    : statusMenu

  const tagIdsValidated = tagIds === undefined ? undefined : await tagIdsValid(tagIds)

  await prisma.$transaction(async (tx) => {
    await tx.menu.update({
      where: { id },
      data: {
        namaMenu,
        deskripsi,
        kategoriId,
        statusMenu: nextStatus,
        harga: harga !== undefined ? new Prisma.Decimal(harga) : undefined,
        stokManual: nextStok,
        detailMenu: detailMenu !== undefined ? (detailMenu?.trim() || null) : undefined,
      },
    })

    if (tagIdsValidated) {
      await tx.menuTag.deleteMany({ where: { menuId: id } })
      if (tagIdsValidated.length > 0) {
        await tx.menuTag.createMany({
          data: tagIdsValidated.map((tagId) => ({ menuId: id, tagId })),
        })
      }
    }
  });
  revalidatePath('/dashboard/menu');
  await bumpVersi('menu', 'tag');
}

function deskripsiTemplate(data: {
  namaMenu: string;
  detailMenu?: string;
  tags: { nama: string; jenis: string }[];
}): string {
  const bahan = data.tags.filter((tag) => tag.jenis === 'bahan').map((tag) => tag.nama);
  const rasa = data.tags.filter((tag) => tag.jenis === 'rasa').map((tag) => tag.nama);
  const karakter = data.tags.filter((tag) => tag.jenis === 'karakter').map((tag) => tag.nama);
  const bagian: string[] = [];

  if (bahan.length) bagian.push(bahan.join(', '));
  if (rasa.length) bagian.push(`rasa ${rasa.join(' dan ')}`);
  if (karakter.length) bagian.push(karakter.join(' dan '));
  if (data.detailMenu?.trim()) bagian.push(data.detailMenu.trim());

  if (!bagian.length) return `${data.namaMenu} — menu dapur kami`.slice(0, 160);
  return `${data.namaMenu} dengan ${bagian.join(', ')}`.slice(0, 160);
}

export async function generateDeskripsiMenu(data: {
  namaMenu: string;
  kategoriId?: number;
  detailMenu?: string;
  tagIds: number[];
}): Promise<{ deskripsi?: string; error?: string }> {
  await requireOwnerOrKitchen();

  const namaMenu = data.namaMenu?.trim();
  if (!namaMenu) return { error: 'Nama menu wajib diisi untuk generate deskripsi' };

  const tags = data.tagIds.length
    ? await prisma.tagMenu.findMany({
        where: { id: { in: data.tagIds }, deletedAt: null },
        select: { namaTag: true, jenis: true },
      })
    : [];
  const tagList = tags.map((tag) => ({ nama: tag.namaTag, jenis: tag.jenis }));
  const kategori = data.kategoriId
    ? await prisma.kategoriMenu.findUnique({
        where: { id: data.kategoriId },
        select: { namaKategori: true },
      })
    : null;

  try {
    const contohMenu = await prisma.menu.findMany({
      where: { deletedAt: null, deskripsi: { not: null } },
      select: { deskripsi: true },
      take: 6,
      orderBy: { namaMenu: 'asc' },
    });
    const contohDeskripsi = contohMenu
      .map((menu) => menu.deskripsi?.trim())
      .filter((deskripsi): deskripsi is string => typeof deskripsi === 'string' && deskripsi.length <= 160);

    const deskripsi = await generateDeskripsiMenuGemini({
      namaMenu,
      namaKategori: kategori?.namaKategori,
      detailMenu: data.detailMenu,
      tags: tagList,
      contohDeskripsi,
    });
    return { deskripsi };
  } catch {
    return {
      deskripsi: deskripsiTemplate({
        namaMenu,
        detailMenu: data.detailMenu,
        tags: tagList,
      }),
    };
  }
}

export async function deleteMenu(id: number) {
  try {
    await requireOwner()
    // Delete all associated photos first
    await deleteAllMenuFotos(id);

    await prisma.menu.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    revalidatePath('/dashboard/menu');
    await bumpVersi('menu');
    return { success: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Gagal menghapus menu" }
  }
}

export async function toggleStatusMenu(id: number, status: StatusMenu) {
  await requireOwner()
  await prisma.menu.update({
    where: { id },
    data: { statusMenu: status },
  });
  revalidatePath('/dashboard/menu');
  await bumpVersi('menu');
}

export async function createKategori(data: { namaKategori: string; lokasi?: LokasiMenu; icon?: string | null; pilihanSuhu?: boolean; cetakCopyMinuman?: boolean }) {
  await requireOwner()
  const lokasi = data.lokasi ?? 'resto'
  const icon = data.icon?.trim() || null
  const pilihanSuhu = data.pilihanSuhu ?? false
  const cetakCopyMinuman = data.cetakCopyMinuman ?? false
  // Check if kategori with same name exists (including soft-deleted)
  const existing = await prisma.kategoriMenu.findFirst({
    where: {
      namaKategori: data.namaKategori,
    },
  });

  if (existing) {
    if (existing.deletedAt) {
      // Restore soft-deleted kategori
      await prisma.kategoriMenu.update({
        where: { id: existing.id },
        data: {
          deletedAt: null,
          namaKategori: data.namaKategori,
          lokasi,
          icon,
          pilihanSuhu,
          cetakCopyMinuman,
        },
      });
    } else {
      return { error: "Kategori dengan nama ini sudah ada" };
    }
  } else {
    // Create new kategori
    await prisma.kategoriMenu.create({
      data: { namaKategori: data.namaKategori, lokasi, icon, pilihanSuhu, cetakCopyMinuman },
    });
  }
  
  revalidatePath('/dashboard/menu');
  await bumpVersi('kategori', 'menu');
  return { success: true };
}

export async function updateKategori(id: number, data: { namaKategori: string; lokasi?: LokasiMenu; icon?: string | null; pilihanSuhu?: boolean; cetakCopyMinuman?: boolean }) {
  await requireOwner()
  // Check if namaKategori already exists (excluding current id, ONLY active ones)
  const existing = await prisma.kategoriMenu.findFirst({
    where: {
      namaKategori: data.namaKategori,
      id: { not: id },
      deletedAt: null, // Only check non-deleted categories
    },
  });

  if (existing) {
    return { error: "Kategori dengan nama ini sudah ada" };
  }

  const icon = data.icon?.trim() || null
  await prisma.kategoriMenu.update({
    where: { id },
    data: {
      namaKategori: data.namaKategori,
      lokasi: data.lokasi,
      icon,
      pilihanSuhu: data.pilihanSuhu ?? false,
      cetakCopyMinuman: data.cetakCopyMinuman ?? false,
    },
  });
  revalidatePath('/dashboard/menu');
  await bumpVersi('kategori', 'menu');
  return { success: true };
}

export async function deleteKategori(id: number) {
  await requireOwner()
  // Count active menus using this category
  const menuCount = await prisma.menu.count({
    where: { 
      kategoriId: id, 
      deletedAt: null // Only count non-deleted menus
    },
  });

  if (menuCount > 0) {
    return { error: `Kategori masih digunakan oleh ${menuCount} menu aktif` };
  }

  // Safe to soft delete
  await prisma.kategoriMenu.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  revalidatePath('/dashboard/menu');
  await bumpVersi('kategori', 'menu');
  return { success: true };
}

export async function updateStokMenuHarian(menuId: number, jumlah: number) {
  const session = await requireOwnerOrKitchen()
  if (jumlah < 0 || !Number.isInteger(jumlah)) {
    return { error: "Stok harus berupa angka tidak negatif" }
  }
  const menu = await prisma.menu.findUnique({
    where: { id: menuId },
    select: { id: true, statusMenu: true, namaMenu: true },
  })
  if (!menu) return { error: "Menu tidak ditemukan" }
  if (menu.statusMenu === 'nonaktif') {
    return { error: "Menu nonaktif tidak bisa diatur stok hariannya" }
  }

  let statusMenu = menu.statusMenu
  if (jumlah > 0) {
    statusMenu = 'tersedia'
  } else {
    statusMenu = 'habis'
  }

  await prisma.menu.update({
    where: { id: menuId },
    data: { stokManual: jumlah, statusMenu },
  })

  await createLog('UPDATE_ORDER_STATUS', `Atur stok harian ${menu.namaMenu} menjadi ${jumlah}`, session.user.id ? parseInt(session.user.id) : undefined)

  revalidatePath('/dashboard/menu')
  revalidatePath('/dashboard')
  await bumpVersi('menu')
  return { success: true }
}

async function applyStokHarian(jumlah: number, kategoriId?: number) {
  const session = await requireOwnerOrKitchen()
  if (jumlah < 0 || !Number.isInteger(jumlah)) {
    return { error: "Stok harus berupa angka tidak negatif" }
  }

  let kategoriNama = ''
  if (kategoriId !== undefined) {
    const kategori = await prisma.kategoriMenu.findFirst({
      where: { id: kategoriId, deletedAt: null },
      select: { namaKategori: true },
    })
    if (!kategori) {
      return { error: "Kategori tidak ditemukan" }
    }
    kategoriNama = kategori.namaKategori
  }

  const where: Prisma.MenuWhereInput = {
    deletedAt: null,
    statusMenu: { not: 'nonaktif' },
    ...(kategoriId !== undefined ? { kategoriId } : {}),
  }

  await prisma.menu.updateMany({
    where,
    data: {
      stokManual: jumlah,
      statusMenu: jumlah > 0 ? 'tersedia' : 'habis',
    },
  })

  const target = kategoriId !== undefined
    ? `kategori ${kategoriNama}`
    : 'semua menu (nonaktif dikecualikan)'

  await createLog('UPDATE_ORDER_STATUS', `Atur stok harian ${target} menjadi ${jumlah}`, session.user.id ? parseInt(session.user.id) : undefined)

  revalidatePath('/dashboard/menu')
  revalidatePath('/dashboard')
  await bumpVersi('menu')
  return { success: true }
}

export async function setAllStokMenuHarian(jumlah: number) {
  return applyStokHarian(jumlah)
}

export async function setStokMenuHarianByKategori(kategoriId: number, jumlah: number) {
  return applyStokHarian(jumlah, kategoriId)
}

export async function beriTagOtomatisMenuTanpaTag() {
  await requireOwner()
  const session = await auth()

  const [menuTanpaTag, tagAktif] = await Promise.all([
    prisma.menu.findMany({
      where: { deletedAt: null, menuTags: { none: {} } },
      select: {
        id: true,
        namaMenu: true,
        deskripsi: true,
        detailMenu: true,
        kategori: { select: { namaKategori: true } },
      },
    }),
    prisma.tagMenu.findMany({
      where: { aktif: true, deletedAt: null },
      select: { id: true, namaTag: true, slug: true },
    }),
  ])

  if (menuTanpaTag.length === 0) {
    return { success: true, diperbarui: 0, tagBaru: 0 }
  }

  const slugKeId = new Map(tagAktif.map((t) => [t.slug, t.id]))
  const slugFallback = new Map<number, { slug: string; namaTag: string }>()
  let idSementara = -1
  const pasangan: { menuId: number; tagId: number }[] = []

  for (const menu of menuTanpaTag) {
    const teks = `${menu.namaMenu} ${menu.deskripsi ?? ''} ${menu.detailMenu ?? ''} ${menu.kategori.namaKategori}`.toLowerCase()
    const cocok = tagAktif.filter((tag) => {
      const kata = tag.namaTag.toLowerCase().trim()
      return kata.length >= 2 && teks.includes(kata)
    })
    const ids = new Set(cocok.map((tag) => tag.id))

    if (ids.size === 0) {
      const namaKategori = menu.kategori.namaKategori.trim()
      const slug = slugTag(namaKategori)
      if (slug && namaKategori.length <= 40) {
        let id = slugKeId.get(slug)
        if (id === undefined) {
          id = idSementara--
          slugKeId.set(slug, id)
          slugFallback.set(id, { slug, namaTag: namaKategori })
        }
        ids.add(id)
      }
    }

    for (const tagId of ids) {
      pasangan.push({ menuId: menu.id, tagId })
    }
  }

  await prisma.$transaction(async (tx) => {
    const idAsli = new Map<number, number>()
    for (const [sementara, calon] of slugFallback) {
      const ada = await tx.tagMenu.findFirst({
        where: { OR: [{ slug: calon.slug }, { namaTag: calon.namaTag }] },
      })
      if (ada) {
        idAsli.set(sementara, ada.id)
        if (!ada.aktif || ada.deletedAt) {
          await tx.tagMenu.update({
            where: { id: ada.id },
            data: { aktif: true, deletedAt: null },
          })
        }
      } else {
        const dibuat = await tx.tagMenu.create({
          data: { namaTag: calon.namaTag, slug: calon.slug, jenis: 'lainnya' },
        })
        idAsli.set(sementara, dibuat.id)
      }
    }
    const data = pasangan
      .map((p) => ({
        menuId: p.menuId,
        tagId: p.tagId < 0 ? (idAsli.get(p.tagId) ?? p.tagId) : p.tagId,
      }))
      .filter((p) => p.tagId > 0)
    if (data.length > 0) {
      await tx.menuTag.createMany({ data, skipDuplicates: true })
    }
  })

  await createLog(
    'UPDATE_ORDER_STATUS',
    `Beri tag otomatis ke ${menuTanpaTag.length} menu tanpa tag`,
    session?.user?.id ? parseInt(session.user.id) : undefined,
  )
  revalidatePath('/dashboard/menu')
  await bumpVersi('menu', 'tag')
  return { success: true, diperbarui: menuTanpaTag.length, tagBaru: slugFallback.size }
}

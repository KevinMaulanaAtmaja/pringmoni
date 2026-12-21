'use client';

import { useEffect, useState, useMemo, useRef, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectLabel,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
  import {
    Plus,
    Pencil,
    Trash2,
    ChevronLeft,
    ChevronRight,
    ImageIcon,
    Upload,
    CookingPot,
    Utensils,
    Search,
    X,
    Tags,
    Sparkles,
  } from 'lucide-react';
  import {
    CATEGORY_ICON_MAP,
    CATEGORY_ICON_OPTIONS,
    suggestKategoriIcon,
  } from '@/lib/kategori-icon';

import {
  getMenus,
  getKategoriMenus,
  getTagMenus,
  createMenu,
  updateMenu,
  deleteMenu,
  MenuWithKategori,
  TagMenuInfo,
  createTagMenu,
  createKategori,
  updateKategori,
  deleteKategori,
  updateStokMenuHarian,
  setAllStokMenuHarian,
  setStokMenuHarianByKategori,
  generateDeskripsiMenu,
} from '@/app/actions/menu';

type ActionResult = { success: boolean } | { error: string };

import {
  saveMenuFotoUrls,
  deleteMenuFoto,
  getMenuFotos,
} from '@/app/actions/menu-foto';



import { useUploadThing } from '@/lib/uploadthing-client';

type StatusMenu = 'tersedia' | 'habis' | 'nonaktif';
type LokasiMenu = 'resto' | 'cafe';
type JenisTagCepat = 'bahan' | 'rasa' | 'karakter' | 'lainnya';

const URUTAN_JENIS_TAG: JenisTagCepat[] = ['bahan', 'rasa', 'karakter', 'lainnya'];
const LABEL_JENIS_TAG: Record<JenisTagCepat, string> = {
  bahan: 'Bahan',
  rasa: 'Rasa',
  karakter: 'Karakter',
  lainnya: 'Lainnya',
};
const WARNA_TAG_TABEL: Record<string, string> = {
  bahan: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  rasa: 'border-orange-200 bg-orange-50 text-orange-700',
  karakter: 'border-sky-200 bg-sky-50 text-sky-700',
  lainnya: 'border-border bg-muted text-muted-foreground',
};

type KategoriMenu = {
  id: number;
  namaKategori: string;
  lokasi: LokasiMenu;
  icon?: string | null;
  pilihanSuhu?: boolean;
  cetakCopyMinuman?: boolean;
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  deletedAt: Date | string | null;
};

const statusColors: Record<StatusMenu, string> = {
  tersedia: 'border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  habis: 'border-amber-600/20 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  nonaktif: 'border-border bg-muted text-muted-foreground',
};

const statusLabels: Record<StatusMenu, string> = {
  tersedia: 'Tersedia',
  habis: 'Habis',
  nonaktif: 'Nonaktif',
};

function KategoriLabel({ nama, icon }: { nama: string; icon?: string | null }) {
  const Icon =
    (icon && CATEGORY_ICON_MAP[icon]) ||
    CATEGORY_ICON_MAP[suggestKategoriIcon(nama)] ||
    Utensils;
  return (
    <span className="flex items-center gap-2">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span>{nama}</span>
    </span>
  );
}

const ITEMS_PER_PAGE = 5;

export function MenuManagement({ tabs }: { tabs?: ReactNode } = {}) {
  const { data: session } = useSession();
  const bisaKelolaTag = session?.user?.role === 'owner';
  const [menus, setMenus] = useState<MenuWithKategori[]>([]);
  const [kategoris, setKategoris] = useState<KategoriMenu[]>([]);
  const [tagMenuList, setTagMenuList] = useState<TagMenuInfo[]>([]);

  const [isOpen, setIsOpen] = useState(false);
  const [formStep, setFormStep] = useState(1);
  const [generatingDeskripsi, setGeneratingDeskripsi] = useState(false);
  const [generateSisa, setGenerateSisa] = useState(3);
  const [editingId, setEditingId] = useState<number | null>(null);



  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    namaMenu: '',
    deskripsi: '',
    harga: '',
    kategoriId: '',
    statusMenu: 'tersedia' as StatusMenu,
    stokManual: '0',
    detailMenu: '',
    tagIds: [] as number[],
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Delete menu states
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Category states
  const [isKategoriOpen, setIsKategoriOpen] = useState(false);
  const [editingKategori, setEditingKategori] =
    useState<KategoriMenu | null>(null);

  const [kategoriForm, setKategoriForm] = useState({
    namaKategori: '',
    lokasi: 'resto' as LokasiMenu,
    icon: null as string | null,
    /** Menu di kategori ini bisa dipesan panas atau dingin (opsional) */
    pilihanSuhu: false,
    cetakCopyMinuman: false,
  });

  const [deleteKategoriId, setDeleteKategoriId] = useState<number | null>(
    null
  );

  const [deleteKategoriName, setDeleteKategoriName] = useState('');
  const [isDeleteKategoriOpen, setIsDeleteKategoriOpen] = useState(false);

  // Tag cepat (OWNER), seperti Tambah Kategori
  const [isTagCepatOpen, setIsTagCepatOpen] = useState(false);
  const [tagCepatForm, setTagCepatForm] = useState<{
    namaTag: string;
    jenis: JenisTagCepat;
  }>({ namaTag: '', jenis: 'lainnya' });
  const [tagCepatError, setTagCepatError] = useState<string | null>(null);
  const [savingTagCepat, setSavingTagCepat] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [cariTag, setCariTag] = useState('');

  // Filter states
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState<string>('all');
  const [filterLokasi, setFilterLokasi] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Price formatting
  const [priceValue, setPriceValue] = useState<number | ''>('');

  // Photo states
  const [uploadedFotoUrls, setUploadedFotoUrls] = useState<string[]>([]);
  const [uploadedFileKeys, setUploadedFileKeys] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const [existingFotos, setExistingFotos] = useState<
    Array<{
      id: number;
      fotoUrl: string;
      fileKey: string | null;
    }>
  >([]);

  const [deleteFotoId, setDeleteFotoId] = useState<number | null>(null);
  const [deleteFotoUrl, setDeleteFotoUrl] = useState('');
  const [isDeleteFotoOpen, setIsDeleteFotoOpen] = useState(false);

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [editingStokId, setEditingStokId] = useState<number | null>(null)
  const [editingStokValue, setEditingStokValue] = useState<string>('')
  const [savingStok, setSavingStok] = useState(false)

  // Bulk daily stock states
  const [isBulkStokOpen, setIsBulkStokOpen] = useState(false)
  const [bulkStokValue, setBulkStokValue] = useState('0')
  const [bulkStokScope, setBulkStokScope] = useState<'semua' | 'kategori'>('semua')
  const [bulkKategoriId, setBulkKategoriId] = useState('')
  const [savingBulkStok, setSavingBulkStok] = useState(false)

  const totalPhotos =
    existingFotos.length + uploadedFotoUrls.length;

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { startUpload } = useUploadThing('menuFoto', {
    onClientUploadComplete: (
      res: { url: string; key: string }[]
    ) => {
      setUploading(false);

      if (res) {
        const urls = res.map((file) => file.url);
        const keys = res.map((file) => file.key);

        const currentTotal =
          existingFotos.length + uploadedFotoUrls.length;

        if (currentTotal + urls.length > 5) {
          alert(
            'Maksimal 5 foto per menu. Hapus foto lama jika ingin menambah foto baru.'
          );

          keys.forEach(async (key) => {
            try {
              await fetch('/api/uploadthing/delete', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  fileKey: key,
                }),
              });
            } catch (error) {
              console.error(
                'Error deleting file:',
                error
              );
            }
          });

          return;
        }

        setUploadedFotoUrls((prev) => [
          ...prev,
          ...urls,
        ]);

        setUploadedFileKeys((prev) => [
          ...prev,
          ...keys,
        ]);
      }
    },

    onUploadError: (error: Error) => {
      setUploading(false);
      alert('Gagal upload: ' + error.message);
    },

    onUploadBegin: () => setUploading(true),
  });

  // Menu name states
  const [duplicateWarning, setDuplicateWarning] =
    useState('');

  useEffect(() => {
    loadData();
  }, []);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterKategori, filterLokasi, filterStatus]);

  async function loadData() {
    setLoading(true);

    try {
      const [menusData, kategorisData, tagsData] =
        await Promise.all([
          getMenus(),
          getKategoriMenus(),
          getTagMenus(),
        ]);

      setMenus(menusData);
      setKategoris(kategorisData);
      setTagMenuList(tagsData);
    } catch {
      setMenus([]);
      setKategoris([]);
      setTagMenuList([]);
    } finally {
      setLoading(false);
    }
  }

  function toggleTagMenu(id: number) {
    setForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(id)
        ? prev.tagIds.filter((tagId) => tagId !== id)
        : prev.tagIds.length < 10
          ? [...prev.tagIds, id]
          : prev.tagIds,
    }));
  }

  function openDialog(menu?: MenuWithKategori) {
    setTagPickerOpen(false);
    setCariTag('');
    if (menu) {
      setEditingId(menu.id);

      setForm({
        namaMenu: menu.namaMenu,
        deskripsi: menu.deskripsi || '',
        harga: menu.harga.toString(),
        kategoriId: menu.kategoriId.toString(),
        statusMenu: menu.statusMenu,
        stokManual: (menu.stokManual ?? 0).toString(),
        detailMenu: menu.detailMenu ?? '',
        tagIds: menu.tagIds ?? [],
      });

      // Set price value in thousands
      setPriceValue(Math.floor(menu.harga / 1000));

      // Load existing photos
      loadMenuFotos(menu.id);
    } else {
      setEditingId(null);

      setForm({
        namaMenu: '',
        deskripsi: '',
        harga: '',
        kategoriId:
          kategoris[0]?.id.toString() || '',
        statusMenu: 'tersedia',
        stokManual: '0',
        detailMenu: '',
        tagIds: [],
      });

      setPriceValue('');
      setExistingFotos([]);
    }

    setDuplicateWarning('');
    setUploadedFotoUrls([]);
    setUploadedFileKeys([]);
    setFormStep(1);
    setGenerateSisa(3);
    setIsOpen(true);
  }

  async function generateDeskripsi() {
    if (!form.namaMenu.trim()) {
      alert('Isi nama menu dulu sebelum generate deskripsi');
      return;
    }
    if (generateSisa <= 0) {
      alert('Batas generate deskripsi sudah habis untuk form ini. Silakan edit manual.');
      return;
    }
    if (form.tagIds.length === 0) {
      alert('Pilih minimal satu tag bahan/rasa dulu sebelum generate deskripsi.');
      return;
    }

    setGeneratingDeskripsi(true);
    try {
      const hasil = await generateDeskripsiMenu({
        namaMenu: form.namaMenu,
        kategoriId: Number(form.kategoriId) || undefined,
        detailMenu: form.detailMenu || undefined,
        tagIds: form.tagIds,
      });

      if (hasil.error) {
        alert(hasil.error);
        return;
      }
      if (hasil.deskripsi) {
        setForm((prev) => ({ ...prev, deskripsi: hasil.deskripsi ?? '' }));
        setGenerateSisa((s) => Math.max(0, s - 1));
      }
    } catch {
      alert('Gagal generate deskripsi. Coba lagi.');
    } finally {
      setGeneratingDeskripsi(false);
    }
  }

  function lanjutStep() {
    if (formStep === 1 && !form.namaMenu.trim()) {
      alert('Nama menu wajib diisi');
      return;
    }
    if (formStep === 1 && !form.kategoriId) {
      alert('Kategori wajib dipilih');
      return;
    }
    if (formStep === 1 && !(parseFloat(form.harga) > 0)) {
      alert('Harga harus lebih dari 0');
      return;
    }
    setFormStep((prev) => Math.min(prev + 1, 4));
  }

  async function loadMenuFotos(menuId: number) {
    try {
      const fotos = await getMenuFotos(menuId);

      const mappedFotos = fotos.map((f) => {
        const foto = f as unknown as {
          id: number;
          fotoUrl: string;
          fileKey?: string | null;
        };

        return {
          id: foto.id,
          fotoUrl: foto.fotoUrl,
          fileKey: foto.fileKey ?? null,
        };
      });

      setExistingFotos(mappedFotos);
    } catch {
      setExistingFotos([]);
    }
  }

  function handleDeleteFoto(
    fotoId: number,
    fotoUrl: string
  ) {
    setDeleteFotoId(fotoId);
    setDeleteFotoUrl(fotoUrl);
    setIsDeleteFotoOpen(true);
  }

  async function confirmDeleteFoto() {
    if (!deleteFotoId) return;

    try {
      await deleteMenuFoto(deleteFotoId);

      if (editingId) {
        loadMenuFotos(editingId);
      }

      setIsDeleteFotoOpen(false);
      setDeleteFotoId(null);
      setDeleteFotoUrl('');
    } catch {
      alert('Gagal menghapus foto');
    }
  }

  async function handleSubmit(
    e: React.FormEvent
  ) {
    e.preventDefault();

    if (formStep !== 4) {
      lanjutStep();
      return;
    }

    setSubmitting(true);

    try {
      const stokManual = parseInt(form.stokManual || '0', 10);

      const data = {
        namaMenu: form.namaMenu,
        deskripsi: form.deskripsi || undefined,
        harga: parseFloat(form.harga),
        kategoriId: parseInt(form.kategoriId),
        statusMenu: form.statusMenu,
        stokManual: Number.isNaN(stokManual) ? 0 : stokManual,
        detailMenu: form.detailMenu || undefined,
        tagIds: form.tagIds,
      };

      // Validation
      if (!data.namaMenu?.trim()) {
        alert('Nama menu wajib diisi');
        setSubmitting(false);
        return;
      }

      if (data.harga <= 0) {
        alert('Harga harus lebih dari 0');
        setSubmitting(false);
        return;
      }

      if (data.stokManual < 0) {
        alert('Stok siap jual tidak boleh negatif');
        setSubmitting(false);
        return;
      }

      let menuId = editingId;

      if (editingId) {
        const result = await updateMenu({
          id: editingId,
          ...data,
        });

        if (
          result &&
          'error' in result &&
          result.error
        ) {
          alert(result.error);
          setSubmitting(false);
          return;
        }

        // Add new photos without deleting old ones
        if (uploadedFotoUrls.length > 0) {
          await saveMenuFotoUrls(
            editingId,
            uploadedFotoUrls,
            uploadedFileKeys
          );
        }
      } else {
        const result = await createMenu(data);

        if (
          result &&
          'error' in result &&
          result.error
        ) {
          alert(result.error);
          setSubmitting(false);
          return;
        }

        menuId = (
          result as {
            id: number;
          }
        ).id;

        // Save uploaded photo URLs
        if (
          uploadedFotoUrls.length > 0 &&
          menuId
        ) {
          await saveMenuFotoUrls(
            menuId,
            uploadedFotoUrls,
            uploadedFileKeys
          );
        }
      }

      setIsOpen(false);
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBulkStokSubmit() {
    const jumlah = parseInt(bulkStokValue, 10)

    if (Number.isNaN(jumlah) || jumlah < 0) {
      alert('Jumlah porsi siap jual tidak valid')
      return
    }

    if (bulkStokScope === 'kategori' && !bulkKategoriId) {
      alert('Pilih kategori terlebih dahulu')
      return
    }

    setSavingBulkStok(true)
    try {
      const res = bulkStokScope === 'kategori'
        ? await setStokMenuHarianByKategori(parseInt(bulkKategoriId, 10), jumlah)
        : await setAllStokMenuHarian(jumlah)

      if (res && 'error' in res) {
        alert(res.error)
        return
      }
      setIsBulkStokOpen(false)
      await loadData()
    } finally {
      setSavingBulkStok(false)
    }
  }

  async function handleDelete(id: number) {
    setDeleteId(id);
    setIsDeleteOpen(true);
  }

  async function confirmDelete() {
    if (!deleteId) return;

    const result = await deleteMenu(deleteId);

    if ('error' in result && result.error) {
      alert(result.error);
      setIsDeleteOpen(false);
      setDeleteId(null);
      return;
    }

    setIsDeleteOpen(false);
    setDeleteId(null);

    loadData();
  }

  // Category handlers
  function openKategoriDialog(
    kategori?: KategoriMenu
  ) {
    if (kategori) {
      setEditingKategori(kategori);

      setKategoriForm({
        namaKategori: kategori.namaKategori,
        lokasi: kategori.lokasi ?? 'resto',
        icon: kategori.icon ?? null,
        pilihanSuhu: kategori.pilihanSuhu ?? false,
        cetakCopyMinuman: kategori.cetakCopyMinuman ?? false,
      });
    } else {
      setEditingKategori(null);

      setKategoriForm({
        namaKategori: '',
        lokasi: 'resto',
        icon: null,
        pilihanSuhu: false,
        cetakCopyMinuman: false,
      });
    }

    setIsKategoriOpen(true);
  }

  async function handleKategoriSubmit(
    e: React.FormEvent
  ) {
    e.preventDefault();

    setSubmitting(true);

    try {
      if (editingKategori) {
        const result =
          (await updateKategori(
            editingKategori.id,
            kategoriForm
          )) as ActionResult;

        if (
          'error' in result &&
          result.error
        ) {
          setError(result.error);
          return;
        }
      } else {
        const result =
          (await createKategori(
            kategoriForm
          )) as ActionResult;

        if (
          'error' in result &&
          result.error
        ) {
          setError(result.error);
          return;
        }
      }

      setIsKategoriOpen(false);
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTagCepatSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingTagCepat(true);
    setTagCepatError(null);
    try {
      const hasil = await createTagMenu(tagCepatForm);
      if (hasil && 'error' in hasil && typeof hasil.error === 'string') {
        setTagCepatError(hasil.error);
        return;
      }
      setTagCepatForm({ namaTag: '', jenis: 'lainnya' });
      setIsTagCepatOpen(false);
      await loadData();
    } finally {
      setSavingTagCepat(false);
    }
  }

  function handleDeleteKategori(
    id: number,
    name: string
  ) {
    setDeleteKategoriId(id);
    setDeleteKategoriName(name);
    setIsDeleteKategoriOpen(true);
  }

  async function confirmDeleteKategori() {
    if (!deleteKategoriId) return;

    const result =
      await deleteKategori(deleteKategoriId);

    if (
      'error' in result &&
      result.error
    ) {
      alert(result.error);
      return;
    }

    setIsDeleteKategoriOpen(false);
    setDeleteKategoriId(null);
    setDeleteKategoriName('');

    loadData();
  }

  function formatHarga(harga: number) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(harga);
  }

  // Filter logic
  const filteredMenus = useMemo(() => {
    let result = menus;

    if (search) {
      const s = search.toLowerCase();

      result = result.filter(
        (m) =>
          m.namaMenu
            .toLowerCase()
            .includes(s) ||
          (m.deskripsi &&
            m.deskripsi
              .toLowerCase()
              .includes(s))
      );
    }

    if (filterKategori !== 'all') {
      result = result.filter(
        (m) =>
          m.kategoriId ===
          parseInt(filterKategori)
      );
    }

    if (filterLokasi !== 'all') {
      result = result.filter(
        (m) => m.kategori?.lokasi === filterLokasi
      );
    }

    if (filterStatus !== 'all') {
      result = result.filter(
        (m) =>
          m.statusMenu === filterStatus
      );
    }

    return result;
  }, [
    menus,
    search,
    filterKategori,
    filterLokasi,
    filterStatus,
  ]);

  // Pagination
  const totalPages = Math.ceil(
    filteredMenus.length /
      ITEMS_PER_PAGE
  );

  const paginatedMenus =
    filteredMenus.slice(
      (currentPage - 1) *
        ITEMS_PER_PAGE,
      currentPage *
        ITEMS_PER_PAGE
    );

  const tagTerpilih = tagMenuList.filter((tag) => form.tagIds.includes(tag.id));
  const tagTersaring = tagMenuList.filter((tag) =>
    tag.namaTag.toLowerCase().includes(cariTag.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Kelola Menu
        </h1>
        {tabs}
      </div>

      {/* Filters + Tambah Button */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Cari..."
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
          className="h-8 w-[200px] text-sm px-3"
        />

        <Select
          value={filterKategori}
          onValueChange={
            setFilterKategori
          }
        >
          <SelectTrigger className="h-8 w-[130px] text-sm">
            <SelectValue placeholder="Kategori" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="all">
              Semua
            </SelectItem>

            {kategoris.map((kat) => (
              <SelectItem
                key={kat.id}
                value={kat.id.toString()}
              >
                <KategoriLabel nama={kat.namaKategori} icon={kat.icon} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filterLokasi}
          onValueChange={setFilterLokasi}
        >
          <SelectTrigger className="h-8 w-[110px] text-sm">
            <SelectValue placeholder="Lokasi" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="all">
              Semua Lokasi
            </SelectItem>

            <SelectItem value="resto">
              Resto
            </SelectItem>

            <SelectItem value="cafe">
              Cafe
            </SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filterStatus}
          onValueChange={setFilterStatus}
        >
          <SelectTrigger className="h-8 w-[130px] text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="all">
              Semua
            </SelectItem>

            <SelectItem value="tersedia">
              Tersedia
            </SelectItem>

            <SelectItem value="habis">
              Habis
            </SelectItem>

            <SelectItem value="nonaktif">
              Nonaktif
            </SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            className="h-8"
            onClick={() => {
              setBulkStokValue('0')
              setBulkStokScope('semua')
              setBulkKategoriId('')
              setIsBulkStokOpen(true)
            }}
          >
            <CookingPot className="w-4 h-4 mr-2" />
            Stok Harian
          </Button>

          <Button
            onClick={() => openDialog()}
            className="h-8"
          >
            <Plus className="w-4 h-4 mr-2" />
            Tambah Menu
          </Button>

          <Button
            onClick={() =>
              openKategoriDialog()
            }
            variant="outline"
            className="h-8"
          >
            <Plus className="w-4 h-4 mr-2" />
            Tambah Kategori
          </Button>

          {bisaKelolaTag && (
            <Button
              onClick={() => {
                setTagCepatForm({ namaTag: '', jenis: 'lainnya' });
                setTagCepatError(null);
                setIsTagCepatOpen(true);
              }}
              variant="outline"
              className="h-8"
            >
              <Plus className="w-4 h-4 mr-2" />
              Tambah Tag
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <Table className="w-full table-fixed">
          <TableHeader>
            <TableRow className="h-9">
              <TableHead className="h-9 w-10">
                No
              </TableHead>

              <TableHead className="h-9 w-16">
                Foto
              </TableHead>

              <TableHead className="h-9">
                Menu
              </TableHead>

              <TableHead className="h-9 w-24">
                Kategori
              </TableHead>

              <TableHead className="h-9 w-28">
                Tag
              </TableHead>

              <TableHead className="h-9 w-28">
                Ketersediaan
              </TableHead>

              <TableHead className="h-9 w-24">
                Harga
              </TableHead>

              <TableHead className="h-9 w-20">
                Status
              </TableHead>

              <TableHead className="h-9 w-24 text-right">
                Aksi
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              /* FIX CONFLICT:
                 gunakan loading skeleton dari commit lokal */
              Array.from({
                length: ITEMS_PER_PAGE,
              }).map((_, i) => (
                <TableRow
                  key={i}
                  className="h-12"
                >
                  <TableCell className="py-2">
                    <div className="h-4 w-5 bg-muted-foreground/20 rounded animate-pulse" />
                  </TableCell>

                  <TableCell className="py-2">
                    <div className="w-10 h-10 bg-muted-foreground/20 rounded animate-pulse" />
                  </TableCell>

                  <TableCell className="py-2">
                    <div className="space-y-1.5 max-w-xs">
                      <div className="h-4 w-32 bg-muted-foreground/20 rounded animate-pulse" />
                      <div className="h-3 w-48 bg-muted rounded animate-pulse" />
                    </div>
                  </TableCell>

                  <TableCell className="py-2">
                    <div className="h-4 w-20 bg-muted-foreground/20 rounded animate-pulse" />
                  </TableCell>

                  <TableCell className="py-2">
                    <div className="h-4 w-20 bg-muted-foreground/20 rounded animate-pulse" />
                  </TableCell>

                  <TableCell className="py-2">
                    <div className="h-4 w-24 bg-muted-foreground/20 rounded animate-pulse" />
                  </TableCell>

                  <TableCell className="py-2">
                    <div className="h-5 w-16 bg-muted-foreground/20 rounded-full animate-pulse" />
                  </TableCell>

                  <TableCell className="py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <div className="h-7 w-7 bg-muted-foreground/20 rounded animate-pulse" />
                      <div className="h-7 w-7 bg-muted-foreground/20 rounded animate-pulse" />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : paginatedMenus.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center py-4"
                >
                  {search ||
                  filterLokasi !== 'all' ||
                  filterStatus !== 'all'
                    ? 'Tidak ada menu yang sesuai filter'
                    : 'Belum ada menu'}
                </TableCell>
              </TableRow>
            ) : (
              paginatedMenus.map(
                (menu, index) => (
                  <TableRow
                    key={menu.id}
                    className="h-12"
                  >
                    <TableCell className="py-2">
                      {(currentPage - 1) *
                        ITEMS_PER_PAGE +
                        index +
                        1}
                    </TableCell>

                    <TableCell className="py-2">
                      {menu.fotoUrl ? (
                        <div className="flex flex-wrap gap-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={menu.fotoUrl}
                            alt={menu.namaMenu}
                            loading="lazy"
                            decoding="async"
                            className="w-10 h-10 object-cover rounded flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() =>
                              setPreviewImage(
                                menu.fotoUrl
                              )
                            }
                            onError={(e) => {
                              (
                                e.target as HTMLImageElement
                              ).src =
                                'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIGZpbGw9IiNFRUVGRUYiIHJ4PSI0Ii8+PHBhdGggZD0iTTE2IDMwTDI0IDMwTTIwIDI2TDIwIDM0TTIwIDI2QzE3Ljc5IDE2IDE2IDE2IDE2IDE2QzE2IDE2IDE0IDE4IDE0IDIwQzE0IDIyIDE2IDI0IDIwIDI2Wk0yNiAyMEMyNiAxOCAyNCAxNiAyNCAxNkMyNCAxNiAyMiAxOCAyMiAyMEMyMiAyMiAyNCAyNCAyNiAyNloiIHN0cm9rZT0iIzk5OTk5OSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==';
                            }}
                          />

                          {menu.fotoUrls
                            ?.slice(1)
                            .map(
                              (
                                url,
                                idx
                              ) => (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  key={idx}
                                  src={url}
                                  alt={`${menu.namaMenu} ${
                                    idx + 2
                                  }`}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-10 h-10 object-cover rounded flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                                  onClick={() =>
                                    setPreviewImage(
                                      url
                                    )
                                  }
                                  onError={(
                                    e
                                  ) => {
                                    (
                                      e.target as HTMLImageElement
                                    ).src =
                                      'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIGZpbGw9IiNFRUVGRUYiIHJ4PSI0Ii8+PHBhdGggZD0iTTE2IDMwTDI0IDMwTTIwIDI2TDIwIDM0TTIwIDI2QzE3Ljc5IDE2IDE2IDE2IDE2IDE2QzE2IDE2IDE0IDE4IDE0IDIwQzE0IDIyIDE2IDI0IDIwIDI2Wk0yNiAyMEMyNiAxOCAyNCAxNiAyNCAxNkMyNCAxNiAyMiAxOCAyMiAyMEMyMiAyMiAyNCAyNCAyNiAyNloiIHN0cm9rZT0iIzk5OTk5OSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==';
                                  }}
                                />
                              )
                            )}
                        </div>
                      ) : (
                        <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                          <ImageIcon className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="py-2 whitespace-normal">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">
                          {menu.namaMenu}
                        </p>

                        {menu.deskripsi && (
                          <p
                            className="text-xs text-muted-foreground truncate"
                            title={
                              menu.deskripsi
                            }
                          >
                            {menu.deskripsi}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="py-2 text-sm">
                      <p
                        className="truncate"
                        title={menu.kategori.namaKategori}
                      >
                        {menu.kategori.namaKategori}
                      </p>
                    </TableCell>

                    <TableCell className="py-2">
                      {(menu.tags?.length ?? 0) > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {menu.tags?.slice(0, 2).map((tag) => (
                            <Badge
                              key={tag.id}
                              variant="outline"
                              title={LABEL_JENIS_TAG[tag.jenis as JenisTagCepat] ?? tag.jenis}
                              className={`text-[10px] ${WARNA_TAG_TABEL[tag.jenis] ?? WARNA_TAG_TABEL.lainnya}`}
                            >
                              {tag.namaTag}
                            </Badge>
                          ))}
                          {(menu.tags?.length ?? 0) > 2 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{menu.tags!.length - 2}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">-</span>
                      )}
                    </TableCell>

                    <TableCell className="py-2">
                      {menu.statusMenu === 'nonaktif' ? (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground border-border">Nonaktif</Badge>
                      ) : editingStokId === menu.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            className="w-16 h-6 px-1 text-xs border rounded"
                            value={editingStokValue}
                            onChange={(e) => setEditingStokValue(e.target.value)}
                          />
                          <Button
                            size="sm"
                            className="h-6 px-2 text-xs"
                            disabled={savingStok}
                            onClick={async () => {
                              const val = parseInt(editingStokValue) || 0
                              if (val < 0) return
                              setSavingStok(true)
                              const res = await updateStokMenuHarian(menu.id, val)
                              setSavingStok(false)
                              if (res && 'error' in res) {
                                alert(res.error)
                                return
                              }
                              setEditingStokId(null)
                              loadData()
                            }}
                          >
                            Simpan
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-xs"
                            onClick={() => setEditingStokId(null)}
                          >
                            Batal
                          </Button>
                        </div>
                      ) : (
                        <button
                          className="text-sm font-medium hover:underline"
                          onClick={() => {
                            setEditingStokId(menu.id)
                            setEditingStokValue(String(menu.stokManual ?? 0))
                          }}
                        >
                          {menu.stokManual ?? 0}
                        </button>
                      )}
                    </TableCell>

                    <TableCell className="py-2 text-sm">
                      {formatHarga(
                        menu.harga
                      )}
                    </TableCell>

                    <TableCell className="py-2">
                      <Badge
                        className={`${statusColors[menu.statusMenu]} text-xs`}
                      >
                        {
                          statusLabels[
                            menu.statusMenu
                          ]
                        }
                      </Badge>
                    </TableCell>

                    <TableCell className="py-2 text-right">
                      <div className="flex justify-end gap-1">


                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() =>
                            openDialog(menu)
                          }
                        >
                          <Pencil className="w-3 h-3" />
                        </Button>

                        <Button
                          variant="destructive"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() =>
                            handleDelete(
                              menu.id
                            )
                          }
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              )
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() =>
              setCurrentPage((p) =>
                Math.max(1, p - 1)
              )
            }
            disabled={currentPage === 1}
          >
            <ChevronLeft className="w-3 h-3" />
          </Button>

          <span className="text-xs">
            {currentPage}/{totalPages}
          </span>

          <Button
            variant="outline"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() =>
              setCurrentPage((p) =>
                Math.min(
                  totalPages,
                  p + 1
                )
              )
            }
            disabled={
              currentPage === totalPages
            }
          >
            <ChevronRight className="w-3 h-3" />
          </Button>
        </div>
      )}

      {/* Menu Dialog */}
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">
              {editingId
                ? 'Edit Menu'
                : 'Tambah Menu Baru'}
            </DialogTitle>
            <div className="flex items-center gap-1.5 pt-1">
              {['Info dasar', 'Detail', 'Bahan & Rasa', 'Stok & Foto'].map((label, index) => {
                const nomor = index + 1;
                return (
                  <div key={label} className="flex flex-1 items-center gap-1.5">
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        formStep === nomor
                          ? 'bg-primary text-primary-foreground'
                          : formStep > nomor
                            ? 'bg-primary/15 text-primary'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {formStep > nomor ? '✓' : nomor}
                    </span>
                    <span className={`hidden truncate text-[10px] sm:inline ${formStep === nomor ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                      {label}
                    </span>
                    {nomor < 4 && <span className="h-px flex-1 bg-border" />}
                  </div>
                );
              })}
            </div>
          </DialogHeader>

          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              const target = e.target as HTMLElement;
              if (target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON') return;
              e.preventDefault();
              if (formStep < 4) lanjutStep();
            }}
          >
            <div className="grid gap-1 py-1">
              {formStep === 1 && (
              <>
              {/* Nama Menu */}
              <div className="grid gap-1">
                <Label
                  htmlFor="namaMenu"
                  className="text-xs"
                >
                  Nama Menu
                </Label>

                <Input
                  id="namaMenu"
                  value={form.namaMenu}
                  onChange={(e) => {
                    const value =
                      e.target.value;

                    setForm({
                      ...form,
                      namaMenu: value,
                    });

                    if (
                      value &&
                      !editingId
                    ) {
                      const duplicate =
                        menus.find(
                          (m) =>
                            m.namaMenu
                              .toLowerCase() ===
                              value.toLowerCase() &&
                            m.deletedAt ===
                              null
                        );

                      setDuplicateWarning(
                        duplicate
                          ? 'Menu dengan nama ini sudah ada'
                          : ''
                      );
                    } else if (
                      editingId &&
                      value
                    ) {
                      const duplicate =
                        menus.find(
                          (m) =>
                            m.namaMenu
                              .toLowerCase() ===
                              value.toLowerCase() &&
                            m.id !==
                              editingId &&
                            m.deletedAt ===
                              null
                        );

                      setDuplicateWarning(
                        duplicate
                          ? 'Menu dengan nama ini sudah ada'
                          : ''
                      );
                    } else {
                      setDuplicateWarning(
                        ''
                      );
                    }
                  }}
                  className={`h-7 text-xs ${
                    duplicateWarning
                      ? 'border-destructive'
                      : ''
                  }`}
                  required
                />

                {duplicateWarning && (
                  <p className="text-xs text-destructive">
                    {duplicateWarning}
                  </p>
                )}
              </div>
              </>
              )}

              {formStep === 2 && (
              <>
              <div className="grid gap-1">
                <Label htmlFor="detailMenu" className="text-xs">
                  Detail Masakan (opsional)
                </Label>
                <Input
                  id="detailMenu"
                  value={form.detailMenu}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      detailMenu: e.target.value,
                    })
                  }
                  className="h-7 text-xs"
                  placeholder="Contoh: petai, udang, berkuah"
                />
                <p className="text-[10px] text-muted-foreground">
                  Detail ini dipakai saat generate deskripsi di langkah Resep/Bahan &amp; Rasa.
                </p>
              </div>
              </>
              )}

              {formStep === 3 && (
              <>
              {/* Tag Menu */}
              {tagMenuList.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => setTagPickerOpen(true)}
                  >
                    <Tags className="mr-1.5 size-3.5" />
                    Pilih tag
                  </Button>
                  {tagTerpilih.length > 0 ? (
                    tagTerpilih.map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        title="Klik untuk hapus tag"
                        onClick={() => toggleTagMenu(tag.id)}
                        className="flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300"
                      >
                        {tag.namaTag}
                        <X className="size-3" />
                      </button>
                    ))
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      Belum ada tag dipilih
                    </span>
                  )}
                  <span className="ml-auto text-[10px] text-muted-foreground">
                    {form.tagIds.length}/10
                  </span>
                </div>
              ) : (
                <div className="mt-2 rounded-lg border border-dashed px-2 py-2 text-[11px] text-muted-foreground">
                  Belum ada tag menu. Buat tag dulu di menu Tag Menu sebelum generate deskripsi.
                </div>
              )}

              <div className="mt-2 grid gap-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="deskripsi" className="text-xs">
                    Deskripsi
                  </Label>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    disabled={generatingDeskripsi || generateSisa <= 0 || form.tagIds.length === 0}
                    onClick={() => void generateDeskripsi()}
                    title={
                      form.tagIds.length === 0
                        ? 'Pilih tag dulu'
                        : generateSisa <= 0
                          ? 'Batas generate habis'
                          : `Sisa ${generateSisa}x generate`
                    }
                  >
                    <Sparkles className="mr-1 size-3" />
                    {generatingDeskripsi ? '...' : `Generate AI (${generateSisa}x)`}
                  </Button>
                </div>
                <textarea
                  id="deskripsi"
                  value={form.deskripsi}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      deskripsi: e.target.value,
                    })
                  }
                  className="w-full min-h-[60px] rounded-lg border border-input bg-input/30 px-3 py-1 text-xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[2px] focus-visible:ring-ring/50 resize-y"
                  rows={2}
                  placeholder="Pilih tag lalu tekan Generate AI"
                />
                <p className="text-[10px] text-muted-foreground">
                  Deskripsi mengikuti tag yang dipilih dan gaya menu yang sudah ada. Bisa diedit manual.
                </p>
              </div>
              </>
              )}

              {formStep === 1 && (
              <>
              {/* Harga */}
              <div className="grid gap-2 mt-2">
                <div className="grid gap-1">
                  <Label
                    htmlFor="harga"
                    className="text-xs"
                  >
                    Harga (Ribuan) *
                  </Label>

                  <div className="relative">
                    <Input
                      id="harga"
                      type="text"
                      inputMode="numeric"
                      value={
                        priceValue || ''
                      }
                      onChange={(e) => {
                        const raw =
                          e.target.value.replace(
                            /[^\d]/g,
                            ''
                          );

                        const num =
                          parseInt(raw) ||
                          0;

                        setPriceValue(num);

                        setForm({
                          ...form,
                          harga: (
                            num * 1000
                          ).toString(),
                        });
                      }}
                      className="h-6 text-xs pr-10"
                      placeholder="Contoh: 25"
                      required
                    />

                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none">
                      .000
                    </span>
                  </div>

                  <p className="text-[10px] text-muted-foreground">
                    Isi angka dalam ribuan,
                    misal: 25 untuk Rp
                    25.000
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {/* Kategori */}
                  <div className="grid gap-1">
                    <Label
                      htmlFor="kategoriId"
                      className="text-xs"
                    >
                      Kategori
                    </Label>

                    <Select
                      value={
                        form.kategoriId
                      }
                      onValueChange={(
                        value
                      ) =>
                        setForm({
                          ...form,
                          kategoriId:
                            value,
                        })
                      }
                    >
                      <SelectTrigger className="h-6 text-xs">
                        <SelectValue placeholder="Kategori" />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Resto</SelectLabel>
                          {kategoris
                            .filter((k) => k.lokasi === 'resto')
                            .map((kat) => (
                              <SelectItem
                                key={kat.id}
                                value={kat.id.toString()}
                              >
                                {kat.namaKategori}
                              </SelectItem>
                            ))}
                        </SelectGroup>
                        <SelectGroup>
                          <SelectLabel>Cafe</SelectLabel>
                          {kategoris
                            .filter((k) => k.lokasi === 'cafe')
                            .map((kat) => (
                              <SelectItem
                                key={kat.id}
                                value={kat.id.toString()}
                              >
                                {kat.namaKategori}
                              </SelectItem>
                            ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Status */}
                  <div className="grid gap-1">
                    <Label
                      htmlFor="statusMenu"
                      className="text-xs"
                    >
                      Status
                    </Label>

                    <Select
                      value={
                        form.statusMenu
                      }
                      onValueChange={(
                        value
                      ) =>
                        setForm({
                          ...form,
                          statusMenu:
                            value as StatusMenu,
                        })
                      }
                    >
                      <SelectTrigger className="h-6 text-xs">
                        <SelectValue />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectItem value="tersedia">
                          Tersedia
                        </SelectItem>

                        <SelectItem value="habis">
                          Habis
                        </SelectItem>

                        <SelectItem value="nonaktif">
                          Nonaktif
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                </div>
              </div>
              </>
              )}

              {formStep === 4 && (
              <>
              {/* Stok Harian */}
              <div className="grid gap-1">
                <Label htmlFor="stokManual" className="text-xs">
                  Stok Harian
                </Label>
                <div className="relative max-w-40">
                  <Input
                    id="stokManual"
                    type="number"
                    min="0"
                    value={form.stokManual}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        stokManual: e.target.value,
                      })
                    }
                    className="h-6 pr-10 text-center text-xs font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                    porsi
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  0 = otomatis Habis
                </p>
              </div>

              {/* Photo Upload */}
              <div className="grid gap-1">
                <Label className="text-xs font-medium">
                  Foto Menu
                </Label>

                {/* Existing Photos */}
                {existingFotos.length >
                  0 && (
                  <div className="flex gap-1 overflow-x-auto pb-1 max-w-full">
                    {existingFotos.map(
                      (foto) => (
                        <div
                          key={foto.id}
                          className="relative group flex-shrink-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              foto.fotoUrl
                            }
                            alt="Menu"
                            className="w-16 h-16 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() =>
                              setPreviewImage(
                                foto.fotoUrl
                              )
                            }
                          />

                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteFoto(
                                foto.id,
                                foto.fotoUrl
                              )
                            }
                            className="absolute -top-1 -right-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            ✕
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}

                {/* Newly Uploaded Photos */}
                {uploadedFotoUrls.length >
                  0 && (
                  <div className="flex flex-wrap gap-1">
                    {uploadedFotoUrls.map(
                      (url, index) => (
                        <div
                          key={index}
                          className="relative group"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt="Preview"
                            className="w-16 h-16 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() =>
                              setPreviewImage(
                                url
                              )
                            }
                          />

                          <button
                            type="button"
                            onClick={async () => {
                              const fileKey =
                                uploadedFileKeys[
                                  index
                                ];

                              if (fileKey) {
                                try {
                                  const response =
                                    await fetch(
                                      '/api/uploadthing/delete',
                                      {
                                        method:
                                          'POST',
                                        headers:
                                          {
                                            'Content-Type':
                                              'application/json',
                                          },
                                        body: JSON.stringify(
                                          {
                                            fileKey,
                                          }
                                        ),
                                      }
                                    );

                                  if (
                                    !response.ok
                                  ) {
                                    console.error(
                                      'Failed to delete file from UploadThing'
                                    );
                                  }
                                } catch (
                                  error
                                ) {
                                  console.error(
                                    'Error deleting file:',
                                    error
                                  );
                                }
                              }

                              setUploadedFotoUrls(
                                (prev) =>
                                  prev.filter(
                                    (
                                      _,
                                      i
                                    ) =>
                                      i !==
                                      index
                                  )
                              );

                              setUploadedFileKeys(
                                (prev) =>
                                  prev.filter(
                                    (
                                      _,
                                      i
                                    ) =>
                                      i !==
                                      index
                                  )
                              );
                            }}
                            className="absolute -top-1 -right-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            ✕
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}

                {/* UploadThing Upload Button */}
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={async (
                      e
                    ) => {
                      const files =
                        Array.from(
                          e.target.files ||
                            []
                        );

                      if (
                        files.length ===
                        0
                      )
                        return;

                      const renamed =
                        files.map(
                          (f) =>
                            new File(
                              [
                                f,
                              ],
                              `${crypto.randomUUID()}.${f.name.split('.').pop()}`,
                              {
                                type: f.type,
                              }
                            )
                        );

                      await startUpload(
                        renamed
                      );

                      e.target.value =
                        '';
                    }}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    disabled={
                      totalPhotos >=
                        5 ||
                      uploading
                    }
                    className="w-12 h-12 flex items-center justify-center border-none bg-transparent cursor-pointer disabled:opacity-50"
                  >
                    {uploading ? (
                      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Upload className="w-10 h-10 text-primary hover:text-primary/80" />
                    )}
                  </button>

                  <p className="text-[10px] text-muted-foreground">
                    {`${totalPhotos}/5 foto`}
                  </p>
                </div>
              </div>
              </>
              )}
            </div>

            <DialogFooter className="gap-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsOpen(false)}
                className="mr-auto h-7 text-xs px-2"
              >
                Batal
              </Button>

              {formStep > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormStep((prev) => prev - 1)}
                  className="h-7 text-xs px-3"
                >
                  <ChevronLeft className="mr-1 size-3.5" />
                  Sebelumnya
                </Button>
              )}

              {formStep < 4 ? (
                <Button
                  type="button"
                  onClick={lanjutStep}
                  className="h-7 text-xs px-3"
                >
                  Lanjut
                  <ChevronRight className="ml-1 size-3.5" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-7 text-xs px-3"
                >
                  {submitting
                    ? '...'
                    : 'Simpan'}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Tag cepat untuk OWNER */}
      <Dialog open={isTagCepatOpen} onOpenChange={setIsTagCepatOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tambah Tag Menu</DialogTitle>
            <DialogDescription>
              Tag bisa dipilih saat membuat/edit menu dan dipakai customer saat mencari lewat suara.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTagCepatSubmit} className="grid gap-3 py-1">
            <div className="grid gap-1">
              <Label htmlFor="tagCepatNama" className="text-xs">Nama Tag</Label>
              <Input
                id="tagCepatNama"
                value={tagCepatForm.namaTag}
                maxLength={40}
                required
                placeholder="Contoh: Petai"
                onChange={(e) =>
                  setTagCepatForm({ ...tagCepatForm, namaTag: e.target.value })
                }
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Jenis</Label>
              <Select
                value={tagCepatForm.jenis}
                onValueChange={(value) =>
                  setTagCepatForm({
                    ...tagCepatForm,
                    jenis: value as JenisTagCepat,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bahan">Bahan</SelectItem>
                  <SelectItem value="rasa">Rasa</SelectItem>
                  <SelectItem value="karakter">Karakter</SelectItem>
                  <SelectItem value="lainnya">Lainnya</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {tagCepatError && (
              <p className="text-xs text-destructive">{tagCepatError}</p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsTagCepatOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={savingTagCepat}>
                {savingTagCepat ? 'Menyimpan...' : 'Simpan Tag'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={tagPickerOpen} onOpenChange={setTagPickerOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Pilih Tag Menu</DialogTitle>
            <DialogDescription>
              Cari lalu klik tag yang cocok. Panduan: <strong>Bahan</strong> (petai, udang), <strong>Rasa</strong> (pedas, manis), <strong>Karakter</strong> (berkuah, dingin), atau <strong>Lainnya</strong>. Maksimal 10 tag.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={cariTag}
                onChange={(e) => setCariTag(e.target.value)}
                placeholder="Cari tag..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
              {URUTAN_JENIS_TAG.map((jenis) => {
                const daftar = tagTersaring.filter((tag) => tag.jenis === jenis);
                const contoh = tagMenuList
                  .filter((tag) => tag.jenis === jenis)
                  .slice(0, 3)
                  .map((tag) => tag.namaTag)
                  .join(', ');
                if (daftar.length === 0 && !contoh) return null;
                return (
                  <div key={jenis} className="grid gap-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-xs font-semibold text-foreground">
                        {LABEL_JENIS_TAG[jenis]}
                      </p>
                      {contoh && (
                        <p className="text-[10px] text-muted-foreground">
                          Contoh: {contoh}
                        </p>
                      )}
                    </div>
                    {daftar.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {daftar.map((tag) => {
                          const aktif = form.tagIds.includes(tag.id);
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => toggleTagMenu(tag.id)}
                              className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${WARNA_TAG_TABEL[tag.jenis] ?? WARNA_TAG_TABEL.lainnya} ${
                                aktif ? 'ring-2 ring-primary ring-offset-1' : ''
                              }`}
                            >
                              {tag.namaTag}
                              {aktif && <span className="ml-1 font-semibold">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Tidak ada tag yang cocok untuk jenis ini.
                      </p>
                    )}
                  </div>
                );
              })}
              {tagTersaring.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Tag tidak ditemukan. Coba kata kunci lain.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setTagPickerOpen(false)}>
              Selesai memilih ({form.tagIds.length}/10)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog
        open={isKategoriOpen}
        onOpenChange={(open) => {
          setIsKategoriOpen(open);

          if (!open) {
            setEditingKategori(null);
      setKategoriForm({
        namaKategori: '',
        lokasi: 'resto',
        icon: null,
        pilihanSuhu: false,
        cetakCopyMinuman: false,
      });
      setError(null);
    }
  }}
>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Kelola Kategori Menu
            </DialogTitle>
          </DialogHeader>

          {/* Daftar Kategori */}
          <div className="max-h-48 overflow-y-auto space-y-2 my-3">
            {kategoris.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-4">
                Belum ada kategori
              </p>
            ) : (
              kategoris.map((kat) => {
                const CatIcon = kat.icon && CATEGORY_ICON_MAP[kat.icon] ? CATEGORY_ICON_MAP[kat.icon] : CATEGORY_ICON_MAP[suggestKategoriIcon(kat.namaKategori)] || Utensils;
                return (
                <div
                  key={kat.id}
                  className="flex items-center justify-between p-2 bg-muted rounded-lg"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-md bg-card border flex items-center justify-center shrink-0">
                      <CatIcon className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <span className="text-sm font-medium truncate">
                      {
                        kat.namaKategori
                      }
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] shrink-0 ${
                        kat.lokasi === 'cafe'
                          ? 'text-amber-700 border-amber-300 bg-amber-50'
                          : 'text-emerald-700 border-emerald-300 bg-emerald-50'
                      }`}
                    >
                      {kat.lokasi === 'cafe' ? 'Cafe' : 'Resto'}
                    </Badge>
                    {bisaKelolaTag && kat.cetakCopyMinuman && (
                      <Badge
                        variant="outline"
                        className="text-[10px] shrink-0 text-sky-700 border-sky-300 bg-sky-50"
                      >
                        Copy Bar
                      </Badge>
                    )}
                  </div>

                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() =>
                        openKategoriDialog(
                          kat
                        )
                      }
                    >
                      <Pencil className="w-3 h-3" />
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive/80"
                      onClick={() =>
                        handleDeleteKategori(
                          kat.id,
                          kat.namaKategori
                        )
                      }
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
              })
            )}
          </div>

          {/* Form Tambah/Edit */}
          <form
            onSubmit={
              handleKategoriSubmit
            }
          >
            <div className="grid gap-2 py-2 border-t pt-3">
              <Label
                htmlFor="namaKategori"
                className="text-xs"
              >
                {editingKategori
                  ? 'Edit Kategori'
                  : 'Tambah Kategori Baru'}
              </Label>

              <div className="flex gap-2 items-center">
                <Input
                  id="namaKategori"
                  value={
                    kategoriForm.namaKategori
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    setKategoriForm((prev) => ({
                      ...prev,
                      namaKategori: val,
                      icon: prev.icon || suggestKategoriIcon(val),
                    }));
                  }}
                  placeholder="Nama kategori... (contoh: Paket Hemat, Minuman)"
                  className="h-8 text-xs flex-1"
                  required
                />
                {(() => {
                  const IconSel = kategoriForm.icon && CATEGORY_ICON_MAP[kategoriForm.icon] ? CATEGORY_ICON_MAP[kategoriForm.icon] : (kategoriForm.namaKategori ? CATEGORY_ICON_MAP[suggestKategoriIcon(kategoriForm.namaKategori)] : Utensils);
                  return (
                    <div className="w-8 h-8 rounded-md border bg-card flex items-center justify-center">
                      <IconSel className="w-4 h-4 text-foreground/80" />
                    </div>
                  );
                })()}

                <Select
                  value={kategoriForm.lokasi}
                  onValueChange={(value) =>
                    setKategoriForm((prev) => ({
                      ...prev,
                      lokasi: value as LokasiMenu,
                    }))
                  }
                >
                  <SelectTrigger className="h-8 w-[110px] text-xs">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="resto">
                      Resto
                    </SelectItem>

                    <SelectItem value="cafe">
                      Cafe
                    </SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-8"
                >
                  {submitting
                    ? '...'
                    : editingKategori
                      ? 'Update'
                      : 'Tambah'}
                </Button>
              </div>

              <div className="grid gap-1.5">
                <Label className="text-xs text-muted-foreground">Pilih Icon (saran otomatis)</Label>
                <div className="flex flex-wrap gap-1">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const OptIcon = opt.Icon;
                    const isSelected = kategoriForm.icon === opt.key;
                    return (
                      <button
                        type="button"
                        key={opt.key}
                        title={opt.label}
                        onClick={() =>
                          setKategoriForm((prev) => ({ ...prev, icon: opt.key }))
                        }
                        className={`w-7 h-7 rounded-md border flex items-center justify-center ${
                          isSelected
                            ? 'bg-primary/10 border-primary'
                            : 'bg-card hover:bg-muted/50'
                        }`}
                      >
                        <OptIcon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      setKategoriForm((prev) => ({
                        ...prev,
                        icon: suggestKategoriIcon(prev.namaKategori || ''),
                      }))
                    }
                    className="px-2 h-7 text-[10px] rounded-md border bg-card hover:bg-muted/50"
                  >
                    Pakai Saran
                  </button>
                </div>
              </div>

              {/* Pilihan panas/dingin (opsional) */}
              <label
                htmlFor="pilihanSuhu"
                className="flex items-start gap-2 rounded-lg border bg-muted px-3 py-2 cursor-pointer"
              >
                <Checkbox
                  id="pilihanSuhu"
                  checked={kategoriForm.pilihanSuhu}
                  onCheckedChange={(checked) =>
                    setKategoriForm((prev) => ({
                      ...prev,
                      pilihanSuhu: checked === true,
                    }))
                  }
                  className="mt-0.5"
                />
                <span className="grid gap-0.5">
                  <span className="text-xs font-medium">
                    Bisa disajikan panas atau dingin
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Menu di kategori ini akan tampil pilihan Panas / Dingin
                    untuk pelanggan (opsional).
                  </span>
                </span>
              </label>

              {bisaKelolaTag && (
                <label
                  htmlFor="cetakCopyMinuman"
                  className="flex items-start gap-2 rounded-lg border bg-muted px-3 py-2 cursor-pointer"
                >
                  <Checkbox
                    id="cetakCopyMinuman"
                    checked={kategoriForm.cetakCopyMinuman}
                    onCheckedChange={(checked) =>
                      setKategoriForm((prev) => ({
                        ...prev,
                        cetakCopyMinuman: checked === true,
                      }))
                    }
                    className="mt-0.5"
                  />
                  <span className="grid gap-0.5">
                    <span className="text-xs font-medium">
                      Cetak copy bar untuk kategori ini
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Item dari kategori ini ikut tercetak di copy bar saat struk dicetak. Hanya OWNER yang melihat pengaturan ini.
                    </span>
                  </span>
                </label>
              )}

              {error && (
                <p className="text-xs text-destructive">
                  {error}
                </p>
              )}
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Foto Dialog */}
      <Dialog
        open={isDeleteFotoOpen}
        onOpenChange={
          setIsDeleteFotoOpen
        }
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Konfirmasi Hapus Foto
            </DialogTitle>

            <DialogDescription className="text-sm text-muted-foreground">
              Yakin ingin menghapus foto
              ini? Tindakan ini tidak
              dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>

          {deleteFotoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={deleteFotoUrl}
              alt="Preview"
              className="w-full max-h-48 object-contain rounded-lg my-2"
            />
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setIsDeleteFotoOpen(false)
              }
            >
              Batal
            </Button>

            <Button
              variant="destructive"
              onClick={
                confirmDeleteFoto
              }
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Daily Stock Dialog */}
      <Dialog
        open={isBulkStokOpen}
        onOpenChange={setIsBulkStokOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Atur Stok Harian
            </DialogTitle>

            <DialogDescription className="text-sm text-muted-foreground">
              {bulkStokScope === 'kategori'
                ? 'Akan diterapkan ke menu pada kategori terpilih. Menu Nonaktif tidak akan diubah.'
                : 'Akan diterapkan ke semua menu dengan status bukan Nonaktif. Menu Nonaktif tidak akan diubah.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2 py-2">
            <div
              className={`grid gap-2 ${
                bulkStokScope === 'kategori' ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <div className="grid gap-1">
                <Label className="text-xs">
                  Terapkan ke
                </Label>
                <Select
                  value={bulkStokScope}
                  onValueChange={(value) =>
                    setBulkStokScope(value as 'semua' | 'kategori')
                  }
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="semua">
                      Semua Menu Aktif
                    </SelectItem>
                    <SelectItem value="kategori">
                      Per Kategori
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {bulkStokScope === 'kategori' && (
                <div className="grid gap-1">
                  <Label className="text-xs">
                    Kategori
                  </Label>
                  <Select
                    value={bulkKategoriId}
                    onValueChange={setBulkKategoriId}
                  >
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {kategoris.map((kat) => (
                        <SelectItem
                          key={kat.id}
                          value={kat.id.toString()}
                        >
                          <KategoriLabel nama={kat.namaKategori} icon={kat.icon} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="grid gap-1">
              <Label htmlFor="bulkStok" className="text-xs">
                Jumlah porsi siap jual
              </Label>
              <Input
                id="bulkStok"
                type="number"
                min="0"
                value={bulkStokValue}
                onChange={(e) => setBulkStokValue(e.target.value)}
                className="h-8 text-sm"
              />
              <p className="text-[10px] text-muted-foreground">
                Isi 0 untuk mengosongkan stok{' '}
                {bulkStokScope === 'kategori'
                  ? 'pada kategori ini'
                  : 'semua menu aktif'}.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsBulkStokOpen(false)}
            >
              Batal
            </Button>

            <Button
              onClick={handleBulkStokSubmit}
              disabled={
                savingBulkStok ||
                (bulkStokScope === 'kategori' && !bulkKategoriId)
              }
            >
              {savingBulkStok ? '...' : 'Terapkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Menu Dialog */}
      <Dialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Konfirmasi Hapus Menu
            </DialogTitle>

            <DialogDescription className="text-sm text-muted-foreground">
              Menu akan dihapus permanen.
              Tindakan ini tidak dapat
              dibatalkan. Yakin ingin
              melanjutkan?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setIsDeleteOpen(false)
              }
            >
              Batal
            </Button>

            <Button
              variant="destructive"
              onClick={confirmDelete}
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Kategori Dialog */}
      <Dialog
        open={isDeleteKategoriOpen}
        onOpenChange={
          setIsDeleteKategoriOpen
        }
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Konfirmasi Hapus Kategori
            </DialogTitle>

            <DialogDescription className="text-sm text-muted-foreground">
              Kategori{' '}
              <strong>
                {deleteKategoriName}
              </strong>{' '}
              akan dihapus permanen.
              Menu yang menggunakan
              kategori ini tidak akan
              terhapus, tetapi akan
              kehilangan kategori-nya.
              Yakin ingin melanjutkan?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setIsDeleteKategoriOpen(
                  false
                )
              }
            >
              Batal
            </Button>

            <Button
              variant="destructive"
              onClick={
                confirmDeleteKategori
              }
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Preview Dialog */}
      <Dialog
        open={previewImage !== null}
        onOpenChange={() =>
          setPreviewImage(null)
        }
      >
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>
              Preview Foto
            </DialogTitle>
          </DialogHeader>

          {previewImage && (
            <div className="flex items-center justify-center p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage}
                alt="Preview"
                className="max-w-full max-h-[60vh] object-contain rounded-lg"
              />
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setPreviewImage(null)
              }
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
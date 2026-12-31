'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { JenisTagMenu } from '@prisma/client';
import {
  beriTagOtomatisMenuTanpaTag,
  createTagMenu,
  deleteTagMenu,
  getTagMenus,
  updateTagMenu,
  type TagMenuInfo,
} from '@/app/actions/menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Box,
  Flame,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Tags,
  Trash2,
  type LucideIcon,
} from 'lucide-react';

type OpsiJenis = {
  value: JenisTagMenu;
  label: string;
  deskripsi: string;
  icon: LucideIcon;
  ikonWarna: string;
  chipWarna: string;
};

const JENIS_OPSI: OpsiJenis[] = [
  {
    value: 'bahan',
    label: 'Bahan',
    deskripsi: 'Isi khas yang disebut customer',
    icon: Package,
    ikonWarna: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    chipWarna: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
  },
  {
    value: 'rasa',
    label: 'Rasa',
    deskripsi: 'Cita rasa yang sering disebut',
    icon: Flame,
    ikonWarna: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    chipWarna: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  },
  {
    value: 'karakter',
    label: 'Karakter',
    deskripsi: 'Tekstur, suhu, atau cara penyajian',
    icon: Sparkles,
    ikonWarna: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    chipWarna: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
  },
  {
    value: 'lainnya',
    label: 'Lainnya',
    deskripsi: 'Kata kunci khusus restoran',
    icon: Box,
    ikonWarna: 'bg-muted text-muted-foreground',
    chipWarna: 'border-border bg-muted text-muted-foreground',
  },
];

function KepanjanganChips({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [terbuka, setTerbuka] = useState(false);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cek = () => setOverflow(el.scrollHeight > el.clientHeight + 2);
    cek();
    const ro = new ResizeObserver(cek);
    ro.observe(el);
    return () => ro.disconnect();
  }, [children]);

  return (
    <div className="mt-3">
      <div ref={ref} className={className} style={terbuka ? undefined : { maxHeight: '6.5rem', overflow: 'hidden' }}>
        {children}
      </div>
      {(overflow || terbuka) && (
        <button
          type="button"
          className="mt-2 text-xs font-medium text-primary hover:underline"
          onClick={() => setTerbuka((v) => !v)}
        >
          {terbuka ? 'Sembunyikan' : 'Lihat selengkapnya'}
        </button>
      )}
    </div>
  );
}

export function TagMenuManagement({ tabs }: { tabs?: ReactNode } = {}) {
  const [tags, setTags] = useState<TagMenuInfo[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TagMenuInfo | null>(null);
  const [form, setForm] = useState<{ namaTag: string; jenis: JenisTagMenu }>({
    namaTag: '',
    jenis: 'lainnya',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoTag, setAutoTag] = useState(false);
  const [notifikasi, setNotifikasi] = useState<string | null>(null);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      setTags(await getTagMenus());
    } catch {
      setTags([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  function bukaDialog(tag?: TagMenuInfo) {
    setEditing(tag ?? null);
    setForm({
      namaTag: tag?.namaTag ?? '',
      jenis: (tag?.jenis ?? 'lainnya') as JenisTagMenu,
    });
    setError(null);
    setOpen(true);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const hasil = editing
        ? await updateTagMenu(editing.id, form)
        : await createTagMenu(form);
      if (hasil && 'error' in hasil && typeof hasil.error === 'string') {
        setError(hasil.error);
        return;
      }
      setOpen(false);
      await muat();
    } finally {
      setSaving(false);
    }
  }

  async function jalankanTagOtomatis() {
    if (!window.confirm('Beri tag otomatis ke semua menu yang belum punya tag sama sekali? Tag dibuat dari kecocokan nama/deskripsi/kategori menu dengan tag aktif.')) return;
    setAutoTag(true);
    setError(null);
    setNotifikasi(null);
    try {
      const hasil = await beriTagOtomatisMenuTanpaTag();
      if (hasil && 'error' in hasil && typeof hasil.error === 'string') {
        setError(hasil.error);
        return;
      }
      setNotifikasi(`${hasil.diperbarui} menu diberi tag otomatis${hasil.tagBaru > 0 ? ` (${hasil.tagBaru} tag baru dibuat)` : ''}.`);
    } catch {
      setError('Gagal memberi tag otomatis. Coba lagi.');
    } finally {
      setAutoTag(false);
    }
  }

  async function hapus(tag: TagMenuInfo) {
    if (!window.confirm(`Nonaktifkan tag "${tag.namaTag}"? Menu yang memakainya tidak dihapus.`)) return;
    const hasil = await deleteTagMenu(tag.id);
    if (hasil && 'error' in hasil && typeof hasil.error === 'string') {
      setError(hasil.error);
      return;
    }
    await muat();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Kelola Tag Menu
        </h1>
        {tabs}
        <p className="max-w-3xl text-sm text-muted-foreground">
          Tag adalah kata kunci menu yang dipakai customer saat memesan lewat suara. Pilih tag di form <strong>Tambah/Edit Menu</strong>, lalu sistem rekomendasi akan mengenalinya. Total <strong>{tags.length}</strong> tag aktif.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          className="h-8"
          onClick={jalankanTagOtomatis}
          disabled={autoTag}
        >
          <Sparkles className="mr-2 size-4" />
          {autoTag ? 'Memberi tag...' : 'Beri Tag Otomatis'}
        </Button>
        <Button className="ml-auto h-8" onClick={() => bukaDialog()}>
          <Plus className="size-4" />
          <span className="ml-1.5">Tambah Tag</span>
        </Button>
      </div>

      {notifikasi && (
        <p className="text-xs border border-primary/30 bg-primary/5 text-primary rounded-md px-3 py-2">
          {notifikasi}
        </p>
      )}

      {error && (
        <p className="text-xs text-destructive border border-destructive/30 bg-destructive/5 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {JENIS_OPSI.map((opsi) => (
            <div key={opsi.value} className="h-36 animate-pulse rounded-2xl border bg-muted/30" />
          ))}
        </div>
      ) : tags.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card/50 py-14 text-center">
          <Tags className="mx-auto size-8 text-muted-foreground/50" />
          <p className="mt-2 text-sm font-medium">Belum ada tag aktif</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tambahkan tag pertama agar customer bisa memesan lewat kata kunci.
          </p>
          <Button className="mt-4 rounded-full" size="sm" onClick={() => bukaDialog()}>
            <Plus className="size-4" />
            <span className="ml-1.5">Tambah Tag Pertama</span>
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {JENIS_OPSI.map((opsi) => {
            const daftar = tags.filter((tag) => tag.jenis === opsi.value);
            const Icon = opsi.icon;
            return (
              <section key={opsi.value} className="rounded-2xl border bg-card p-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`flex size-9 items-center justify-center rounded-lg ${opsi.ikonWarna}`}>
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-semibold">{opsi.label}</p>
                      <p className="text-[11px] text-muted-foreground">{opsi.deskripsi}</p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="rounded-full px-2 text-[10px]">
                    {daftar.length}
                  </Badge>
                </div>

                {daftar.length > 0 ? (
                  <KepanjanganChips className="flex flex-wrap gap-1.5">
                    {daftar.map((tag) => (
                      <div
                        key={tag.id}
                        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium ${opsi.chipWarna}`}
                      >
                        <span>{tag.namaTag}</span>
                        <button
                          type="button"
                          aria-label={`Edit ${tag.namaTag}`}
                          className="rounded-full p-0.5 hover:bg-foreground/5"
                          onClick={() => bukaDialog(tag)}
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Nonaktifkan ${tag.namaTag}`}
                          className="rounded-full p-0.5 text-destructive hover:bg-foreground/5"
                          onClick={() => void hapus(tag)}
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    ))}
                  </KepanjanganChips>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Belum ada tag untuk jenis ini.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">{editing ? 'Edit Tag' : 'Tambah Tag Baru'}</DialogTitle>
            <DialogDescription>
              Pilih jenis yang paling menggambarkan tag agar rekomendasi suara lebih mudah dipahami.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={simpan} className="space-y-3">
            <div className="grid gap-1">
              <Label htmlFor="namaTag" className="text-xs">Nama Tag</Label>
              <Input
                id="namaTag"
                value={form.namaTag}
                maxLength={40}
                required
                onChange={(e) => setForm({ ...form, namaTag: e.target.value })}
                placeholder="Contoh: Petai"
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Jenis</Label>
              <Select
                value={form.jenis}
                onValueChange={(value) =>
                  setForm({ ...form, jenis: value as JenisTagMenu })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JENIS_OPSI.map((opsi) => (
                    <SelectItem key={opsi.value} value={opsi.value}>
                      {opsi.label} — {opsi.deskripsi}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

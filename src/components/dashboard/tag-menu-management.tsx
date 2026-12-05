'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { JenisTagMenu } from '@prisma/client';
import {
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
    ikonWarna: 'bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300',
    chipWarna: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-300',
  },
];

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
    <div className="space-y-4 p-3 md:p-4">
      {tabs}

      <section className="overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-emerald-50/60 to-card p-4 shadow-sm dark:via-primary/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Tags className="size-5" />
            </span>
            <div>
              <h2 className="font-heading text-xl font-semibold">Tag Menu</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Tag adalah kata kunci menu yang dipakai customer saat memesan lewat suara. Pilih tag di form <strong>Tambah/Edit Menu</strong>, lalu sistem rekomendasi akan mengenalinya.
              </p>
            </div>
          </div>
          <Button className="rounded-full shadow-sm" onClick={() => bukaDialog()}>
            <Plus className="size-4" />
            <span className="ml-1.5">Tambah Tag</span>
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border bg-card/80 px-3 py-2">
            <p className="text-[11px] text-muted-foreground">Total tag</p>
            <p className="font-heading text-xl font-semibold">{tags.length}</p>
          </div>
          {JENIS_OPSI.slice(0, 3).map((opsi) => (
            <div key={opsi.value} className="rounded-xl border bg-card/80 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{opsi.label}</p>
              <p className="font-heading text-xl font-semibold">
                {tags.filter((tag) => tag.jenis === opsi.value).length}
              </p>
            </div>
          ))}
        </div>
      </section>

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
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {daftar.map((tag) => (
                      <div
                        key={tag.id}
                        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium ${opsi.chipWarna}`}
                      >
                        <span>{tag.namaTag}</span>
                        <button
                          type="button"
                          aria-label={`Edit ${tag.namaTag}`}
                          className="rounded-full p-0.5 hover:bg-black/5"
                          onClick={() => bukaDialog(tag)}
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Nonaktifkan ${tag.namaTag}`}
                          className="rounded-full p-0.5 text-destructive hover:bg-black/5"
                          onClick={() => void hapus(tag)}
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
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

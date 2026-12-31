'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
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
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Ticket, Search, ToggleLeft, ToggleRight } from 'lucide-react';
import { TableSkeleton } from '@/components/ui/page-skeleton';

import {
  getVoucherList,
  createVoucher,
  updateVoucher,
  setStatusVoucher,
  deleteVoucher,
  type VoucherWithUsage,
} from '@/app/actions/voucher';
import { getKategoriMenus } from '@/app/actions/menu';

type FormState = {
  kode: string;
  namaVoucher: string;
  deskripsi: string;
  diskonPersen: string;
  minimalBelanja: string;
  statusVoucher: 'aktif' | 'nonaktif';
  semuaKategori: boolean;
  kategoriIds: number[];
};

const formKosong: FormState = {
  kode: '',
  namaVoucher: '',
  deskripsi: '',
  diskonPersen: '',
  minimalBelanja: '0',
  statusVoucher: 'aktif',
  semuaKategori: true,
  kategoriIds: [],
};

function formatRupiah(nilai: number): string {
  return `Rp ${Math.round(nilai).toLocaleString('id-ID')}`;
}

export function VoucherManagement({ tabs }: { tabs?: ReactNode } = {}) {
  const [vouchers, setVouchers] = useState<VoucherWithUsage[]>([]);
  const [kategoris, setKategoris] = useState<{ id: number; namaKategori: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(formKosong);
  const [langkah, setLangkah] = useState(1);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const muatVoucher = useCallback(async () => {
    try {
      setLoading(true);
      const [data, daftarKategori] = await Promise.all([
        getVoucherList(),
        getKategoriMenus(),
      ]);
      setVouchers(data);
      setKategoris(
        daftarKategori
          .filter((k) => !k.deletedAt)
          .map((k) => ({ id: k.id, namaKategori: k.namaKategori })),
      );
    } catch {
      setError('Gagal memuat data voucher');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muatVoucher();
  }, [muatVoucher]);

  const vouchersTersaring = vouchers.filter((v) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      v.kode.toLowerCase().includes(q) ||
      v.namaVoucher.toLowerCase().includes(q)
    );
  });

  const bukaTambah = () => {
    setEditingId(null);
    setForm(formKosong);
    setError(null);
    setLangkah(1);
    setIsOpen(true);
  };

  const bukaEdit = (voucher: VoucherWithUsage) => {
    setEditingId(voucher.id);
    setForm({
      kode: voucher.kode,
      namaVoucher: voucher.namaVoucher,
      deskripsi: voucher.deskripsi ?? '',
      diskonPersen: String(voucher.diskonPersen),
      minimalBelanja: String(voucher.minimalBelanja),
      statusVoucher: voucher.statusVoucher,
      semuaKategori: voucher.kategoriIds.length === 0,
      kategoriIds: voucher.kategoriIds,
    });
    setError(null);
    setLangkah(1);
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const diskonPersen = Number(form.diskonPersen);
    const minimalBelanja = Number(form.minimalBelanja);

    if (!form.kode.trim()) {
      setError('Kode voucher wajib diisi');
      return;
    }
    if (!form.namaVoucher.trim()) {
      setError('Nama voucher wajib diisi');
      return;
    }
    if (!Number.isInteger(diskonPersen) || diskonPersen < 1 || diskonPersen > 100) {
      setError('Diskon harus berupa angka bulat antara 1 sampai 100');
      return;
    }
    if (!Number.isFinite(minimalBelanja) || minimalBelanja < 0) {
      setError('Minimal belanja tidak boleh negatif');
      return;
    }
    if (!form.semuaKategori && form.kategoriIds.length === 0) {
      setError('Pilih minimal satu kategori');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        kode: form.kode.trim(),
        namaVoucher: form.namaVoucher.trim(),
        deskripsi: form.deskripsi.trim() || null,
        diskonPersen,
        minimalBelanja,
        statusVoucher: form.statusVoucher,
        kategoriIds: form.semuaKategori ? [] : form.kategoriIds,
      };

      const hasil =
        editingId === null
          ? await createVoucher(payload)
          : await updateVoucher(editingId, payload);

      if ('error' in hasil && hasil.error) {
        setError(hasil.error);
        setSubmitting(false);
        return;
      }

      setIsOpen(false);
      setEditingId(null);
      setForm(formKosong);
      await muatVoucher();
    } catch {
      setError('Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (voucher: VoucherWithUsage) => {
    const statusBaru = voucher.statusVoucher === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await setStatusVoucher(voucher.id, statusBaru);
      await muatVoucher();
    } catch {
      setError('Gagal mengubah status voucher');
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await deleteVoucher(deleteId);
      setIsDeleteOpen(false);
      setDeleteId(null);
      await muatVoucher();
    } catch {
      setError('Gagal menghapus voucher');
    }
  };

  const voucherTerhapus = vouchers.find((v) => v.id === deleteId);
  const jumlahAktif = vouchers.filter((v) => v.statusVoucher === 'aktif').length;
  const jumlahNonaktif = vouchers.length - jumlahAktif;
  const totalDipakai = vouchers.reduce((sum, v) => sum + v.jumlahDipakai, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-2">
        <h2 className="font-heading text-2xl font-bold flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Ticket className="size-5" />
          </span>
          Kelola Voucher
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Buat kode voucher, atur diskon &amp; minimal belanja, dan aktifkan untuk pelanggan.
        </p>
        {tabs}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari kode atau nama voucher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-[280px] pl-9 text-sm"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-primary">{jumlahAktif} aktif</span>
          {' · '}
          <span className="font-medium text-muted-foreground">{jumlahNonaktif} nonaktif</span>
          {' · '}Total penggunaan: <span className="font-medium text-foreground">{totalDipakai}x</span>
        </p>
        <Button onClick={bukaTambah} className="ml-auto h-9 rounded-full">
          <Plus className="size-4 mr-1.5" />
          Tambah Voucher
        </Button>
      </div>

      {error && (
        <p className="text-sm text-destructive border border-destructive/30 bg-destructive/5 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <TableSkeleton columns={7} rows={6} />
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Kode</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead className="text-center">Diskon</TableHead>
                <TableHead>Min. Belanja</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">Dipakai</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vouchersTersaring.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-14">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Ticket className="size-8 opacity-40" />
                      <p className="text-sm">
                        {search ? 'Voucher tidak ditemukan.' : 'Belum ada voucher.'}
                      </p>
                      {!search && (
                        <Button variant="outline" size="sm" className="mt-1 rounded-full" onClick={bukaTambah}>
                          <Plus className="size-4 mr-1.5" />
                          Tambah Voucher Pertama
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                vouchersTersaring.map((voucher) => (
                  <TableRow key={voucher.id}>
                    <TableCell>
                      <span className="font-mono text-sm font-semibold bg-muted px-2 py-1 rounded-md">
                        {voucher.kode}
                      </span>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{voucher.namaVoucher}</p>
                      {voucher.deskripsi && (
                        <p className="text-xs text-muted-foreground">{voucher.deskripsi}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="font-bold text-primary">{voucher.diskonPersen}%</span>
                      <p className="text-[10px] text-muted-foreground">
                        {voucher.kategoriIds.length === 0
                          ? 'Semua kategori'
                          : `${voucher.kategoriIds.length} kategori`}
                      </p>
                    </TableCell>
                    <TableCell>{formatRupiah(voucher.minimalBelanja)}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          voucher.statusVoucher === 'aktif'
                            ? 'border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-border bg-muted text-muted-foreground'
                        }
                      >
                        {voucher.statusVoucher === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center text-sm text-muted-foreground">
                      {voucher.jumlahDipakai}x
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          title={voucher.statusVoucher === 'aktif' ? 'Nonaktifkan voucher' : 'Aktifkan voucher'}
                          onClick={() => handleToggleStatus(voucher)}
                        >
                          {voucher.statusVoucher === 'aktif' ? (
                            <>
                              <ToggleRight className="mr-1 size-4 text-primary" />
                              Aktif
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="size-4 mr-1 text-muted-foreground" />
                              Nonaktif
                            </>
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          title="Edit voucher"
                          onClick={() => bukaEdit(voucher)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8 text-destructive hover:text-destructive"
                          title="Hapus voucher"
                          onClick={() => {
                            setDeleteId(voucher.id);
                            setIsDeleteOpen(true);
                          }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Dialog form voucher */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId === null ? 'Tambah Voucher' : 'Edit Voucher'}</DialogTitle>
            <div className="flex items-center gap-1.5 pt-1">
              {['Info & Kode', 'Diskon & Cakupan'].map((label, index) => {
                const nomor = index + 1;
                return (
                  <div key={label} className="flex flex-1 items-center gap-1.5">
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        langkah === nomor
                          ? 'bg-primary text-primary-foreground'
                          : langkah > nomor
                            ? 'bg-primary/15 text-primary'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {langkah > nomor ? '✓' : nomor}
                    </span>
                    <span className={`truncate text-[10px] ${langkah === nomor ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                      {label}
                    </span>
                    {nomor < 2 && <span className="h-px flex-1 bg-border" />}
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
              if (langkah < 2 && form.kode.trim() && form.namaVoucher.trim()) setLangkah(2);
            }}
            className="space-y-3"
          >
            {langkah === 1 && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="kode">Kode Voucher</Label>
                  <Input
                    id="kode"
                    value={form.kode}
                    onChange={(e) => setForm({ ...form, kode: e.target.value.toUpperCase() })}
                    placeholder="PRINGMONI10"
                    className="uppercase"
                    maxLength={30}
                    autoFocus
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Kode voucher dipakai customer saat checkout.
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="namaVoucher">Nama Voucher</Label>
                  <Input
                    id="namaVoucher"
                    value={form.namaVoucher}
                    onChange={(e) => setForm({ ...form, namaVoucher: e.target.value })}
                    placeholder="Diskon 10% Semua Menu"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="deskripsi">Deskripsi (opsional)</Label>
                  <Input
                    id="deskripsi"
                    value={form.deskripsi}
                    onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                    placeholder="Berlaku untuk seluruh menu"
                  />
                </div>
              </>
            )}

            {langkah === 2 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="diskonPersen">Diskon (%)</Label>
                    <Input
                      id="diskonPersen"
                      type="number"
                      min={1}
                      max={100}
                      value={form.diskonPersen}
                      onChange={(e) => setForm({ ...form, diskonPersen: e.target.value })}
                      placeholder="10"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="minimalBelanja">Min. Belanja (Rp)</Label>
                    <Input
                      id="minimalBelanja"
                      type="number"
                      min={0}
                      value={form.minimalBelanja}
                      onChange={(e) => setForm({ ...form, minimalBelanja: e.target.value })}
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Cakupan Diskon</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={form.semuaKategori ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setForm({ ...form, semuaKategori: true, kategoriIds: [] })}
                    >
                      Semua kategori
                    </Button>
                    <Button
                      type="button"
                      variant={!form.semuaKategori ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setForm({ ...form, semuaKategori: false })}
                    >
                      Kategori tertentu
                    </Button>
                  </div>
                  {!form.semuaKategori && (
                    <div className="max-h-28 overflow-y-auto rounded-lg border p-2 grid grid-cols-2 gap-1.5">
                      {kategoris.length === 0 && (
                        <p className="col-span-2 text-xs text-muted-foreground">Belum ada kategori menu.</p>
                      )}
                      {kategoris.map((kategori) => {
                        const aktif = form.kategoriIds.includes(kategori.id);
                        return (
                          <button
                            key={kategori.id}
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                kategoriIds: aktif
                                  ? form.kategoriIds.filter((id) => id !== kategori.id)
                                  : [...form.kategoriIds, kategori.id],
                              })
                            }
                            className={`rounded-md border px-2 py-1 text-left text-xs transition-colors ${
                              aktif
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border hover:bg-muted'
                            }`}
                          >
                            {kategori.namaKategori}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Diskon hanya dihitung dari item pada kategori terpilih. Item kategori lain tetap harga penuh.
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="statusVoucher">Status</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={form.statusVoucher === 'aktif' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setForm({ ...form, statusVoucher: 'aktif' })}
                    >
                      Aktif
                    </Button>
                    <Button
                      type="button"
                      variant={form.statusVoucher === 'nonaktif' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setForm({ ...form, statusVoucher: 'nonaktif' })}
                    >
                      Nonaktif
                    </Button>
                  </div>
                </div>
              </>
            )}

            {error && <p className="text-sm text-destructive">{error}</p>}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="mr-auto"
                onClick={() => setIsOpen(false)}
                disabled={submitting}
              >
                Batal
              </Button>
              {langkah > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLangkah((prev) => prev - 1)}
                  disabled={submitting}
                >
                  <ChevronLeft className="mr-1 size-3.5" />
                  Sebelumnya
                </Button>
              )}
              {langkah < 2 ? (
                <Button
                  type="button"
                  disabled={!form.kode.trim() || !form.namaVoucher.trim()}
                  onClick={() => setLangkah(2)}
                >
                  Lanjut
                  <ChevronRight className="ml-1 size-3.5" />
                </Button>
              ) : (
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog konfirmasi hapus */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Voucher</DialogTitle>
            <DialogDescription>
              Voucher {voucherTerhapus?.kode} akan dihapus dan tidak bisa dipakai customer lagi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

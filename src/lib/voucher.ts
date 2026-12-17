/**
 * Helper perhitungan diskon voucher (pure, aman dipakai client & server).
 */

export interface VoucherItem {
  harga: number;
  jumlah: number;
  kategoriId?: number;
}

/** Hitung nilai potongan diskon dalam rupiah (dibulatkan ke rupiah penuh). */
export function hitungPotonganDiskon(subtotal: number, diskonPersen: number): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) return 0;
  const persen = Math.min(Math.max(diskonPersen, 0), 100);
  return Math.round((subtotal * persen) / 100);
}

/**
 * Subtotal yang memenuhi syarat voucher.
 * kategoriIds kosong = semua kategori; terisi = hanya kategori terpilih.
 */
export function hitungSubtotalVoucher(items: VoucherItem[], kategoriIds: number[]): number {
  if (!Array.isArray(kategoriIds) || kategoriIds.length === 0) {
    return items.reduce((sum, item) => sum + item.harga * item.jumlah, 0);
  }
  const boleh = new Set(kategoriIds);
  return items.reduce(
    (sum, item) => sum + (item.kategoriId !== undefined && boleh.has(item.kategoriId) ? item.harga * item.jumlah : 0),
    0,
  );
}

/** Potongan voucher dihitung hanya dari subtotal yang memenuhi syarat kategori. */
export function hitungPotonganVoucher(
  items: VoucherItem[],
  diskonPersen: number,
  kategoriIds: number[],
): number {
  return hitungPotonganDiskon(hitungSubtotalVoucher(items, kategoriIds), diskonPersen);
}

/** Format nominal rupiah tanpa desimal untuk tampilan ringkas. */
export function formatRupiah(nilai: number): string {
  return `Rp ${Math.round(nilai).toLocaleString("id-ID")}`;
}

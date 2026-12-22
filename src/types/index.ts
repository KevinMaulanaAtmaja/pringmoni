export type RoleUser = 'owner' | 'cashier' | 'waiter' | 'kitchen' | 'gudang'

export interface User {
  id: number
  username: string
  email?: string
  role: RoleUser
  status: boolean
}

export interface UserWithRole {
  id: number
  username: string
  email: string | null
  role: RoleUser
  status: boolean
  createdAt: Date
}

export interface CreateUserInput {
  username: string
  email?: string
  password: string
  role: RoleUser
}

export interface UpdateUserInput {
  id: number
  username: string
  email?: string
  role: RoleUser
  status: boolean
  password?: string
}

export interface UserResponse {
  success?: boolean
  error?: string
  data?: UserWithRole
}

export type StatusMeja = 'kosong' | 'terpakai' | 'dipesan'

/** Reservasi aktif terbaru untuk satu meja (null kalau tidak ada). */
export interface MejaReservasiAktif {
  id: number
  kodeReservasi: string | null
  namaPelanggan: string | null
  statusReservasi: string
  waktuKedatangan: Date | string
  jumlahOrang: number
}

export interface TipeMeja {
  id: number
  namaTipe: string
  tokenTipe: string
  /** Alias opsional (hanya tipe Bebas) yang menggantikan token asli di tampilan; token asli tetap tersimpan. */
  tokenTipeAlias?: string | null
  prefixKode: string
  /** Meja dengan tipe ini hanya boleh dipesan oleh 1 customer (kapasitas tetap dipatuhi). */
  khususSatuCustomer: boolean
  /** Tipe ini dipakai sebagai pool opsi "Meja Bebas" di reservasi customer. */
  modeBebas: boolean
  jumlahMeja?: number
}

export interface Meja {
  id: number
  nomorMeja: string
  tipeMeja: string
  kapasitas: number
  tokenMeja?: string
  statusMeja: StatusMeja
  tipeMejaId?: number | null
  namaTipe?: string | null
  tokenTipe?: string | null
  khususSatuCustomer?: boolean
  modeBebas?: boolean
  /** Reservasi aktif terbaru yang menahan meja (null kalau tidak ada). */
  reservasiAktif?: MejaReservasiAktif | null
}

// ── Shift Kasir ───────────────────────────────────────────────────────────────
export type StatusShift = 'ACTIVE' | 'CLOSED'

export interface ShiftAktif {
  id: number
  kasirId: number
  kasirUsername: string
  tanggal: string
  waktuMasuk: string
  waktuKeluar: string | null
  uangAwal: number
  uangAkhir: number | null
  statusShift: StatusShift
  totalTransaksi: number
  totalPendapatan: number
  totalTunai: number
  totalNonTunai: number
  /** Total kas keluar (pengeluaran tunai) selama shift. */
  totalKasKeluar: number
  selisihKas: number | null
  keterangan: string | null
  /** Slot jadwal yang dijalani shift ini (null bila dibuka sebelum fitur jadwal). */
  jadwalShiftId: number | null
  /** Nama slot jadwal (mis. "Pagi"). */
  namaJadwal: string | null
  /** True bila shift ditutup otomatis oleh sistem, bukan oleh kasir. */
  autoClosed: boolean
}

export interface ShiftRiwayat extends ShiftAktif {
  /** Uang kas fisik yang seharusnya ada di laci saat menutup shift. */
  uangHarapAkhir: number
  /** Shift yang uang akhirnya berpindah ke shift ini (aturan 7). */
  sumberShiftId: number | null
  sumberShiftKasir: string | null
}

/** Template slot shift harian yang diatur owner. Jam = menit dari tengah malam. */
export interface JadwalShift {
  id: number
  nama: string
  jamMulai: number
  jamSelesai: number
  urutan: number
  aktif: boolean
}

export interface KasKeluarItem {
  id: number
  nominal: number
  keterangan: string
  createdAt: string
  userName: string | null
}

export type StatusMenu = 'tersedia' | 'habis' | 'nonaktif'

/** Pringmoni mencakup 2 tempat: Resto dan Cafe */
export type LokasiMenu = 'resto' | 'cafe'

export interface KategoriMenu {
  id: number
  namaKategori: string
  lokasi: LokasiMenu
  pilihanSuhu?: boolean
  cetakCopyMinuman?: boolean
}

export interface Menu {
  id: number
  namaMenu: string
  deskripsi: string | null
  harga: number
  kategoriId: number
  kategori?: KategoriMenu
  statusMenu: StatusMenu
  fotoUrl: string | null
}

// Type for customer menu display (returned by getMenusForCustomer)
export interface CustomerMenu {
  id: number
  namaMenu: string
  deskripsi: string | null
  harga: number
  kategoriId?: number
  kategori: string
  statusMenu: StatusMenu
  fotoUrl: string | null
  menuFoto?: { id: number; fotoUrl: string }[]
  /** Lokasi asal menu (ikut kategori): resto atau cafe */
  lokasi?: LokasiMenu
  /** Kategorinya punya pilihan panas/dingin → pelanggan memilih varian saat pesan */
  pilihanSuhu?: boolean
  /** Punya >= 1 bahan di resep → stok dilacak otomatis (mode otomatis) */
  adaResep?: boolean
  /** Resep punya 1 bahan utama + 1 bumbu (indikator kualitas data) */
  resepLengkap?: boolean
  /** Sisa porsi maksimum dari stok bahan dapur */
  porsiTersedia?: number
  /** Bahan yang stoknya paling menentukan porsiTersedia */
  bahanPembatas?: string[]
  /** Detail masakan bebas dari form menu (mis. "petai, udang, berkuah") */
  detailMenu?: string | null
  /** Tag menu yang melekat pada menu ini */
  tagIds?: number[]
  tags?: { id: number; namaTag: string; slug: string }[]
}

export type StatusPesanan = 'menunggu' | 'diproses' | 'selesai' | 'dibatalkan' | 'refund'
export type StatusBayar = 'menunggu' | 'berhasil' | 'dibatalkan' | 'refund'
export type MetodePembayaran = 'qris' | 'tunai' | 'transfer'

export type StatusVoucher = 'aktif' | 'nonaktif'

/** Voucher aktif yang bisa dipilih customer */
export interface VoucherOpsi {
  id: number
  kode: string
  namaVoucher: string
  deskripsi: string | null
  diskonPersen: number
  minimalBelanja: number
  /** Kosong = semua kategori; terisi = hanya kategori ini yang dapat diskon */
  kategoriIds: number[]
}

/** Voucher yang sedang dipakai pada keranjang (diskon dihitung ulang dari subtotal) */
export interface VoucherTerpakai {
  kode: string
  namaVoucher: string
  diskonPersen: number
  minimalBelanja: number
  kategoriIds: number[]
}

export interface DetailPesananItem {
  id: number
  menuId: number
  menuName: string
  jumlah: number
  hargaSaatPesan: number
  catatanItem: string | null
  fotoUrls?: string[]
  cetakCopyMinuman?: boolean
}

export interface Pesanan {
  id: number
  mejaId: number
  meja?: Meja
  waiterId?: number
  kasirId?: number
  statusPesanan: StatusPesanan
  catatan: string | null
  namaPelanggan?: string | null
  totalHarga: number
  biayaAdmin?: number
  ppn?: number
  metodePembayaran?: MetodePembayaran
  jumlahBayar?: number
  kembalian: number
  statusPembayaran: StatusBayar
  createdAt: string
  detailPesanan: DetailPesananItem[]
}

export interface DashboardStats {
  totalPesananHariIni: number
  totalPendapatanHariIni?: number
  mejaTerpakai: number
  mejaKosong: number
  pesananMenunggu: number
}

// Laporan types
export type PeriodeLaporan = 'harian' | 'mingguan' | 'bulanan' | 'tahunan'

export interface ItemLaporanPesanan {
  id: number
  nomorMeja: string
  namaPelanggan: string | null
  totalHarga: number
  statusPesanan: string
  metodePembayaran: string | null
  statusPembayaran: string
  createdAt: Date | string
  kasirUsername: string | null
  waiterUsername: string | null
  items: Array<{
    namaMenu: string
    jumlah: number
    hargaSaatPesan: number
  }>
}

export interface LaporanPendapatan {
  periode: string
  label: string
  totalPendapatan: number
  totalPesanan: number
  totalItemTerjual: number
  tunai: number
  qris: number
  transfer: number
  rataRataPesanan: number
  detailPesanan: ItemLaporanPesanan[]
}

export interface MenuTerlaris {
  namaMenu: string
  kategori: string
  totalTerjual: number
  totalPendapatan: number
}

export interface LaporanMenuTerlaris {
  periode: string
  label: string
  menus: MenuTerlaris[]
}

export interface LaporanKasir {
  periode: string
  label: string
  daftarKasir: Array<{
    username: string
    totalTransaksi: number
    totalPendapatan: number
    tunai: number
    qris: number
    transfer: number
    rataRata: number
  }>
}

export interface LaporanSummary {
  harian: LaporanPendapatan
  mingguan: LaporanPendapatan
  bulanan: LaporanPendapatan
  tahunan: LaporanPendapatan
  menuTerlaris: MenuTerlaris[]
  laporanKasir: LaporanKasir
}

// Grafik & Perbandingan types
export interface GrafikPoint {
  label: string
  pendapatan: number
  pesanan: number
}

export interface PerbandinganData {
  periodeSebelumnya: string
  nominalSebelumnya: number
  nominalSekarang: number
  pesananSebelumnya: number
  pesananSekarang: number
  growthPendapatan: number
  growthPesanan: number
}

export interface KategoriAnalisis {
  namaKategori: string
  totalTerjual: number
  totalPendapatan: number
  persentase: number
}

export interface AnalisisTambahan {
  cancelRate: number
  totalBatal: number
  totalPesanan: number
  rataItemPerPesanan: number
}

export interface BandingData {
  label: string
  pendapatan: number
  pesanan: number
  itemTerjual: number
  rataRata: number
  tunai: number
  qris: number
  transfer: number
  cancelRate: number
  topMenu: MenuTerlaris[]
  grafik: GrafikPoint[]
}

// Stok Bahan types
export type KategoriBahan = 'bahan_utama' | 'bumbu' | 'kondimen'
export type SatuanStok = 'kg' | 'pcs' | 'pack' | 'bungkus'
export type StatusStok = 'tersedia' | 'menipis' | 'habis'
export type JenisPerubahanStok = 'restock' | 'penggunaan' | 'koreksi' | 'limbah'

export interface StokBahan {
  id: number
  namaBahan: string
  kategori: KategoriBahan
  stokQty: number
  satuan: SatuanStok
  stokMinimum: number
  hargaPerSatuan: number
  statusStok: StatusStok
  keterangan: string | null
  createdAt: Date
}

export interface RiwayatStok {
  id: number
  stokBahanId: number
  namaBahan: string
  stokSebelum: number
  stokSesudah: number
  jumlahPerubahan: number
  jenisPerubahan: JenisPerubahanStok
  keterangan: string | null
  userName: string | null
  createdAt: string
}

export interface CreateStokBahanInput {
  namaBahan: string
  kategori: KategoriBahan
  stokQty: number
  satuan: SatuanStok
  stokMinimum: number
  hargaPerSatuan: number
  keterangan?: string
}

export interface UpdateStokBahanInput {
  id: number
  namaBahan: string
  kategori: KategoriBahan
  stokQty: number
  satuan: SatuanStok
  stokMinimum: number
  hargaPerSatuan: number
  statusStok: StatusStok
  keterangan?: string
}

export interface RincianSkor {
  cbf: number
  cf: number
  stok: number
}

export interface TagRekomendasi {
  id: number
  namaTag: string
  slug: string
}

export interface StatistikRekomendasi {
  jumlahKandidat: number
  cfAktif: boolean
  rataRata: RincianSkor
  bobot: { cbf: number; cf: number; stok: number }
}

export interface RekomendasiMenu {
  menuId: number
  skor: number
  rincian: RincianSkor
  alasanSingkat?: string
}

export interface VoiceRecommendation {
  mood: string
  alasan: string
  rekomendasi: RekomendasiMenu[]
  statistik?: StatistikRekomendasi
  tagDipakai?: TagRekomendasi[]
}

export interface HasilSpeech {
  id: number
  transkrip: string
  sumber: string
  fitur: string
  tokenMeja?: string | null
  panjangKata: number
  createdAt: Date | string
}
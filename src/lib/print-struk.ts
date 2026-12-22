import { jsPDF } from "jspdf"
import { hitungAdminFee } from "@/lib/fee"
import { pisahCatatanItem } from "@/lib/catatan-item"

interface StrukItem {
  nama: string
  jumlah: number
  harga: number
  catatan?: string | null
  cetakCopyMinuman?: boolean
}

type CopyType = "pelanggan" | "dapur" | "bar"

interface StrukData {
  id: number
  nomorMeja: string
  items: StrukItem[]
  totalHarga: number
  dpNominal?: number
  metodePembayaran?: string | null
  jumlahBayar?: number | null
  kembalian?: number
  createdAt: Date | string
  waiterUsername?: string | null
  kasirUsername?: string | null
  namaPelanggan?: string | null
  subtotal?: number
  diskon?: number
  adminFee?: number
  ppn?: number
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(amount)
}

// Jarak antar baris: sedikit ruang atas/bawah untuk teks font 11 (tinggi glyph ~3,9 mm)
const JARAK_BARIS = 4.5

// Satu panjang garis untuk semua pemisah, termasuk footer
function garisPemisah(doc: jsPDF) {
  return "=".repeat(doc.internal.pageSize.getWidth() < 65 ? 18 : 28)
}

function centerText(doc: jsPDF, text: string, y: number, size = 11) {
  doc.setFontSize(size)
  const pageWidth = doc.internal.pageSize.getWidth()
  const textWidth = doc.getTextWidth(text)
  doc.text(text, (pageWidth - textWidth) / 2, y)
}

function rightText(doc: jsPDF, text: string, y: number, margin: number) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const textWidth = doc.getTextWidth(text)
  doc.text(text, pageWidth - margin - textWidth, y)
}

function nomorPesanan(id: number, date: Date | string) {
  const d = new Date(date)
  const tgl = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `ORD/${tgl}/${String(id).padStart(4, '0')}`
}

function renderStruk(doc: jsPDF, data: StrukData, startY: number, copyType: CopyType = "pelanggan", showWifi: boolean = true, mg: number = 10, printedAt: Date | string = new Date()): number {
  const pw = doc.internal.pageSize.getWidth()
  const is58 = pw < 65
  const sepLine = garisPemisah(doc)
  const kitchen = copyType !== "pelanggan"
  const items = copyType === "bar" ? data.items.filter((item) => item.cetakCopyMinuman) : data.items
  const maxNama = is58 ? (kitchen ? 18 : 12) : (kitchen ? 28 : 18)
  let y = startY

  if (!kitchen) {
    doc.setFont("helvetica", "bold")
    centerText(doc, "PRINGMONI", y, 20)
    y += 8.5
    doc.setFont("helvetica", "normal")
    centerText(doc, "Restoran Pringsewu", y, 11)
    y += JARAK_BARIS
    if (data.namaPelanggan) {
      centerText(doc, `Atas Nama: ${data.namaPelanggan}`, y, 11)
      y += JARAK_BARIS
    }

    y += JARAK_BARIS / 2
    centerText(doc, sepLine, y, 9)
    y += JARAK_BARIS
  } else {
    doc.setFont("helvetica", "bold")
    centerText(doc, copyType === "bar" ? "BAR ORDER" : "KITCHEN ORDER", y, 14)
    y += 6.5
  }

  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.text(nomorPesanan(data.id, data.createdAt), mg, y)
  doc.setFont("helvetica", "normal")
  rightText(doc, `Meja ${data.nomorMeja}`, y, mg)
  y += JARAK_BARIS
  doc.text(new Date(data.createdAt).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }), mg, y)
  y += JARAK_BARIS

  if (!kitchen) {
    if (data.kasirUsername) {
      doc.text(`Kasir: ${data.kasirUsername}`, mg, y)
      y += JARAK_BARIS
    }
    if (data.metodePembayaran) {
      doc.text(`Metode: ${data.metodePembayaran.toUpperCase()}`, mg, y)
      y += JARAK_BARIS
    }
  }

  y += JARAK_BARIS / 2
  centerText(doc, sepLine, y, 9)
  y += JARAK_BARIS

  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.text("Item", mg, y)
  if (!kitchen) rightText(doc, "Harga", y, mg)
  y += JARAK_BARIS
  doc.setFont("helvetica", "normal")

  for (const item of items) {
    const { varian, catatan } = pisahCatatanItem(item.catatan)
    const batasNama = varian ? Math.max(8, maxNama - 8) : maxNama
    const nama = item.nama.length > batasNama ? item.nama.slice(0, batasNama - 2) + ".." : item.nama
    const labelVarian = varian ? ` [${varian.toUpperCase()}]` : ""
    doc.text(`${item.jumlah}x ${nama}${labelVarian}`, mg, y)
    if (!kitchen) rightText(doc, formatRupiah(item.harga * item.jumlah), y, mg)
    y += JARAK_BARIS
    if (catatan) {
      const batasCatatan = is58 ? 32 : 44
      const teksCatatan = catatan.length > batasCatatan ? catatan.slice(0, batasCatatan - 2) + ".." : catatan
      doc.setFontSize(9)
      doc.text(`   ${teksCatatan}`, mg, y)
      doc.setFontSize(11)
      y += JARAK_BARIS
    }
  }

  if (!kitchen) {
    y += JARAK_BARIS / 2
    centerText(doc, sepLine, y, 9)
    y += JARAK_BARIS

    const diskon = data.diskon ?? 0
    // totalHarga di DB sudah setelah diskon, jadi subtotal dikembalikan ke nilai sebelum diskon
    const subtotal = data.subtotal ?? data.totalHarga + diskon
    const adminFee = data.adminFee ?? (
      data.metodePembayaran === 'transfer' || data.metodePembayaran === 'qris'
        ? hitungAdminFee(data.metodePembayaran, subtotal)
        : 0
    )
    const ppn = data.ppn ?? 0

    doc.setFont("helvetica", "normal")
    doc.setFontSize(11)
    doc.text("Subtotal", mg, y)
    rightText(doc, formatRupiah(subtotal), y, mg)
    y += JARAK_BARIS

    if (diskon > 0) {
      doc.text("Diskon", mg, y)
      rightText(doc, formatRupiah(diskon), y, mg)
      y += JARAK_BARIS
    }

    if (adminFee > 0) {
      doc.text("Biaya Admin", mg, y)
      rightText(doc, formatRupiah(adminFee), y, mg)
      y += JARAK_BARIS
    }

    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    const grandTotal = subtotal - diskon + adminFee + ppn
    const dp = data.dpNominal || 0
    const sisaTagihan = Math.max(0, grandTotal - dp)
    const totalStr = `Rp ${grandTotal.toLocaleString("id-ID")}`
    doc.text("TOTAL", mg, y)
    rightText(doc, totalStr, y, mg)
    y += 6.5

    if (dp > 0) {
      doc.setFont("helvetica", "normal")
      doc.setFontSize(11)
      doc.text("DP Reservasi:", mg, y)
      rightText(doc, `- ${formatRupiah(dp)}`, y, mg)
      y += JARAK_BARIS

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("SISA TAGIHAN:", mg, y)
      rightText(doc, formatRupiah(sisaTagihan), y, mg)
      y += 6.5
    }

    doc.setFont("helvetica", "normal")
    doc.setFontSize(11)
    if (data.jumlahBayar != null) {
      doc.text(data.metodePembayaran === 'tunai' ? "Tunai:" : "Dibayar:", mg, y)
      rightText(doc, formatRupiah(data.jumlahBayar), y, mg)
      y += JARAK_BARIS
    }
    if (data.kembalian != null && (data.kembalian > 0 || data.metodePembayaran === 'tunai')) {
      doc.text("Kembalian:", mg, y)
      rightText(doc, formatRupiah(data.kembalian), y, mg)
      y += JARAK_BARIS
    }

    y += JARAK_BARIS / 2
    centerText(doc, sepLine, y, 9)
    y += JARAK_BARIS

    doc.setFont("helvetica", "normal")

    if (showWifi) {
      centerText(doc, "WiFi: pringsewu osing | Pass: pesandulu", y, 10)
      y += JARAK_BARIS
    }

    centerText(doc, `Printed at: ${new Date(printedAt).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`, y, 9)
    y += JARAK_BARIS
    centerText(doc, "Terima kasih sudah memesan!", y, 11)
    y += JARAK_BARIS
    centerText(doc, "~ Selamat menikmati ~", y, 11)
    y += JARAK_BARIS
  }

  return y
}

function renderAllPages(doc: jsPDF, data: StrukData, mg: number): number {
  const sepLine = garisPemisah(doc)
  const printedAt = new Date()

  let y = 6
  centerText(doc, sepLine, y, 11)
  y += JARAK_BARIS
  centerText(doc, "COPY PELANGGAN", y, 11)
  y += JARAK_BARIS
  centerText(doc, sepLine, y, 11)
  y += JARAK_BARIS
  y = renderStruk(doc, data, y, "pelanggan", true, mg, printedAt)

  y += JARAK_BARIS
  centerText(doc, sepLine, y, 11)
  y += JARAK_BARIS
  centerText(doc, "COPY KITCHEN", y, 11)
  y += JARAK_BARIS
  centerText(doc, sepLine, y, 11)
  y += JARAK_BARIS

  y = renderStruk(doc, data, y, "dapur", false, mg, printedAt)

  if (data.items.some((item) => item.cetakCopyMinuman)) {
    y += JARAK_BARIS
    centerText(doc, sepLine, y, 11)
    y += JARAK_BARIS
    centerText(doc, "COPY BAR", y, 11)
    y += JARAK_BARIS
    centerText(doc, sepLine, y, 11)
    y += JARAK_BARIS
    y = renderStruk(doc, data, y, "bar", false, mg, printedAt)
  }

  return y
}

function renderDoc(width: number, data: StrukData) {
  const mg = width < 65 ? 5 : 10
  const tempDoc = new jsPDF({ unit: "mm", format: [width, 500] })
  const finalY = renderAllPages(tempDoc, data, mg)
  const pageHeight = Math.ceil(finalY) + 8

  const doc = new jsPDF({ unit: "mm", format: [width, pageHeight] })
  renderAllPages(doc, data, mg)

  doc.autoPrint()
  const blob = doc.output("blob")
  const url = URL.createObjectURL(blob)
  window.open(url)
}

export function printStruk(data: StrukData) {
  renderDoc(80, data)
}

export function printStruk58(data: StrukData) {
  renderDoc(58, data)
}

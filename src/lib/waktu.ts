const ZONA_WAKTU = "Asia/Jakarta"

export function awalHariJakarta(acuan: Date = new Date()): Date {
  const bagian = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_WAKTU,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(acuan)

  const ambil = (tipe: Intl.DateTimeFormatPartTypes) =>
    bagian.find((b) => b.type === tipe)?.value ?? ""

  return new Date(`${ambil("year")}-${ambil("month")}-${ambil("day")}T00:00:00+07:00`)
}

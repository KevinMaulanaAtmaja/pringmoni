"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  UKURAN_HALAMAN,
  type FilterHalaman,
  type HasilHalaman,
  type HasilHalamanOpsional,
  type OpsiHalaman,
} from "@/lib/paginasi"

type HasilFetch<T> = HasilHalaman<T> | HasilHalamanOpsional<T> | { error?: unknown } | T[]

function ekstrakHalaman<T>(hasil: HasilFetch<T>): HasilHalaman<T> | null {
  if (Array.isArray(hasil)) {
    return { items: hasil, total: hasil.length, halaman: 1, punyaLebih: false }
  }
  if (hasil && typeof hasil === "object" && "error" in hasil && hasil.error) {
    return null
  }
  if (hasil && typeof hasil === "object" && "items" in hasil && Array.isArray(hasil.items)) {
    const h = hasil as HasilHalamanOpsional<T>
    return {
      items: h.items,
      total: h.total ?? h.items.length,
      halaman: "halaman" in h && typeof h.halaman === "number" ? h.halaman : 1,
      punyaLebih: h.punyaLebih ?? false,
    }
  }
  return null
}

export function useHalaman<T>(
  fetcher: (opsi: OpsiHalaman) => Promise<HasilFetch<T>>,
  filter?: FilterHalaman,
  ukuran?: number
) {
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const filterRef = useRef(filter)
  filterRef.current = filter
  const kunci = useMemo(() => JSON.stringify(filter ?? {}), [filter])

  const [items, setItems] = useState<T[]>([])
  const [halaman, setHalaman] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const urutanRef = useRef(0)
  const halamanRef = useRef(1)

  const muat = useCallback(async (nomorHalaman: number) => {
    const urutan = ++urutanRef.current
    setLoading(true)
    try {
      const opsi: OpsiHalaman = {
        halaman: nomorHalaman,
        ...(ukuran ? { ukuran } : {}),
        filter: filterRef.current,
      }
      const hasil = ekstrakHalaman<T>(await fetcherRef.current(opsi))
      if (urutan !== urutanRef.current) return
      if (hasil) {
        const halamanAktif = hasil.halaman || nomorHalaman
        setItems(hasil.items)
        setTotal(hasil.total)
        setHalaman(halamanAktif)
        halamanRef.current = halamanAktif
      } else {
        setItems([])
        setTotal(0)
      }
    } catch {
      if (urutan !== urutanRef.current) return
      setItems([])
      setTotal(0)
    } finally {
      if (urutan === urutanRef.current) setLoading(false)
    }
  }, [ukuran])

  const keHalaman = useCallback((nomor: number) => {
    const target = Math.max(1, nomor)
    halamanRef.current = target
    setHalaman(target)
    void muat(target)
  }, [muat])

  const muatUlang = useCallback(async () => {
    await muat(halamanRef.current)
  }, [muat])

  useEffect(() => {
    halamanRef.current = 1
    setHalaman(1)
    void muat(1)
  }, [muat, kunci])

  const ukuranEfektif = ukuran ?? UKURAN_HALAMAN
  const totalHalaman = Math.max(1, Math.ceil(total / ukuranEfektif))

  return {
    items,
    loading,
    total,
    halaman,
    totalHalaman,
    keHalaman,
    muatUlang,
    setItems,
  }
}

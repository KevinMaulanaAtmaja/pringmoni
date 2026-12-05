"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { bacaCache, simpanCache } from "@/lib/live-cache"

type OpsiLiveAction = {
  intervalMs?: number
}

export function useLiveAction<T>(
  key: string,
  fn: () => Promise<T>,
  opsi: OpsiLiveAction = {}
) {
  const [data, setData] = useState<T | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const hasil = await fnRef.current()
      simpanCache(key, hasil)
      setData(hasil)
    } catch {
      const cache = bacaCache<T>(key)
      if (cache) setData(cache.data)
    } finally {
      setLoaded(true)
      setRefreshing(false)
    }
  }, [key])

  useEffect(() => {
    const cache = bacaCache<T>(key)
    if (cache) {
      setData(cache.data)
      setLoaded(true)
    }
    void refresh()

    if (opsi.intervalMs && opsi.intervalMs > 0) {
      const timer = setInterval(() => void refresh(), opsi.intervalMs)
      return () => clearInterval(timer)
    }
  }, [key, refresh, opsi.intervalMs])

  return { data, loaded, refreshing, refresh }
}

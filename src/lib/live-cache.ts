type EntriCache<T> = { data: T; at: number }

const memori = new Map<string, EntriCache<unknown>>()

export function bacaCache<T>(key: string): EntriCache<T> | undefined {
  return memori.get(key) as EntriCache<T> | undefined
}

export function simpanCache<T>(key: string, data: T): void {
  memori.set(key, { data, at: Date.now() })
}

export function hapusCache(key: string): void {
  memori.delete(key)
}

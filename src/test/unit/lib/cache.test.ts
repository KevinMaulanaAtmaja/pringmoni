import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { redisMock, RedisMock, unstableCacheMock } = vi.hoisted(() => {
  const redisMock = {
    get: vi.fn(),
    set: vi.fn(),
    incr: vi.fn(),
  }
  const RedisMock = vi.fn(function () {
    return redisMock
  })
  const unstableCacheMock = vi.fn((fn: () => unknown) => fn)
  return { redisMock, RedisMock, unstableCacheMock }
})

vi.mock('next/cache', () => ({ unstable_cache: unstableCacheMock }))
vi.mock('@upstash/redis', () => ({ Redis: RedisMock }))

async function muatCache() {
  vi.resetModules()
  return await import('@/lib/cache')
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  redisMock.get.mockResolvedValue(null)
  redisMock.set.mockResolvedValue('OK')
  redisMock.incr.mockResolvedValue(1)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

function aktifkanUpstash() {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://test.upstash.io')
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token-uji')
}

describe('cachedJSON', () => {
  it('menjalankan sumber data tanpa Upstash', async () => {
    const { cachedJSON } = await muatCache()
    const fn = vi.fn().mockResolvedValue({ nilai: 1 })

    await expect(
      cachedJSON({ domain: 'menu', key: 'tanpa-redis', ttl: 60 }, fn)
    ).resolves.toEqual({ nilai: 1 })

    expect(fn).toHaveBeenCalledTimes(1)
    expect(redisMock.get).not.toHaveBeenCalled()
    expect(redisMock.set).not.toHaveBeenCalled()
  })

  it('mengambil versi domain lalu menyimpan hasil saat miss', async () => {
    aktifkanUpstash()
    const { cachedJSON } = await muatCache()
    const data = { hasil: 'baru' }
    const fn = vi.fn().mockResolvedValue(data)
    redisMock.get.mockImplementation(async (key: string) => {
      if (key === 'pringmoni:cache:ver:menu') return 2
      return null
    })

    await expect(
      cachedJSON({ domain: 'menu', key: 'probe', ttl: 120 }, fn)
    ).resolves.toEqual(data)

    expect(redisMock.get).toHaveBeenNthCalledWith(1, 'pringmoni:cache:ver:menu')
    expect(redisMock.get).toHaveBeenNthCalledWith(2, 'pringmoni:cache:menu:v2:probe')
    expect(fn).toHaveBeenCalledTimes(1)
    expect(redisMock.set).toHaveBeenCalledWith(
      'pringmoni:cache:menu:v2:probe',
      data,
      { ex: 120 }
    )
  })

  it('mengembalikan hasil cache tanpa memanggil sumber saat hit', async () => {
    aktifkanUpstash()
    const { cachedJSON } = await muatCache()
    const fn = vi.fn().mockResolvedValue({ hasil: 'sumber' })
    const tersimpan = { hasil: 'cache' }
    redisMock.get.mockImplementation(async (key: string) => {
      if (key === 'pringmoni:cache:ver:menu') return 3
      return tersimpan
    })

    await expect(
      cachedJSON({ domain: 'menu', key: 'probe', ttl: 60 }, fn)
    ).resolves.toEqual(tersimpan)

    expect(fn).not.toHaveBeenCalled()
    expect(redisMock.set).not.toHaveBeenCalled()
  })

  it('fail-open saat Upstash error', async () => {
    aktifkanUpstash()
    const { cachedJSON } = await muatCache()
    const data = { hasil: 'db' }
    const fn = vi.fn().mockResolvedValue(data)
    redisMock.get.mockRejectedValue(new Error('redis down'))
    redisMock.set.mockRejectedValue(new Error('redis down'))

    await expect(
      cachedJSON({ domain: 'menu', key: 'probe', ttl: 60 }, fn)
    ).resolves.toEqual(data)

    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('bumpVersi', () => {
  it('menaikkan versi domain utama dan domain turunan laporan', async () => {
    aktifkanUpstash()
    const { bumpVersi } = await muatCache()
    redisMock.incr
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(2)

    await bumpVersi('pesanan')

    expect(redisMock.incr).toHaveBeenNthCalledWith(1, 'pringmoni:cache:ver:pesanan')
    expect(redisMock.incr).toHaveBeenNthCalledWith(2, 'pringmoni:cache:ver:laporan')
  })

  it('menginvalidasi dashboard saat menu berubah', async () => {
    aktifkanUpstash()
    const { bumpVersi } = await muatCache()

    await bumpVersi('menu')

    expect(redisMock.incr).toHaveBeenCalledTimes(3)
    expect(redisMock.incr).toHaveBeenNthCalledWith(1, 'pringmoni:cache:ver:menu')
    expect(redisMock.incr).toHaveBeenNthCalledWith(2, 'pringmoni:cache:ver:laporan')
    expect(redisMock.incr).toHaveBeenNthCalledWith(3, 'pringmoni:cache:ver:dashboard')
  })

  it('menginvalidasi cache yang menampilkan username saat user berubah', async () => {
    aktifkanUpstash()
    const { bumpVersi } = await muatCache()

    await bumpVersi('users')

    expect(redisMock.incr.mock.calls.map(([key]) => key)).toEqual([
      'pringmoni:cache:ver:users',
      'pringmoni:cache:ver:laporan',
      'pringmoni:cache:ver:logs',
      'pringmoni:cache:ver:shift',
      'pringmoni:cache:ver:reservasi',
      'pringmoni:cache:ver:pesanan',
    ])
  })

  it('tidak menggandakan domain yang sama', async () => {
    aktifkanUpstash()
    const { bumpVersi } = await muatCache()

    await bumpVersi('pesanan', 'laporan')

    expect(redisMock.incr).toHaveBeenCalledTimes(2)
    expect(redisMock.incr).toHaveBeenNthCalledWith(1, 'pringmoni:cache:ver:pesanan')
    expect(redisMock.incr).toHaveBeenNthCalledWith(2, 'pringmoni:cache:ver:laporan')
  })
})

import { describe, it, expect, vi, afterEach } from 'vitest'

// Mock server-only to no-op (vitest runs in Node, not Next.js server context)
vi.mock('server-only', () => ({}))

const { fetchLegalIdentity } = await import('../legal-identity')

// publicFetch сам добавляет префикс `/api/v1/public`. Первая версия передавала
// полный путь — уходило `/api/v1/public/api/v1/public/config`, backend отвечал 404,
// и серверный рендер реквизитов молча не работал НИКОГДА (срабатывал только
// клиентский fallback). Тесты провайдера этого не видели: они подменяют значение.
describe('fetchLegalIdentity', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('ходит ровно в /api/v1/public/config и достаёт блок legal', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          success: true,
          data: { legal: { entityName: 'ИП Тестов', entityInn: '1', entityOgrn: '2' } },
        }),
    })
    globalThis.fetch = fetchMock

    const result = await fetchLegalIdentity()

    const url = String(fetchMock.mock.calls[0]?.[0])
    expect(url).toMatch(/\/api\/v1\/public\/config$/)
    expect(url).not.toContain('/api/v1/public/api/')
    expect(result).toEqual({
      entityName: 'ИП Тестов',
      entityInn: '1',
      entityOgrn: '2',
      entityAddress: '',
      entityRegistrar: '',
      supportEmail: '',
    })
  })

  it('без наименования оператора — null (клиент догрузит сам)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 })

    expect(await fetchLegalIdentity()).toBeNull()
  })
})

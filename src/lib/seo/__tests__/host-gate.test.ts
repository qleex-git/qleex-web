import { describe, it, expect, vi, beforeEach } from 'vitest'

// Мокаем источники до импорта тестируемого модуля.
const headersMock = vi.fn()
const getHostContextMock = vi.fn()
const isStagingHostMock = vi.fn()

vi.mock('next/headers', () => ({ headers: () => headersMock() }))
vi.mock('@/lib/urls', () => ({
  getHostContext: (...a: unknown[]) => getHostContextMock(...a),
  isStagingHost: (...a: unknown[]) => isStagingHostMock(...a),
}))
vi.mock('server-only', () => ({}))

import { isIndexableHost } from '../host-gate'

function setup(host: string, ctx: string, staging: boolean) {
  headersMock.mockResolvedValue({ get: (k: string) => (k === 'host' ? host : null) })
  getHostContextMock.mockReturnValue(ctx)
  isStagingHostMock.mockReturnValue(staging)
}

describe('isIndexableHost — JSON-LD/schema gate', () => {
  beforeEach(() => vi.clearAllMocks())

  it('TRUE on client prod host', async () => {
    setup('qleex.com', 'client', false)
    expect(await isIndexableHost()).toBe(true)
  })

  it('TRUE on dev host', async () => {
    setup('localhost:3000', 'dev', false)
    expect(await isIndexableHost()).toBe(true)
  })

  it('FALSE on staging (even if client ctx)', async () => {
    setup('staging.qleex.com', 'client', true)
    expect(await isIndexableHost()).toBe(false)
  })

  it.each(['master', 'admin', 'support'])('FALSE on %s host', async (ctx) => {
    setup(`${ctx}.qleex.com`, ctx, false)
    expect(await isIndexableHost()).toBe(false)
  })
})

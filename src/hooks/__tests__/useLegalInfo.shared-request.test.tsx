// Один запрос реквизитов на страницу делят все потребители (подвал, оферта).
// Раньше запрос был привязан к AbortController ПЕРВОГО потребителя: тот
// размонтировался до ответа → запрос отменялся → getIdentity возвращал null →
// оставшийся подвал навсегда показывал «реквизиты временно недоступны».

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

import type { LegalIdentityInfo } from '@/lib/api/legal'

const VALUE: LegalIdentityInfo = {
  entityName: 'ИП Тестов',
  entityInn: '1',
  entityOgrn: '2',
  entityAddress: '',
  entityRegistrar: '',
  supportEmail: '',
}

const mocks = vi.hoisted(() => ({ getIdentity: vi.fn() }))
vi.mock('@/lib/api/legal', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/legal')>()
  return { ...actual, legalApi: { ...actual.legalApi, getIdentity: mocks.getIdentity } }
})

beforeEach(() => {
  // Модульный кэш хука — свежий на каждый тест.
  vi.resetModules()
  mocks.getIdentity.mockReset()
})

describe('useLegalInfo — общий запрос', () => {
  it('размонтирование первого потребителя не лишает данных второго', async () => {
    let resolve: (v: LegalIdentityInfo | null) => void = () => {}
    // Как настоящий getIdentity: отмена сигнала → null.
    mocks.getIdentity.mockImplementation(
      (signal?: AbortSignal) =>
        new Promise<LegalIdentityInfo | null>((res) => {
          resolve = res
          signal?.addEventListener('abort', () => res(null))
        }),
    )
    const { useLegalInfo } = await import('../useLegalInfo')
    function Probe({ id }: { id: string }) {
      const info = useLegalInfo()
      return <div data-testid={id}>{info ? info.entityName : 'пусто'}</div>
    }

    const first = render(<Probe id="first" />)
    render(<Probe id="second" />)
    await waitFor(() => expect(mocks.getIdentity).toHaveBeenCalledTimes(1))

    first.unmount()
    resolve(VALUE)

    await waitFor(() => expect(screen.getByTestId('second').textContent).toBe('ИП Тестов'))
  })
})

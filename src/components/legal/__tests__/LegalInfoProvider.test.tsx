// Раскрытие сведений об операторе не должно зависеть от выполнения JS.
//
// До 2026-08-01 подвал заполнялся ТОЛЬКО клиентским запросом: в исходном HTML
// реквизитов не было вовсе, а первые кадры каждой загрузки показывали надпись
// «Реквизиты временно недоступны». Для раскрытия по 149-ФЗ ст.10 ч.2 это слабее,
// чем серверный рендер. Теперь значение приходит из layout через провайдер, а
// клиентский запрос остался запасным путём — тест держит оба.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ getIdentity: vi.fn() }))
vi.mock('@/lib/api/legal', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/legal')>()
  return { ...actual, legalApi: { ...actual.legalApi, getIdentity: mocks.getIdentity } }
})

import { LegalInfoProvider } from '../LegalInfoProvider'
import { useLegalInfo } from '@/hooks/useLegalInfo'
import type { LegalIdentityInfo } from '@/lib/api/legal'

const SERVER_VALUE: LegalIdentityInfo = {
  entityName: 'ИП Иванов Кирилл Сергеевич',
  entityInn: '661904305443',
  entityOgrn: '326965800128815',
  entityAddress: '',
  entityRegistrar: '',
  supportEmail: 'support@qleex.com',
}

function Probe() {
  const info = useLegalInfo()
  return <div data-testid="probe">{info ? `${info.entityName}|${info.entityOgrn}` : 'пусто'}</div>
}

beforeEach(() => mocks.getIdentity.mockReset())

describe('сведения об операторе из серверного рендера', () => {
  it('значение доступно сразу, без похода в сеть', () => {
    render(
      <LegalInfoProvider value={SERVER_VALUE}>
        <Probe />
      </LegalInfoProvider>,
    )
    // Синхронно на первом же рендере — значит в HTML реквизиты уже есть
    // и заглушка «временно недоступны» не мелькает.
    expect(screen.getByTestId('probe').textContent).toBe(
      'ИП Иванов Кирилл Сергеевич|326965800128815',
    )
    expect(mocks.getIdentity).not.toHaveBeenCalled()
  })

  it('если сервер не отдал данные — клиентский запрос остаётся рабочим запасным путём', async () => {
    mocks.getIdentity.mockResolvedValue(SERVER_VALUE)
    render(
      <LegalInfoProvider value={null}>
        <Probe />
      </LegalInfoProvider>,
    )
    await waitFor(() => expect(mocks.getIdentity).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.getByTestId('probe').textContent).toContain('ИП Иванов Кирилл Сергеевич'),
    )
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const listMock = vi.hoisted(() => vi.fn())
const connectMock = vi.hoisted(() => vi.fn())
const disconnectMock = vi.hoisted(() => vi.fn())
const syncMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  mastersApi: {
    listCalendarSync: listMock,
    connectCalendarSync: connectMock,
    disconnectCalendarSync: disconnectMock,
    syncCalendarNow: syncMock,
  },
}))

const toastFn = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastFn }))

import CalendarSyncPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('CalendarSyncPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the 152-ФЗ notice + connect form', async () => {
    listMock.mockResolvedValue({ data: { data: [] } })
    await act(async () => { render(<CalendarSyncPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByTestId('pii-notice')).toBeInTheDocument())
    expect(screen.getByTestId('connect-form')).toBeInTheDocument()
    expect(screen.getByTestId('calendar-sync-empty')).toBeInTheDocument()
  })

  it('lists a connected RU calendar with the РФ badge', async () => {
    listMock.mockResolvedValue({
      data: { data: [{ id: 'a1', provider: 'YANDEX_360', piiLocality: 'RU_RESIDENT', direction: 'BOTH', status: 'ACTIVE', lastSyncedAt: '2026-01-15T10:00:00Z' }] },
    })
    await act(async () => { render(<CalendarSyncPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByTestId('calendar-sync-row')).toBeInTheDocument())
    expect(screen.getByText('Яндекс 360')).toBeInTheDocument()
    expect(screen.getByText('РФ')).toBeInTheDocument()
  })

  it('surfaces an account in ERROR state', async () => {
    listMock.mockResolvedValue({
      data: { data: [{ id: 'a2', provider: 'APPLE_ICLOUD', piiLocality: 'FOREIGN', direction: 'PULL', status: 'ERROR', lastError: 'auth failed' }] },
    })
    await act(async () => { render(<CalendarSyncPage />, { wrapper }) })
    await waitFor(() => expect(screen.getByTestId('sync-error')).toBeInTheDocument())
  })

  it('connects a calendar on submit', async () => {
    listMock.mockResolvedValue({ data: { data: [] } })
    connectMock.mockResolvedValue({ data: { data: { id: 'new', provider: 'YANDEX_360', piiLocality: 'RU_RESIDENT', direction: 'BOTH', status: 'ACTIVE' } } })
    await act(async () => { render(<CalendarSyncPage />, { wrapper }) })
    await screen.findByTestId('connect-form')

    fireEvent.change(screen.getByTestId('caldav-url'), { target: { value: 'https://caldav.yandex.ru/x/' } })
    fireEvent.change(screen.getByTestId('secret'), { target: { value: 'app-pass' } })
    await act(async () => { fireEvent.click(screen.getByTestId('connect-submit')) })

    await waitFor(() => expect(connectMock).toHaveBeenCalledTimes(1))
    expect(connectMock.mock.calls[0]![0]).toMatchObject({ provider: 'YANDEX_360', caldavUrl: 'https://caldav.yandex.ru/x/', secret: 'app-pass' })
    await waitFor(() => expect(toastFn.success).toHaveBeenCalled())
  })

  it('disconnects via the confirm dialog (not window.confirm)', async () => {
    listMock.mockResolvedValue({ data: { data: [{ id: 'a1', provider: 'YANDEX_360', piiLocality: 'RU_RESIDENT', direction: 'BOTH', status: 'ACTIVE' }] } })
    disconnectMock.mockResolvedValue({ data: { data: null } })
    await act(async () => { render(<CalendarSyncPage />, { wrapper }) })
    await screen.findByTestId('disconnect-btn')

    await act(async () => { fireEvent.click(screen.getByTestId('disconnect-btn')) })
    const confirmBtn = await screen.findByTestId('disconnect-confirm')
    await act(async () => { fireEvent.click(confirmBtn) })

    await waitFor(() => expect(disconnectMock).toHaveBeenCalledWith('a1'))
  })

  it('blocks submit without a CalDAV url', async () => {
    listMock.mockResolvedValue({ data: { data: [] } })
    await act(async () => { render(<CalendarSyncPage />, { wrapper }) })
    await screen.findByTestId('connect-form')
    fireEvent.change(screen.getByTestId('secret'), { target: { value: 'app-pass' } })
    await act(async () => { fireEvent.click(screen.getByTestId('connect-submit')) })
    expect(connectMock).not.toHaveBeenCalled()
    expect(toastFn.error).toHaveBeenCalled()
  })
})

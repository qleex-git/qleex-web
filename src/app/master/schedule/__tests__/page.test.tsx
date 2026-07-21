import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
    updateSlotStep: vi.fn(),
  },
  bookingsApi: {
    calendarList: vi.fn(),
  },
}))

import SchedulePage from '../page'
import { mastersApi, bookingsApi } from '@/lib/api'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)
const mockCalendarList = vi.mocked(bookingsApi.calendarList)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const profileData = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  bio: 'Мастер',
  city: 'Москва',
  avatarUrl: null,
  cancellationWindowHours: 24,
  services: [],
  schedule: [],
  portfolio: [],
  isActive: true,
  averageRating: null,
  reviewCount: 0,
  timezone: 'Europe/Moscow',
  createdAt: '2025-01-01T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCalendarList.mockResolvedValue({ data: { success: true, data: [] } } as never)
})

describe('Master Schedule Page', () => {
  it('renders "Расписание" heading', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Рабочее расписание' })).toBeInTheDocument()
    })
  })

  it('shows all 7 day labels', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    // Scoped to the weekly editor's day toggles: the recurring-breaks section
    // (live since Фаза 4) renders its own Пн…Вс weekday chips, so a bare
    // getByText('Пн') is now ambiguous.
    await waitFor(() => {
      expect(screen.getByLabelText('Включить Пн')).toBeInTheDocument()
    })
    for (const label of ['Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']) {
      expect(screen.getByLabelText(`Включить ${label}`)).toBeInTheDocument()
    }
  })

  /**
   * The predecessor of this test pinned a TEXT LINK to /master/profile, which
   * was the workaround for the missing targeted endpoint. `PUT
   * /app/masters/me/slot-step` exists now, so the control itself lives here and
   * the pointer is gone — one value, one place to edit it.
   */
  it('hosts the slot-step control itself, with no pointer at the profile form', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: { ...profileData, slotStepMinutes: 30 } } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('radiogroup', { name: 'Шаг записи' })).toBeInTheDocument()
    })
    expect(screen.getByRole('radio', { name: '30 мин' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('link', { name: /Шаг записи/i })).not.toBeInTheDocument()
  })

  it('writes the slot step through the targeted endpoint, never the full-replace profile PUT', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: { ...profileData, slotStepMinutes: 30 } } } as never)
    vi.mocked(mastersApi.updateSlotStep).mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })
    const option = await screen.findByRole('radio', { name: '15 мин' })
    await act(async () => { option.click() })

    // Step and strategy share one endpoint, and `slotStepMinutes` is required on
    // every call — so the pair is always sent, never a lone field.
    expect(mastersApi.updateSlotStep).toHaveBeenCalledWith({ slotStepMinutes: 15, slotType: 'FIXED' })
  })

  /**
   * The failure this pins: an errored profile query used to fall through to
   * `defaultSchedule()`, painting seven switched-off days that are
   * indistinguishable from a saved "я не работаю никогда" — the master reads it
   * as data loss.
   */
  it('shows a retryable error instead of an empty week when the profile fails to load', async () => {
    mockGetMyProfile.mockRejectedValue(new Error('network'))

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByTestId('schedule-load-error')).toBeInTheDocument()
    })
    expect(screen.queryByLabelText('Включить Пн')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
  })

  it('shows "Выходной" for disabled days', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      const offDays = screen.getAllByText('Выходной')
      expect(offDays).toHaveLength(7)
    })
  })
})

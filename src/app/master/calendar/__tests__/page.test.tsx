import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/master/calendar',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href }, children),
}))

const mockGetMyProfile = vi.fn()
const mockCalendarList = vi.fn()

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: () => mockGetMyProfile(),
  },
  bookingsApi: {
    calendarList: (from: string, to: string) => mockCalendarList(from, to),
  },
}))

import MasterCalendarPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const profileData = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  city: 'Екатеринбург',
  timezone: 'Asia/Yekaterinburg',
  schedule: [
    { id: 's1', dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' },
    { id: 's2', dayOfWeek: 'TUESDAY', startTime: '09:00', endTime: '18:00' },
    { id: 's3', dayOfWeek: 'WEDNESDAY', startTime: '09:00', endTime: '18:00' },
    { id: 's4', dayOfWeek: 'THURSDAY', startTime: '09:00', endTime: '18:00' },
    { id: 's5', dayOfWeek: 'FRIDAY', startTime: '09:00', endTime: '18:00' },
    { id: 's6', dayOfWeek: 'SATURDAY', startTime: '10:00', endTime: '16:00' },
  ],
  profileType: 'INDIVIDUAL',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } })
  mockCalendarList.mockResolvedValue({ data: { success: true, data: [] } })
})

describe('MasterCalendarPage', () => {
  it('renders calendar with date navigation', async () => {
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('День')).toBeInTheDocument()
    })
    // Should show time labels from the grid
    expect(screen.getByText('09:00')).toBeInTheDocument()
  })

  it('renders loading state', () => {
    mockGetMyProfile.mockReturnValue(new Promise(() => {})) // never resolves
    render(<MasterCalendarPage />, { wrapper })
    expect(screen.getByText('Загружаем календарь...')).toBeInTheDocument()
  })

  it('renders error state on fetch failure', async () => {
    mockCalendarList.mockRejectedValue(new Error('Network error'))
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Не удалось загрузить записи')).toBeInTheDocument()
    })
  })

  it('renders empty schedule state', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { ...profileData, schedule: [] } },
    })
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Расписание не настроено')).toBeInTheDocument()
    })
    expect(screen.getByText('Настроить расписание')).toBeInTheDocument()
  })

  it('shows booking block when bookings exist', async () => {
    const booking = {
      id: 'b1',
      clientId: 'c1',
      masterId: 'm1',
      serviceId: 's1',
      masterName: 'Анна',
      serviceTitle: 'Маникюр',
      startsAt: new Date(new Date().setHours(10, 0, 0, 0)).toISOString(),
      endsAt: new Date(new Date().setHours(11, 0, 0, 0)).toISOString(),
      status: 'CONFIRMED',
      lateCancellation: false,
      createdAt: '2026-01-01T00:00:00Z',
      master: { id: 'm1', displayName: 'Анна', city: 'Екатеринбург', badges: [] },
      service: { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 1500 },
      cancellation: { canCancelFree: true, freeUntil: '2026-04-03T00:00:00Z', message: '' },
      hasReview: false,
      canReview: false,
      canCancel: true,
      canBookAgain: false,
      hasTip: false,
      canTip: false,
      canReschedule: false,
      reschedule: { canRescheduleFree: false, message: '', rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
      paymentMode: 'FULL_CARD',
      services: [],
      unreadChatCount: 0,
      chatAvailable: false,
      chatWritable: false,
      hasIntakeForm: false,
      intakeResponseSubmitted: false,
      autopayCompleted: false,
      requiresReconfirmation: false,
      bookingNumber: 'Q-00001',
    }
    mockCalendarList.mockResolvedValue({ data: { success: true, data: [booking] } })

    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      // The service title can appear both in the grid block AND the day-insights
      // Now/Next card (the fixture booking is "today") — assert at least one.
      expect(screen.getAllByText('Маникюр').length).toBeGreaterThan(0)
    })
  })

  it('navigates forward on arrow button click', async () => {
    const user = userEvent.setup()
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('День')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Вперёд'))
    // Should not crash, date label should change
    await waitFor(() => {
      expect(screen.getByText('День')).toBeInTheDocument()
    })
  })

  it('renders the «Новая запись» quick-add button', async () => {
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('День')).toBeInTheDocument()
    })
    expect(screen.getByTestId('new-booking-btn')).toBeInTheDocument()
  })

  // M8 — the master layout's <main> is the scroll container and the calendar box is
  // taller than it, so a statically-positioned toolbar scrolls out of reach: "Новая
  // запись", the view toggle and the date nav all disappear. Pin it, and honour the
  // notch the same way MasterBackBar / the sticky save bar do.
  it('pins the toolbar so the view controls cannot scroll away', async () => {
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('День')).toBeInTheDocument()
    })

    const toolbar = screen.getByTestId('calendar-toolbar')
    expect(toolbar.className).toMatch(/\bsticky\b/)
    expect(toolbar.className).toMatch(/\btop-0\b/)
    // Safe-area inset — a pinned top bar under an iPhone notch is unreadable without it.
    expect(toolbar.className).toMatch(/--sai-top/)
    // The toolbar must contain the controls it is pinning.
    expect(toolbar).toContainElement(screen.getByTestId('new-booking-btn'))
    expect(toolbar).toContainElement(screen.getByText('День'))
  })

  // Фаза 4 / п.3 — pinning the toolbar only protects the grid if the toolbar
  // itself stays one row. Seven controls in a `flex-wrap` row took two or three
  // rows at 360 px and ate exactly the grid the pinning was for. jsdom's
  // matchMedia reports no match, i.e. the narrow branch, which is the one under
  // test here.
  it('keeps only the primary controls on the bar at narrow widths', async () => {
    render(<MasterCalendarPage />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('День')).toBeInTheDocument()
    })

    const toolbar = screen.getByTestId('calendar-toolbar')
    // Primary — navigate and book — stays put.
    expect(toolbar).toContainElement(screen.getByTestId('new-booking-btn'))
    expect(toolbar).toContainElement(screen.getByText('День'))
    // Secondary — settings and reference — is behind one button…
    expect(toolbar).toContainElement(screen.getByTestId('calendar-toolbar-more'))
    expect(screen.queryByTestId('waitlist-btn')).not.toBeInTheDocument()
    // …and comes back when it is opened.
    fireEvent.click(screen.getByTestId('calendar-toolbar-more'))
    await waitFor(() => {
      expect(screen.getByLabelText('Плотность календаря')).toBeInTheDocument()
    })
  })
})

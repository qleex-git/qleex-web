import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

const mockReplace = vi.fn()
let mockSearchParams = new URLSearchParams()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: mockReplace,
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams,
  usePathname: () => '/bookings',
}))

const mockGetById = vi.fn()
vi.mock('@/lib/api', () => ({
  bookingsApi: {
    getById: (...args: unknown[]) => mockGetById(...args),
  },
}))

import { useOpenBookingFromQuery } from '../useOpenBookingFromQuery'
import { toast } from 'sonner'
import type { Booking } from '@/types/api'

const ID1 = '00000000-0000-0000-0000-000000000001'
const ID2 = '00000000-0000-0000-0000-000000000002'
const ID3 = '00000000-0000-0000-0000-000000000003'

const booking = (overrides: Partial<Booking> = {}): Booking =>
  ({
    id: ID1,
    masterId: 'm1',
    masterName: 'Test',
    serviceTitle: 'Haircut',
    startsAt: '2099-01-01T10:00:00Z',
    endsAt: '2099-01-01T11:00:00Z',
    status: 'PENDING',
    createdAt: '2024-01-01T00:00:00Z',
    ...overrides,
  }) as Booking

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams()
  Object.defineProperty(window, 'location', {
    value: { pathname: '/bookings' },
    writable: true,
  })
})

describe('useOpenBookingFromQuery', () => {
  it('no ?open param → no action', () => {
    const setSelectedBooking = vi.fn()
    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [booking()],
        isLoading: false,
        setSelectedBooking,
        activeStatuses: ['PENDING', 'CONFIRMED'],
      }),
    )
    expect(setSelectedBooking).not.toHaveBeenCalled()
  })

  it('?open={id} found in list → opens sheet and clears URL', async () => {
    mockSearchParams = new URLSearchParams(`open=${ID1}`)
    const setSelectedBooking = vi.fn()

    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [booking()],
        isLoading: false,
        setSelectedBooking,
        activeStatuses: ['PENDING', 'CONFIRMED'],
      }),
    )

    await waitFor(() => {
      expect(setSelectedBooking).toHaveBeenCalledWith(expect.objectContaining({ id: ID1 }))
    })
    expect(mockReplace).toHaveBeenCalled()
  })

  it('?open={id} found in history → switches tab', async () => {
    mockSearchParams = new URLSearchParams(`open=${ID1}`)
    const setSelectedBooking = vi.fn()
    const setActiveTab = vi.fn()

    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [booking({ status: 'COMPLETED' })],
        isLoading: false,
        setSelectedBooking,
        setActiveTab,
        activeStatuses: ['PENDING', 'CONFIRMED'],
      }),
    )

    await waitFor(() => {
      expect(setActiveTab).toHaveBeenCalledWith('history')
      expect(setSelectedBooking).toHaveBeenCalledWith(expect.objectContaining({ id: ID1 }))
    })
  })

  it('?open={id} not in list → fallback fetch succeeds', async () => {
    mockSearchParams = new URLSearchParams(`open=${ID2}`)
    const fetchedBooking = booking({ id: ID2 })
    mockGetById.mockResolvedValue({ data: { data: fetchedBooking } })
    const setSelectedBooking = vi.fn()

    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [booking()],
        isLoading: false,
        setSelectedBooking,
        activeStatuses: ['PENDING'],
      }),
    )

    await waitFor(() => {
      expect(mockGetById).toHaveBeenCalledWith(ID2)
      expect(setSelectedBooking).toHaveBeenCalledWith(expect.objectContaining({ id: ID2 }))
    })
  })

  it('?open={id} not in list → fallback fetch 404 → toast error', async () => {
    mockSearchParams = new URLSearchParams(`open=${ID3}`)
    mockGetById.mockRejectedValue(new Error('404'))
    const setSelectedBooking = vi.fn()

    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [],
        isLoading: false,
        setSelectedBooking,
        activeStatuses: [],
      }),
    )

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Запись не найдена или недоступна')
    })
  })

  it('invalid UUID → toast error and clears URL', async () => {
    mockSearchParams = new URLSearchParams('open=not-a-uuid')
    const setSelectedBooking = vi.fn()

    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [],
        isLoading: false,
        setSelectedBooking,
        activeStatuses: [],
      }),
    )

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Некорректная ссылка на запись')
    })
    expect(mockReplace).toHaveBeenCalled()
  })

  it('does not re-trigger on re-render (one-shot)', async () => {
    mockSearchParams = new URLSearchParams(`open=${ID1}`)
    const setSelectedBooking = vi.fn()

    const { rerender } = renderHook(() =>
      useOpenBookingFromQuery({
        bookings: [booking()],
        isLoading: false,
        setSelectedBooking,
        activeStatuses: ['PENDING'],
      }),
    )

    await waitFor(() => {
      expect(setSelectedBooking).toHaveBeenCalledTimes(1)
    })

    rerender()
    expect(setSelectedBooking).toHaveBeenCalledTimes(1)
  })

  it('waits for loading to complete before resolving', () => {
    mockSearchParams = new URLSearchParams(`open=${ID1}`)
    const setSelectedBooking = vi.fn()

    renderHook(() =>
      useOpenBookingFromQuery({
        bookings: undefined,
        isLoading: true,
        setSelectedBooking,
        activeStatuses: ['PENDING'],
      }),
    )

    expect(setSelectedBooking).not.toHaveBeenCalled()
  })
})

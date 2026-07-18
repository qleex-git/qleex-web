import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { CityConfirmBanner } from '../CityConfirmBanner'
import { CLARIFIED_COOKIE } from '@/lib/city-cookie'

const MOSCOW = { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow', isPopular: true }

const { setCity, writeCityCookieClient } = vi.hoisted(() => ({
  setCity: vi.fn(),
  writeCityCookieClient: vi.fn(),
}))

// eslint-disable-next-line no-var
var gpsAskActive = false

vi.mock('@/stores/city', async (orig) => {
  const actual = await orig<typeof import('@/stores/city')>()
  return { ...actual, useCityStore: () => ({ selectedCity: MOSCOW, setCity }) }
})
vi.mock('@/stores/geoPrompt', () => ({
  useGeoPromptStore: (sel: (s: unknown) => unknown) => sel({ gpsAskActive }),
}))
vi.mock('@/lib/city-cookie', async (orig) => {
  const actual = await orig<typeof import('@/lib/city-cookie')>()
  return { ...actual, writeCityCookieClient }
})
// CityPicker just renders its trigger child for this test.
vi.mock('@/components/shared/CitySheet', () => ({
  CityPicker: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

const APPEAR = 750

describe('CityConfirmBanner (bottom plate)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    gpsAskActive = false
    document.cookie = `${CLARIFIED_COOKIE}=NOT_SET`
  })
  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    document.cookie = `${CLARIFIED_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`
  })

  function renderAndSettle() {
    render(<CityConfirmBanner />)
    act(() => {
      vi.advanceTimersByTime(APPEAR)
    })
  }

  it('shows "Ваш город — Москва?" when the city is unconfirmed', () => {
    renderAndSettle()
    expect(screen.getByTestId('city-confirm-banner')).toBeInTheDocument()
    expect(screen.getByText(/Ваш город — Москва\?/)).toBeInTheDocument()
    expect(screen.getByTestId('city-banner-confirm')).toHaveTextContent('Да, верно')
    expect(screen.getByTestId('city-banner-change')).toHaveTextContent('Не мой город')
  })

  it('stays hidden while the GPS priming card owns the ask (gpsAskActive)', () => {
    gpsAskActive = true
    renderAndSettle()
    expect(screen.queryByTestId('city-confirm-banner')).not.toBeInTheDocument()
  })

  it('stays hidden before the settle delay elapses', () => {
    render(<CityConfirmBanner />)
    // no timer advance
    expect(screen.queryByTestId('city-confirm-banner')).not.toBeInTheDocument()
  })

  it('does not show when the city was already confirmed', () => {
    document.cookie = `${CLARIFIED_COOKIE}=TRUE`
    renderAndSettle()
    expect(screen.queryByTestId('city-confirm-banner')).not.toBeInTheDocument()
  })

  it('confirming writes clarified=TRUE and hides the plate', () => {
    renderAndSettle()
    act(() => {
      fireEvent.click(screen.getByTestId('city-banner-confirm'))
    })
    expect(writeCityCookieClient).toHaveBeenCalledWith(CLARIFIED_COOKIE, 'TRUE')
    expect(screen.queryByTestId('city-confirm-banner')).not.toBeInTheDocument()
  })

  it('dismiss (✕) records an explicit FALSE', () => {
    renderAndSettle()
    act(() => {
      fireEvent.click(screen.getByTestId('city-banner-dismiss'))
    })
    expect(writeCityCookieClient).toHaveBeenCalledWith(CLARIFIED_COOKIE, 'FALSE')
    expect(screen.queryByTestId('city-confirm-banner')).not.toBeInTheDocument()
  })
})

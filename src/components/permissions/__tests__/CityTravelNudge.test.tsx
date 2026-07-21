import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { CityTravelNudge } from '../CityTravelNudge'
import { CLARIFIED_COOKIE } from '@/lib/city-cookie'

const MOSCOW = { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow' }
const KAZAN = { id: 'kazan', name: 'Казань', slug: 'kazan', timezone: 'Europe/Moscow' }

const { resolveCityFromPoint, setCity } = vi.hoisted(() => ({
  resolveCityFromPoint: vi.fn(),
  setCity: vi.fn(),
}))

// Plain mutable test state — read lazily inside mock closures so the vi.mock
// hoist doesn't hit their TDZ. `var` avoids the const/let temporal dead zone.
// eslint-disable-next-line no-var
var featureEnabled = true
// eslint-disable-next-line no-var
var granted = true
// eslint-disable-next-line no-var
var pathname = '/'
// eslint-disable-next-line no-var
var selected = MOSCOW as { id: string; name: string; slug: string; timezone: string }

vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
vi.mock('@/lib/features', () => ({ isGpsCityDetectEnabled: () => featureEnabled }))
vi.mock('@/hooks/usePermission', () => ({
  usePermission: () => ({ isGranted: granted }),
}))
vi.mock('@/lib/location/detect-city', () => ({ resolveCityFromPoint }))
vi.mock('@/stores/city', async (importOriginal) => {
  // Partial mock: only the store is stubbed. `cityPrepositional` is a pure
  // lookup over the real declension table — mocking it would let the nudge
  // assert grammar that doesn't exist in production.
  const actual = await importOriginal<typeof import('@/stores/city')>()
  const snapshot = () => ({ selectedCity: selected, setCity })
  const useCityStore = Object.assign((sel: (s: unknown) => unknown) => sel(snapshot()), {
    getState: () => snapshot(),
  })
  return { ...actual, useCityStore }
})

function stubGeo(getCurrentPosition = vi.fn()) {
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: { getCurrentPosition },
    permissions: { query: vi.fn() }, // present + a function → passes the guard
  })
}

/** GPS callback that fires success synchronously with a city-grade fix. */
function grantAt(lat = 55.79, lng = 49.12, accuracy = 30) {
  return vi.fn((success: PositionCallback) =>
    success({ coords: { latitude: lat, longitude: lng, accuracy } } as GeolocationPosition),
  )
}

async function renderAndFlush() {
  render(<CityTravelNudge />)
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('CityTravelNudge', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    featureEnabled = true
    granted = true
    pathname = '/'
    selected = MOSCOW
    document.cookie = `${CLARIFIED_COOKIE}=TRUE`
    localStorage.clear()
    stubGeo(grantAt())
    resolveCityFromPoint.mockResolvedValue({ city: KAZAN, confidence: 'high' })
  })
  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.cookie = `${CLARIFIED_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`
    localStorage.clear()
  })

  it('shows the nudge when a different city is detected (granted + clarified TRUE)', async () => {
    await renderAndFlush()
    expect(screen.getByTestId('city-travel-nudge')).toBeInTheDocument()
    expect(screen.getByText('Вы сейчас в Казани.')).toBeInTheDocument()
    expect(screen.getByTestId('travel-nudge-switch')).toHaveTextContent('Переключить: Казань')
    expect(screen.getByTestId('travel-nudge-stay')).toHaveTextContent('Остаться в Москве')
  })

  it('stays hidden when the detected city equals the pinned city', async () => {
    resolveCityFromPoint.mockResolvedValue({ city: MOSCOW, confidence: 'high' })
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stays hidden when geolocation permission is not granted (never prompts)', async () => {
    granted = false
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stays hidden on a low-confidence fix', async () => {
    resolveCityFromPoint.mockResolvedValue({ city: KAZAN, confidence: 'low' })
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stays hidden when the city was NOT clarified (banner owns NOT_SET)', async () => {
    document.cookie = `${CLARIFIED_COOKIE}=NOT_SET`
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stays hidden off discovery paths (e.g. mid-booking)', async () => {
    pathname = '/bookings/abc'
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stays hidden when the feature flag is off', async () => {
    featureEnabled = false
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stays hidden when already dismissed for that detected city', async () => {
    localStorage.setItem('qleex-travel-nudge-dismissed:kazan', '1')
    await renderAndFlush()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('switch button pins the detected city and hides the nudge', async () => {
    await renderAndFlush()
    act(() => {
      fireEvent.click(screen.getByTestId('travel-nudge-switch'))
    })
    expect(setCity).toHaveBeenCalledWith(KAZAN)
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })

  it('stay button remembers the dismissal and hides the nudge', async () => {
    await renderAndFlush()
    act(() => {
      fireEvent.click(screen.getByTestId('travel-nudge-stay'))
    })
    expect(localStorage.getItem('qleex-travel-nudge-dismissed:kazan')).toBe('1')
    expect(setCity).not.toHaveBeenCalled()
    expect(screen.queryByTestId('city-travel-nudge')).not.toBeInTheDocument()
  })
})

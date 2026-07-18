import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { LocationAutoPrompt, AUTO_SHOW_DELAY_MS } from '../LocationAutoPrompt'

// ── Mocks ────────────────────────────────────────────────────────────────
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}))

const {
  markGeoPromptSeen,
  resolveCityFromPoint,
  trackCityDetect,
  setCity,
  setInitialCity,
  setGpsAskActive,
} = vi.hoisted(() => ({
  markGeoPromptSeen: vi.fn(() => {
    seen = true
  }),
  resolveCityFromPoint: vi.fn(),
  trackCityDetect: vi.fn(),
  setCity: vi.fn(),
  setInitialCity: vi.fn(),
  setGpsAskActive: vi.fn(),
}))

// Plain mutable test state — read lazily inside mock closures (runtime), so the
// vi.mock hoist doesn't hit their TDZ. `var` avoids the const/let temporal dead
// zone entirely for the hoisted factories above.
// eslint-disable-next-line no-var
var featureEnabled = true
// eslint-disable-next-line no-var
var seen = false
// eslint-disable-next-line no-var
var permState = {
  state: 'prompt' as string,
  isGranted: false,
  isDenied: false,
  canRequest: true,
  isSupported: true,
}
// eslint-disable-next-line no-var
var storeInferred = true
// eslint-disable-next-line no-var
var pathname: string = '/'

vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
vi.mock('@/lib/features', () => ({ isGpsCityDetectEnabled: () => featureEnabled }))
vi.mock('@/hooks/usePermission', () => ({ usePermission: () => permState }))
vi.mock('@/stores/geoPrompt', () => ({
  useGeoPromptStore: (sel: (s: unknown) => unknown) => sel({ setGpsAskActive, gpsAskActive: false }),
}))
vi.mock('@/lib/location/geo-prompt-storage', () => ({
  hasSeenGeoPrompt: () => seen,
  markGeoPromptSeen,
}))
vi.mock('@/lib/location/detect-city', () => ({ resolveCityFromPoint }))
vi.mock('@/lib/location/analytics', () => ({ trackCityDetect }))
vi.mock('@/stores/city', () => {
  const snapshot = () => ({ setCity, setInitialCity, isInferred: storeInferred })
  const useCityStore = Object.assign((sel: (s: unknown) => unknown) => sel(snapshot()), {
    getState: () => snapshot(),
  })
  return { useCityStore }
})

function stubGeo(getCurrentPosition = vi.fn()) {
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: { getCurrentPosition },
    permissions: { query: vi.fn() }, // present + a function → permApiAvailable
  })
}

const MOSCOW = { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow' }

describe('LocationAutoPrompt', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    featureEnabled = true
    seen = false
    storeInferred = true
    pathname = '/'
    permState = { state: 'prompt', isGranted: false, isDenied: false, canRequest: true, isSupported: true }
    stubGeo()
  })
  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function advancePastDelay() {
    act(() => {
      vi.advanceTimersByTime(AUTO_SHOW_DELAY_MS + 50)
    })
  }

  it('auto-shows the priming card after the settle delay when eligible', () => {
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument() // not yet — delayed
    advancePastDelay()
    expect(screen.getByText('Поиск мастеров рядом')).toBeInTheDocument()
    expect(trackCityDetect).toHaveBeenCalledWith({ outcome: 'requested', source: 'prompt' })
  })

  it('does NOT open if the user navigates off a discovery path during the delay', () => {
    const { rerender } = render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    // Armed on '/', but before the 1.2s settle elapses the user navigates into a
    // booking flow. The timer must not pop the permission sheet mid-flow.
    act(() => {
      pathname = '/bookings/abc'
    })
    rerender(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('does not show when permission is already denied (can\'t re-prompt)', () => {
    permState = { ...permState, state: 'denied', isDenied: true, canRequest: false }
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('does not show when permission is already granted (silent refine owns it)', () => {
    permState = { ...permState, state: 'granted', isGranted: true, canRequest: false }
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('does not show when the city was already confirmed in a prior session', () => {
    render(<LocationAutoPrompt initialClarified="TRUE" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('does not show when already seen once', () => {
    seen = true
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('does not show off the allowed discovery paths (e.g. mid-booking)', () => {
    pathname = '/bookings/abc'
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
    expect(setGpsAskActive).not.toHaveBeenCalledWith(true)
  })

  it('shows on a catalog path and reserves the ask slot', () => {
    pathname = '/masters'
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.getByText('Поиск мастеров рядом')).toBeInTheDocument()
    expect(setGpsAskActive).toHaveBeenCalledWith(true)
  })

  it('does not show when the feature flag is off', () => {
    featureEnabled = false
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('waits while the Permissions API is still resolving (state: unknown)', () => {
    permState = { ...permState, state: 'unknown' }
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('pins the city on a high-confidence fix and remembers the prompt', async () => {
    stubGeo(vi.fn((success) => success({ coords: { latitude: 55.75, longitude: 37.62, accuracy: 30 } })))
    resolveCityFromPoint.mockResolvedValue({ city: MOSCOW, confidence: 'high' })

    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()

    await act(async () => {
      fireEvent.click(screen.getByText('Разрешить доступ'))
      await Promise.resolve()
    })

    expect(setCity).toHaveBeenCalledWith(MOSCOW)
    expect(setInitialCity).not.toHaveBeenCalled()
    expect(markGeoPromptSeen).toHaveBeenCalled()
    expect(trackCityDetect).toHaveBeenCalledWith({ outcome: 'high' })
  })

  it('seeds an inferred guess (not a hard pin) on a low-confidence fix', async () => {
    stubGeo(vi.fn((success) => success({ coords: { latitude: 55.75, longitude: 37.62, accuracy: 40000 } })))
    resolveCityFromPoint.mockResolvedValue({ city: MOSCOW, confidence: 'low' })

    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()

    await act(async () => {
      fireEvent.click(screen.getByText('Разрешить доступ'))
      await Promise.resolve()
    })

    expect(setInitialCity).toHaveBeenCalledWith(MOSCOW, false)
    expect(setCity).not.toHaveBeenCalled()
    expect(trackCityDetect).toHaveBeenCalledWith({ outcome: 'low' })
  })

  it('does NOT clobber an explicit city picked during the reverse-geocode window', async () => {
    stubGeo(vi.fn((success) => success({ coords: { latitude: 55.75, longitude: 37.62, accuracy: 30 } })))
    // High-confidence result, but the user has meanwhile made an explicit pick
    // (store is no longer inferred) — the guard must skip the pin.
    resolveCityFromPoint.mockImplementation(async () => {
      storeInferred = false
      return { city: MOSCOW, confidence: 'high' }
    })

    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()

    await act(async () => {
      fireEvent.click(screen.getByText('Разрешить доступ'))
      await Promise.resolve()
    })

    expect(setCity).not.toHaveBeenCalled()
    expect(setInitialCity).not.toHaveBeenCalled()
  })

  it('marks seen the moment the card opens (survives unmount without re-nag)', () => {
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()
    expect(screen.getByTestId('sheet')).toBeInTheDocument()
    // Seen is written on open, not only on close — so an unmount-while-open
    // (host-context change) can't re-arm the card on the next mount.
    expect(markGeoPromptSeen).toHaveBeenCalled()
  })

  it('remembers + tracks dismissal on "Не сейчас"', () => {
    render(<LocationAutoPrompt initialClarified="NOT_SET" />)
    advancePastDelay()

    act(() => {
      fireEvent.click(screen.getByText('Не сейчас'))
    })
    expect(markGeoPromptSeen).toHaveBeenCalled()
    expect(trackCityDetect).toHaveBeenCalledWith({ outcome: 'dismissed', source: 'prompt' })
  })
})

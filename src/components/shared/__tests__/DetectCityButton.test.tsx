import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { DetectCityButton } from '../DetectCityButton'

/**
 * The permission-recovery behaviour of "Определить автоматически".
 *
 * The regressions these guard are all invisible to a happy-path test: they only
 * appear when the browser reports something other than a clean grant, which is
 * exactly the state real users get stuck in.
 */

const resolveCityFromPoint = vi.hoisted(() => vi.fn())
vi.mock('@/lib/location/detect-city', () => ({ resolveCityFromPoint }))
vi.mock('@/lib/location/analytics', () => ({ trackCityDetect: vi.fn(), trackLocationHelpOpened: vi.fn() }))

/** Drives the shared usePermission subscription: query() resolves to this. */
let permissionStatus: { state: string; onchange: null | (() => void) }
let getCurrentPosition: ReturnType<typeof vi.fn>

function stubBrowser() {
  permissionStatus = { state: 'prompt', onchange: null }
  getCurrentPosition = vi.fn()
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    platform: 'MacIntel',
    maxTouchPoints: 0,
    permissions: { query: vi.fn().mockImplementation(() => Promise.resolve(permissionStatus)) },
    geolocation: { getCurrentPosition },
  })
}

beforeEach(() => {
  stubBrowser()
  resolveCityFromPoint.mockResolvedValue({
    city: { id: 'msk', name: 'Москва', slug: 'moscow' },
    confidence: 'high',
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('DetectCityButton — denied permission', () => {
  it('still attempts a fix instead of refusing outright', async () => {
    // A blocked permission rejects instantly and shows no dialog, so attempting
    // costs the user nothing — and it is the only thing that recovers a stale
    // 'denied' the browser never revised.
    permissionStatus.state = 'denied'
    render(<DetectCityButton onDetected={vi.fn()} />)
    await waitFor(() => expect(navigator.permissions.query).toHaveBeenCalled())

    fireEvent.click(screen.getByTestId('detect-city-button'))

    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('does not send the user to settings for a timeout', async () => {
    // A timeout is not a denial. Telling the user to go fix a browser setting
    // that is already correct is a pointless errand.
    permissionStatus.state = 'granted'
    render(<DetectCityButton onDetected={vi.fn()} />)
    await waitFor(() => expect(navigator.permissions.query).toHaveBeenCalled())

    fireEvent.click(screen.getByTestId('detect-city-button'))
    const onError = getCurrentPosition.mock.calls[0]![1] as (e: unknown) => void
    act(() => onError({ code: 3, PERMISSION_DENIED: 1, TIMEOUT: 3 }))

    expect(await screen.findByText(/нажмите ещё раз/i)).toBeInTheDocument()
    expect(screen.queryByTestId('detect-city-help-button')).not.toBeInTheDocument()
  })

  it('offers the browser guide for a real denial', async () => {
    permissionStatus.state = 'granted'
    render(<DetectCityButton onDetected={vi.fn()} />)
    await waitFor(() => expect(navigator.permissions.query).toHaveBeenCalled())

    fireEvent.click(screen.getByTestId('detect-city-button'))
    const onError = getCurrentPosition.mock.calls[0]![1] as (e: unknown) => void
    act(() => onError({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 }))

    expect(await screen.findByTestId('detect-city-help-button')).toBeInTheDocument()
  })

  it('arms the recovery UX on the FIRST denial, via the explainer', async () => {
    // The first click always routes through LocationPrePrompt, so a first-time
    // block arrives through its onError — not through handleClick. If that path
    // does not set the denied status, the guide and the auto-resume stay dormant
    // until the user presses the button a second time, which is precisely when
    // they are least likely to.
    permissionStatus.state = 'prompt'
    render(<DetectCityButton onDetected={vi.fn()} />)
    await act(async () => {})

    fireEvent.click(screen.getByTestId('detect-city-button'))
    fireEvent.click(await screen.findByRole('button', { name: /разрешить доступ/i }))

    const onError = getCurrentPosition.mock.calls[0]![1] as (e: unknown) => void
    act(() => onError({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 }))

    expect(await screen.findByTestId('detect-city-help-button')).toBeInTheDocument()
  })

  it('resumes automatically when the permission is granted in browser settings', async () => {
    // The whole point: the user fixes the block in a settings pane and comes
    // back. PermissionStatus.onchange reports it live — they must not have to
    // find and press the button a second time.
    permissionStatus.state = 'denied'
    render(<DetectCityButton onDetected={vi.fn()} />)
    await waitFor(() => expect(navigator.permissions.query).toHaveBeenCalled())

    fireEvent.click(screen.getByTestId('detect-city-button'))
    const onError = getCurrentPosition.mock.calls[0]![1] as (e: unknown) => void
    act(() => onError({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 }))
    await screen.findByTestId('detect-city-help-button')
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)

    // User flips the site permission in the browser UI; onchange reports it.
    permissionStatus.state = 'granted'
    act(() => permissionStatus.onchange?.())

    await waitFor(() => expect(getCurrentPosition).toHaveBeenCalledTimes(2))
  })
})

describe('DetectCityButton — the denial hint must not overpromise', () => {
  async function denyAndReadHint() {
    render(<DetectCityButton onDetected={vi.fn()} />)
    await act(async () => {})
    fireEvent.click(screen.getByTestId('detect-city-button'))
    const onError = getCurrentPosition.mock.calls[0]![1] as (e: unknown) => void
    act(() => onError({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 }))
    return screen.findByTestId('detect-city-help-button')
  }

  it('promises auto-continuation on Chromium, where onchange fires', async () => {
    permissionStatus.state = 'granted'
    await denyAndReadHint()
    expect(screen.getByText(/мы продолжим сами/i)).toBeInTheDocument()
  })

  it('asks for a second tap in a WebView with no Permissions API, despite a Chrome UA', async () => {
    // A generic in-app WebView (VK/Instagram/partner app) carries "Chrome" in
    // its UA but has no navigator.permissions, so onchange can never fire. The
    // UA says "chrome" — only the capability gate keeps us from over-promising.
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
      geolocation: { getCurrentPosition },
      // no `permissions` at all
    })

    render(<DetectCityButton onDetected={vi.fn()} />)
    await act(async () => {})
    // No Permissions API → state stays 'unknown', so the first click opens the
    // explainer; getCurrentPosition runs only after "Разрешить доступ".
    fireEvent.click(screen.getByTestId('detect-city-button'))
    fireEvent.click(await screen.findByRole('button', { name: /разрешить доступ/i }))
    const onError = getCurrentPosition.mock.calls[0]![1] as (e: unknown) => void
    act(() => onError({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 }))
    await screen.findByTestId('detect-city-help-button')

    expect(screen.getByText(/нажмите ещё раз/i)).toBeInTheDocument()
    expect(screen.queryByText(/мы продолжим сами/i)).not.toBeInTheDocument()
  })

  it('asks for a second tap on Safari, where onchange never fires', async () => {
    // WebKit bug 259432: the handler exists, the event does not arrive. Telling
    // a Safari user "мы продолжим сами" strands them on a page that will never
    // learn the permission changed.
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/17.0 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
      permissions: { query: vi.fn().mockImplementation(() => Promise.resolve(permissionStatus)) },
      geolocation: { getCurrentPosition },
    })
    permissionStatus.state = 'granted'

    await denyAndReadHint()

    expect(screen.getByText(/нажмите ещё раз/i)).toBeInTheDocument()
    expect(screen.queryByText(/мы продолжим сами/i)).not.toBeInTheDocument()
  })
})

describe('DetectCityButton — capability vs Permissions API', () => {
  it('offers the ask when the Permissions API cannot report geolocation', async () => {
    // query() rejects with TypeError for any name the engine does not know.
    // Claiming "браузер не поддерживает геолокацию" on that basis is a false
    // statement AND a dead end — the capability may well be there.
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/17.0 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
      permissions: { query: vi.fn().mockRejectedValue(new TypeError('not supported')) },
      geolocation: { getCurrentPosition },
    })

    render(<DetectCityButton onDetected={vi.fn()} />)
    // The rejection settles as a microtask. Clicking before it does would leave
    // the hook in its default 'unknown' state, where the OLD code behaved
    // identically — the assertion would pass with the fix reverted. Flush first.
    await act(async () => {})

    fireEvent.click(screen.getByTestId('detect-city-button'))

    // Positive assertion on the branch actually taken: the soft explainer opens,
    // i.e. we still offer the ask. The old code reached the 'unsupported' branch.
    expect(await screen.findByRole('button', { name: /разрешить доступ/i })).toBeInTheDocument()
    expect(screen.queryByText(/не поддерживает геолокацию/i)).not.toBeInTheDocument()
  })

  it('says so only when geolocation is genuinely absent', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Macintosh) Chrome/120 Safari/537.36',
      platform: 'MacIntel',
      maxTouchPoints: 0,
      permissions: { query: vi.fn().mockResolvedValue({ state: 'prompt', onchange: null }) },
    })

    // No query() assertion here on purpose: the capability probe short-circuits
    // before the Permissions API is ever consulted.
    render(<DetectCityButton onDetected={vi.fn()} />)
    await act(async () => {})
    fireEvent.click(screen.getByTestId('detect-city-button'))

    expect(await screen.findByText(/не поддерживает геолокацию/i)).toBeInTheDocument()
  })
})

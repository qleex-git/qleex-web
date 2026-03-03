import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock the axios-based api before importing analytics
vi.mock('../axios', () => ({
  api: {
    post: vi.fn().mockResolvedValue({ data: { success: true } }),
    create: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

// We need a fresh analytics module for each test to reset the internal queue
let track: typeof import('../analytics').track
let initAnalytics: typeof import('../analytics').initAnalytics
let mockPost: ReturnType<typeof vi.fn>

beforeEach(async () => {
  vi.useFakeTimers()
  sessionStorage.clear()
  localStorage.clear()

  // Re-import to get fresh module state (fresh queue)
  vi.resetModules()
  const analyticsModule = await import('../analytics')
  track = analyticsModule.track
  initAnalytics = analyticsModule.initAnalytics
  const axiosModule = await import('../axios')
  mockPost = vi.mocked(axiosModule.api.post)
  mockPost.mockClear()
  mockPost.mockResolvedValue({ data: { success: true } })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('analytics', () => {
  it('track() queues an event', () => {
    track('page_view', { page: '/masters' })
    // Event is queued, not flushed yet (batch size = 10)
    expect(mockPost).not.toHaveBeenCalled()
  })

  it('track() flushes when batch size reached', () => {
    for (let i = 0; i < 10; i++) {
      track('event_' + i)
    }
    expect(mockPost).toHaveBeenCalled()
    const [endpoint, body] = mockPost.mock.calls[0]
    expect(endpoint).toBe('/public/events')
    expect((body as { events: unknown[] }).events.length).toBe(10)
  })

  it('track() uses /app/events when authenticated', () => {
    localStorage.setItem('qleex-auth', JSON.stringify({
      state: { accessToken: 'my-token' },
    }))

    for (let i = 0; i < 10; i++) {
      track('auth_event_' + i)
    }
    expect(mockPost).toHaveBeenCalled()
    expect(mockPost.mock.calls[0][0]).toBe('/app/events')
  })

  it('track() generates consistent session ID per batch', () => {
    for (let i = 0; i < 10; i++) {
      track('event_' + i)
    }
    expect(mockPost).toHaveBeenCalled()
    const events = (mockPost.mock.calls[0][1] as { events: Array<{ sessionId: string }> }).events
    expect(events[0].sessionId).toBeTruthy()
    const sessionId = events[0].sessionId
    events.forEach(e => expect(e.sessionId).toBe(sessionId))
  })

  it('track() detects device type', () => {
    for (let i = 0; i < 10; i++) track('event_' + i)
    const events = (mockPost.mock.calls[0][1] as { events: Array<{ deviceType: string }> }).events
    expect(['mobile', 'tablet', 'desktop']).toContain(events[0].deviceType)
  })

  it('track() forwards GA4 conversion events', () => {
    const gtagSpy = vi.fn()
    window.gtag = gtagSpy

    track('auth_success', { method: 'phone' })
    expect(gtagSpy).toHaveBeenCalledWith('event', 'auth_success', { method: 'phone' })

    gtagSpy.mockClear()
    track('page_view')
    expect(gtagSpy).not.toHaveBeenCalled()

    delete window.gtag
  })

  it('initAnalytics() sets up periodic flush', () => {
    initAnalytics()

    track('periodic_event')
    expect(mockPost).not.toHaveBeenCalled()

    vi.advanceTimersByTime(5100)
    expect(mockPost).toHaveBeenCalled()
  })

  it('track() includes page URL and timestamp', () => {
    for (let i = 0; i < 10; i++) track('test_' + i)
    const events = (mockPost.mock.calls[0][1] as { events: Array<{ pageUrl: string; timestamp: number }> }).events
    expect(events[0].pageUrl).toBe('/')
    expect(events[0].timestamp).toBeGreaterThan(0)
  })
})

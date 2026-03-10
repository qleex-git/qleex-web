import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { OfflineBanner } from '../OfflineBanner'

let onlineValue = true
const trackCalls: Array<[string, Record<string, unknown>?]> = []

vi.mock('@/hooks/useOnlineStatus', () => ({
  useOnlineStatus: () => onlineValue,
}))

vi.mock('@/lib/analytics', () => ({
  track: (...args: [string, Record<string, unknown>?]) => { trackCalls.push(args) },
}))

describe('OfflineBanner', () => {
  beforeEach(() => {
    onlineValue = true
    trackCalls.length = 0
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('not rendered when online', () => {
    const { container } = render(<OfflineBanner />)
    expect(container.innerHTML).toBe('')
  })

  it('shown with "Нет подключения" when offline', () => {
    onlineValue = false
    render(<OfflineBanner />)
    expect(screen.getByTestId('offline-banner')).toBeInTheDocument()
    expect(screen.getByText('Нет подключения к интернету')).toBeInTheDocument()
  })

  it('shows "Подключение восстановлено" on reconnect after ≥2s offline', () => {
    onlineValue = false
    const { rerender } = render(<OfflineBanner />)
    expect(screen.getByText('Нет подключения к интернету')).toBeInTheDocument()

    // Advance 2s to simulate offline duration
    act(() => { vi.advanceTimersByTime(2000) })

    onlineValue = true
    rerender(<OfflineBanner />)
    // Flush the setTimeout(0) that sets showRestored
    act(() => { vi.advanceTimersByTime(0) })
    expect(screen.getByText('Подключение восстановлено')).toBeInTheDocument()
  })

  it('does NOT show restored for brief (<2s) offline blips', () => {
    onlineValue = false
    const { rerender } = render(<OfflineBanner />)

    // Only 500ms offline
    act(() => { vi.advanceTimersByTime(500) })

    onlineValue = true
    rerender(<OfflineBanner />)

    // Should not show restored banner — should be empty
    expect(screen.queryByText('Подключение восстановлено')).not.toBeInTheDocument()
  })

  it('tracks connection_lost once (no duplicates on re-render)', () => {
    onlineValue = false
    const { rerender } = render(<OfflineBanner />)
    expect(trackCalls.filter(([e]) => e === 'connection_lost')).toHaveLength(1)

    // Re-render while still offline
    rerender(<OfflineBanner />)
    expect(trackCalls.filter(([e]) => e === 'connection_lost')).toHaveLength(1)
  })

  it('cleans up timer on unmount during restored state', () => {
    onlineValue = false
    const { rerender, unmount } = render(<OfflineBanner />)

    act(() => { vi.advanceTimersByTime(2000) })

    onlineValue = true
    rerender(<OfflineBanner />)
    // Flush the setTimeout(0) that sets showRestored
    act(() => { vi.advanceTimersByTime(0) })
    expect(screen.getByText('Подключение восстановлено')).toBeInTheDocument()

    // Unmount before the 3s auto-dismiss timer fires
    unmount()

    // Advancing should not throw
    act(() => { vi.advanceTimersByTime(5000) })
  })
})

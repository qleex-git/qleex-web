import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useTMABackButton } from '../useTMABackButton'

const mockBack = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: mockBack, push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

let mockIsTMA = false
vi.mock('@/hooks/useTelegramApp', () => ({
  useTMA: () => ({ isTMA: mockIsTMA, rawInitData: undefined }),
}))

let mockPathname = '/'

describe('useTMABackButton', () => {
  beforeEach(() => {
    mockIsTMA = false
    mockPathname = '/'
    mockBack.mockReset()
  })

  it('noop when not in TMA', () => {
    mockIsTMA = false
    mockPathname = '/masters/123'
    const { unmount } = renderHook(() => useTMABackButton())
    unmount()
    // No errors, no SDK calls (SDK not available in test)
  })

  it('does not throw when in TMA (SDK methods unavailable in test)', () => {
    mockIsTMA = true
    mockPathname = '/masters/123'
    expect(() => renderHook(() => useTMABackButton())).not.toThrow()
  })

  it('does not throw on root path', () => {
    mockIsTMA = true
    mockPathname = '/masters'
    expect(() => renderHook(() => useTMABackButton())).not.toThrow()
  })

  it('does not throw on dashboard root', () => {
    mockIsTMA = true
    mockPathname = '/dashboard'
    expect(() => renderHook(() => useTMABackButton())).not.toThrow()
  })
})

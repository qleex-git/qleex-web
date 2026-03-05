import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

// Override the global mock from setup.tsx — use the REAL useTelegramApp
vi.mock('@/hooks/useTelegramApp', async (importOriginal) => importOriginal())

const mockIsTelegramMiniApp = vi.fn(() => false)
const mockGetRawInitData = vi.fn(() => undefined as string | undefined)

vi.mock('@/lib/telegram', () => ({
  isTelegramMiniApp: () => mockIsTelegramMiniApp(),
  getRawInitData: () => mockGetRawInitData(),
}))

vi.mock('@telegram-apps/sdk', () => {
  const fn = () => Object.assign(vi.fn(), { isAvailable: () => false })
  return {
    init: vi.fn(() => vi.fn()),
    retrieveLaunchParams: vi.fn(() => { throw new Error('not in TMA') }),
    miniApp: { mountSync: fn(), ready: fn(), bindCssVars: fn(), close: fn() },
    themeParams: { mountSync: fn(), bindCssVars: fn() },
    viewport: { expand: fn(), bindCssVars: fn() },
    backButton: { mount: fn(), show: fn(), hide: fn(), onClick: fn(), offClick: fn(), unmount: vi.fn() },
    hapticFeedback: { impactOccurred: fn(), notificationOccurred: fn(), selectionChanged: fn() },
    mainButton: { mount: fn(), setParams: fn(), onClick: fn(), offClick: fn(), unmount: vi.fn() },
  }
})

const { TMAProvider, useTMA } = await import('../useTelegramApp')

function TestConsumer() {
  const { isTMA, rawInitData } = useTMA()
  return (
    <div>
      <span data-testid="isTMA">{String(isTMA)}</span>
      <span data-testid="rawInitData">{rawInitData ?? 'none'}</span>
    </div>
  )
}

describe('useTelegramApp', () => {
  beforeEach(() => {
    mockIsTelegramMiniApp.mockReturnValue(false)
    mockGetRawInitData.mockReturnValue(undefined)
    document.documentElement.removeAttribute('data-tma')
  })

  it('isTMA becomes false when not in Telegram', async () => {
    render(<TMAProvider><TestConsumer /></TMAProvider>)
    await act(async () => { await new Promise(r => setTimeout(r, 10)) })
    expect(screen.getByTestId('isTMA').textContent).toBe('false')
  })

  it('isTMA becomes true when in Telegram', async () => {
    mockIsTelegramMiniApp.mockReturnValue(true)
    mockGetRawInitData.mockReturnValue('auth_date=123&hash=abc')

    render(<TMAProvider><TestConsumer /></TMAProvider>)
    await act(async () => { await new Promise(r => setTimeout(r, 50)) })
    expect(screen.getByTestId('isTMA').textContent).toBe('true')
  })

  it('provides rawInitData when in Telegram', async () => {
    mockIsTelegramMiniApp.mockReturnValue(true)
    mockGetRawInitData.mockReturnValue('auth_date=123&hash=abc')

    render(<TMAProvider><TestConsumer /></TMAProvider>)
    await act(async () => { await new Promise(r => setTimeout(r, 50)) })
    expect(screen.getByTestId('rawInitData').textContent).toBe('auth_date=123&hash=abc')
  })

  it('sets data-tma attribute on documentElement when in TMA', async () => {
    mockIsTelegramMiniApp.mockReturnValue(true)
    mockGetRawInitData.mockReturnValue('test')

    render(<TMAProvider><TestConsumer /></TMAProvider>)
    await act(async () => { await new Promise(r => setTimeout(r, 50)) })
    expect(document.documentElement.getAttribute('data-tma')).toBe('true')
  })

  it('does not set data-tma when not in TMA', async () => {
    render(<TMAProvider><TestConsumer /></TMAProvider>)
    await act(async () => { await new Promise(r => setTimeout(r, 50)) })
    expect(document.documentElement.getAttribute('data-tma')).toBeNull()
  })

  it('rawInitData is none when not in TMA', async () => {
    render(<TMAProvider><TestConsumer /></TMAProvider>)
    await act(async () => { await new Promise(r => setTimeout(r, 10)) })
    expect(screen.getByTestId('rawInitData').textContent).toBe('none')
  })
})

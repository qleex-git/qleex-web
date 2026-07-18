import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LocationHelpSheet } from '../LocationHelpSheet'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}))

function stubUserAgent(ua: string) {
  vi.stubGlobal('navigator', { ...navigator, userAgent: ua, platform: 'Win32' })
}

describe('LocationHelpSheet', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('does not render when closed', () => {
    stubUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    )
    render(<LocationHelpSheet open={false} onOpenChange={vi.fn()} />)
    expect(screen.queryByTestId('location-help-sheet')).not.toBeInTheDocument()
  })

  it('shows Chrome-specific steps for a Chrome UA', () => {
    stubUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    )
    render(<LocationHelpSheet open onOpenChange={vi.fn()} />)
    expect(screen.getByTestId('location-help-sheet')).toBeInTheDocument()
    expect(screen.getByText(/Google Chrome/)).toBeInTheDocument()
    expect(screen.getByText(/Настройки сайтов/)).toBeInTheDocument()
  })

  it('shows iOS Safari-specific steps for an iPhone Safari UA', () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
    })
    render(<LocationHelpSheet open onOpenChange={vi.fn()} />)
    expect(screen.getByText(/Safari на iPhone/)).toBeInTheDocument()
    expect(screen.getByText(/Службы геолокации/)).toBeInTheDocument()
  })

  it('shows the Telegram fallback steps for a Telegram WebView UA', () => {
    stubUserAgent(
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Telegram-Android/11.0.0',
    )
    render(<LocationHelpSheet open onOpenChange={vi.fn()} />)
    expect(screen.getByText(/Встроенный браузер Telegram/)).toBeInTheDocument()
    expect(screen.getByText(/Открыть в Safari/)).toBeInTheDocument()
  })
})

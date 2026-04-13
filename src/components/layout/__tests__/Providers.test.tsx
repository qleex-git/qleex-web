import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/consent/ConsentProvider', () => ({
  ConsentProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="consent-provider">{children}</div>,
}))
vi.mock('@/components/consent/ConsentGatedAnalytics', () => ({
  ConsentGatedAnalytics: ({ children }: { children: React.ReactNode }) => <div data-testid="consent-gated">{children}</div>,
}))
vi.mock('@/components/consent/ConsentBanner', () => ({
  ConsentBanner: () => <div data-testid="consent-banner" />,
}))
vi.mock('@/components/shared/MotionProvider', () => ({
  MotionProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/auth/AuthSheetHost', () => ({
  AuthSheetHost: () => <div data-testid="auth-sheet-host" />,
}))
vi.mock('@/hooks/useHostContext', () => ({
  HostContextProvider: ({ children }: { children: React.ReactNode; value: string }) => <>{children}</>,
}))
vi.mock('@/lib/sw-register', () => ({
  registerServiceWorker: vi.fn(),
}))
vi.mock('next-themes', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}))

import { Providers } from '../Providers'

describe('Providers', () => {
  it('renders children', () => {
    render(<Providers>Hello World</Providers>)
    expect(screen.getByText('Hello World')).toBeInTheDocument()
  })

  it('renders AuthSheetHost', () => {
    render(<Providers>Content</Providers>)
    expect(screen.getByTestId('auth-sheet-host')).toBeInTheDocument()
  })

  it('wraps client host with ConsentProvider', () => {
    render(<Providers hostContext="client">Content</Providers>)
    expect(screen.getByTestId('consent-provider')).toBeInTheDocument()
    expect(screen.getByTestId('consent-gated')).toBeInTheDocument()
    expect(screen.getByTestId('consent-banner')).toBeInTheDocument()
  })

  it('skips ConsentProvider for master host', () => {
    render(<Providers hostContext="master">Content</Providers>)
    expect(screen.queryByTestId('consent-provider')).not.toBeInTheDocument()
    expect(screen.queryByTestId('consent-gated')).not.toBeInTheDocument()
    expect(screen.queryByTestId('consent-banner')).not.toBeInTheDocument()
  })

  it('treats dev hostContext as client (shows consent)', () => {
    render(<Providers hostContext="dev">Content</Providers>)
    expect(screen.getByTestId('consent-provider')).toBeInTheDocument()
  })
})

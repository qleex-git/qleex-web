import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocationPrePrompt } from '../LocationPrePrompt'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}))

describe('LocationPrePrompt', () => {
  const onLocationGranted = vi.fn()
  const onDismiss = vi.fn()
  const onOpenChange = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders heading and explanation when open', () => {
    render(
      <LocationPrePrompt
        open
        onOpenChange={onOpenChange}
        onLocationGranted={onLocationGranted}
        onDismiss={onDismiss}
      />,
    )
    expect(screen.getByText('Поиск мастеров рядом')).toBeInTheDocument()
    expect(screen.getByText(/доступ к вашей геолокации/)).toBeInTheDocument()
  })

  it('calls geolocation on allow click', async () => {
    const mockPosition = { coords: { latitude: 56.8389, longitude: 60.6057 } }
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: vi.fn((success) => success(mockPosition)),
      },
    })

    render(
      <LocationPrePrompt
        open
        onOpenChange={onOpenChange}
        onLocationGranted={onLocationGranted}
        onDismiss={onDismiss}
      />,
    )

    await userEvent.click(screen.getByText('Разрешить доступ'))
    expect(onLocationGranted).toHaveBeenCalledWith({ lat: 56.8389, lng: 60.6057 })
    vi.unstubAllGlobals()
  })

  it('calls onDismiss on not now click', async () => {
    render(
      <LocationPrePrompt
        open
        onOpenChange={onOpenChange}
        onLocationGranted={onLocationGranted}
        onDismiss={onDismiss}
      />,
    )

    await userEvent.click(screen.getByText('Не сейчас'))
    expect(onDismiss).toHaveBeenCalled()
  })

  it('does not render when closed', () => {
    render(
      <LocationPrePrompt
        open={false}
        onOpenChange={onOpenChange}
        onLocationGranted={onLocationGranted}
        onDismiss={onDismiss}
      />,
    )
    expect(screen.queryByText('Поиск мастеров рядом')).not.toBeInTheDocument()
  })
})

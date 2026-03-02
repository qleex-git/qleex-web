import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import OfflinePage from '../page'

describe('OfflinePage', () => {
  it('renders heading', () => {
    render(<OfflinePage />)
    expect(screen.getByText('Нет подключения')).toBeInTheDocument()
  })

  it('has data-testid', () => {
    render(<OfflinePage />)
    expect(screen.getByTestId('offline-page')).toBeInTheDocument()
  })

  it('renders status message', () => {
    render(<OfflinePage />)
    expect(screen.getByRole('status')).toHaveTextContent('Проверьте интернет-соединение')
  })

  it('calls window.location.reload on retry button click', async () => {
    const reloadMock = vi.fn()
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload: reloadMock },
      writable: true,
      configurable: true,
    })

    const user = userEvent.setup()
    render(<OfflinePage />)
    await user.click(screen.getByText('Попробовать снова'))
    expect(reloadMock).toHaveBeenCalledOnce()
  })

  it('has a link to /masters', () => {
    render(<OfflinePage />)
    const link = screen.getByText('На главную')
    expect(link.closest('a')).toHaveAttribute('href', '/masters')
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InstallPromptBanner } from '../InstallPromptBanner'

const mockInstall = vi.fn()
const mockDismiss = vi.fn()
const hookReturn = { canInstall: false, showIosHint: false, install: mockInstall, dismiss: mockDismiss }

vi.mock('@/hooks/useInstallPrompt', () => ({
  useInstallPrompt: () => hookReturn,
}))

describe('InstallPromptBanner', () => {
  beforeEach(() => {
    hookReturn.canInstall = false
    hookReturn.showIosHint = false
    mockInstall.mockReset()
    mockDismiss.mockReset()
  })

  it('renders nothing by default', () => {
    const { container } = render(<InstallPromptBanner />)
    expect(container.innerHTML).toBe('')
  })

  it('shows Android install banner when canInstall', () => {
    hookReturn.canInstall = true
    render(<InstallPromptBanner />)
    expect(screen.getByTestId('install-prompt-banner')).toBeInTheDocument()
    expect(screen.getByText('Установите Qleex')).toBeInTheDocument()
    expect(screen.getByText('Установить')).toBeInTheDocument()
  })

  it('shows iOS hint when showIosHint', () => {
    hookReturn.showIosHint = true
    render(<InstallPromptBanner />)
    expect(screen.getByTestId('install-prompt-banner')).toBeInTheDocument()
    expect(screen.getByText(/На экран Домой/)).toBeInTheDocument()
    // No "Установить" button for iOS
    expect(screen.queryByText('Установить')).not.toBeInTheDocument()
  })

  it('calls install on "Установить" click', async () => {
    hookReturn.canInstall = true
    const user = userEvent.setup()
    render(<InstallPromptBanner />)
    await user.click(screen.getByText('Установить'))
    expect(mockInstall).toHaveBeenCalledOnce()
  })

  it('calls dismiss on close button click', async () => {
    hookReturn.canInstall = true
    const user = userEvent.setup()
    render(<InstallPromptBanner />)
    await user.click(screen.getByLabelText('Закрыть'))
    expect(mockDismiss).toHaveBeenCalledOnce()
  })
})

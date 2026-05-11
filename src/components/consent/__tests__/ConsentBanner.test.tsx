import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useConsentStore } from '@/stores/consent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { ConsentBanner } from '../ConsentBanner'

vi.mock('@/lib/consent-sync', () => ({
  writePreset: vi.fn().mockResolvedValue(undefined),
  writeUpdate: vi.fn().mockResolvedValue(undefined),
  syncConsentFromBackend: vi.fn().mockResolvedValue(undefined),
}))

const { writePreset } = await import('@/lib/consent-sync')

describe('ConsentBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useConsentStore.setState({
      functional: 'UNDECIDED', analytics: 'UNDECIDED', analyticsMode: 'OFF',
      marketing: 'UNDECIDED', consentVersion: 0, policyVersion: 1, hydrated: true, syncing: false,
    })
    useConsentUiStore.setState({ view: 'banner', preferencesOpen: false })
  })

  it('renders when globalState is NO_DECISION', () => {
    render(<ConsentBanner />)
    expect(screen.getByText(/аналитику и файлы cookie/i)).toBeInTheDocument()
  })

  it('renders OUTDATED variant text', () => {
    useConsentStore.setState({ functional: 'GRANTED', consentVersion: 1, policyVersion: 2 })
    render(<ConsentBanner />)
    expect(screen.getByText(/обновили политику/i)).toBeInTheDocument()
  })

  it('hidden when globalState is DECIDED', () => {
    useConsentStore.setState({ functional: 'GRANTED', consentVersion: 1, policyVersion: 1 })
    const { container } = render(<ConsentBanner />)
    expect(container.firstChild).toBeNull()
  })

  // T20 — closes /legal/cookies §3 "Изменить решение можно в любой
  // момент через настройки профиля → Конфиденциальность". The widget
  // must re-render when settings page calls openPreferences(), even
  // though globalState=DECIDED would otherwise hide it.
  it('renders when preferencesOpen=true even if globalState is DECIDED', () => {
    useConsentStore.setState({ functional: 'GRANTED', consentVersion: 1, policyVersion: 1 })
    useConsentUiStore.setState({ view: 'preferences', preferencesOpen: true })
    render(<ConsentBanner />)
    // PreferencesView heading
    expect(screen.getByText(/настройки конфиденциальности/i)).toBeInTheDocument()
  })

  it('non-dismissible — no close/X button', () => {
    render(<ConsentBanner />)
    expect(screen.queryByRole('button', { name: /закрыть|close/i })).not.toBeInTheDocument()
  })

  it('Accept All calls writePreset', async () => {
    render(<ConsentBanner />)
    await userEvent.click(screen.getByText('Принять все'))
    expect(writePreset).toHaveBeenCalledWith('ACCEPT_ALL')
  })

  it('Customize calls openPreferences', async () => {
    render(<ConsentBanner />)
    await userEvent.click(screen.getByText('Настроить'))
    expect(useConsentUiStore.getState().preferencesOpen).toBe(true)
  })
})

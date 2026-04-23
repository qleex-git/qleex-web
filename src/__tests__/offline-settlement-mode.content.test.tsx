import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * Anti-leak content guard — Wave 5 / §F.
 *
 * Cheap regression suite that asserts: on every critical surface in Offline
 * Settlement Mode, the forbidden payment vocabulary is absent from rendered
 * DOM text. Higher signal than snapshot spam — any inline-added "Комиссия",
 * "Оплатить", "Промокод" etc. on these surfaces will fail CI.
 *
 * Strategy:
 *   - Mock hooks that fetch data with benign empty/default shapes so the
 *     component trees can render in jsdom.
 *   - Stub NEXT_PUBLIC_PAYMENTS_ENABLED=false per-suite (setup.tsx defaults
 *     to true for legacy tests; we reverse it here).
 *   - For each surface, render and assert container.textContent is missing
 *     every forbidden term.
 */

const FORBIDDEN_TERMS = [
  'Комиссия',
  'К выплате',
  'Промокод',
  'Подарочная карта',
  'Чаевые',
  'Т-Банк',
  'Сохранённые карты',
  'Сервисный сбор',
  'Подписка',
] as const

// Mock next/navigation — some surfaces use useRouter/usePathname
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

// Mock auth store — used by AdminSidebar, profile page
vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector?: (s: unknown) => unknown) => {
      const state = {
        user: { id: 'u1', role: 'ADMIN', status: 'ACTIVE', name: 'Test', phone: '+7999', email: null, createdAt: '2026-01-01' },
        logout: vi.fn(),
        hydrated: true,
        isAuthenticated: true,
      }
      return selector ? selector(state) : state
    },
    { getState: () => ({ logout: vi.fn() }) },
  ),
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => ({}),
}))

vi.mock('@/stores/consent-ui', () => ({
  useConsentUiStore: Object.assign(
    (selector?: (s: unknown) => unknown) => (selector ? selector({}) : {}),
    { getState: () => ({ openPreferences: vi.fn() }) },
  ),
}))

vi.mock('@/hooks/useHostContext', () => ({
  useHostContext: () => 'admin' as const,
}))

vi.mock('@/components/shared/CrossDomainLink', () => ({
  CrossDomainLink: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

vi.mock('@/components/shared/DeleteAccountDialog', () => ({
  DeleteAccountDialog: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}))

vi.mock('@/components/shared/PendingDeletionBanner', () => ({
  PendingDeletionBanner: () => null,
}))

vi.mock('@/components/shared/DataExportButton', () => ({
  DataExportButton: () => null,
}))

function wrap(node: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{node}</QueryClientProvider>
}

function assertNoLeaks(container: HTMLElement, surfaceName: string) {
  const text = container.textContent ?? ''
  for (const term of FORBIDDEN_TERMS) {
    // Case-sensitive check — Russian vocabulary is case-distinct.
    expect(
      text,
      `${surfaceName} leaked forbidden term "${term}" in Offline Settlement Mode`,
    ).not.toContain(term)
  }
}

describe('Offline Settlement Mode — content leak guard', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
  })

  it('TermsPage — legal sections filtered, no payment vocabulary', async () => {
    const { TermsPage } = await import('@/features/legal/TermsPage')
    const { container } = render(wrap(<TermsPage />))
    assertNoLeaks(container, 'TermsPage')
  })

  it('PrivacyPage — payment-related items filtered', async () => {
    const { PrivacyPage } = await import('@/features/legal/PrivacyPage')
    const { container } = render(wrap(<PrivacyPage />))
    assertNoLeaks(container, 'PrivacyPage')
  })

  it('HelpPage — "Проблема с оплатой" + "Оплата и возвраты" absent', async () => {
    const { HelpPage } = await import('@/features/help/HelpPage')
    const { container } = render(wrap(<HelpPage />))
    assertNoLeaks(container, 'HelpPage')
  })

  it('MasterHelpPage — "Вопрос по выплате" + "Платежи и выводы" absent', async () => {
    const { MasterHelpPage } = await import('@/features/help/MasterHelpPage')
    const { container } = render(wrap(<MasterHelpPage />))
    assertNoLeaks(container, 'MasterHelpPage')
  })

  it('HelpCenterPage — payment FAQ item absent', async () => {
    const { HelpCenterPage } = await import('@/features/help-center/HelpCenterPage')
    const { container } = render(wrap(<HelpCenterPage />))
    assertNoLeaks(container, 'HelpCenterPage')
  })
})

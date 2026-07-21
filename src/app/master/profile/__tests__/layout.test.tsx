import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('next/navigation', () => ({
  usePathname: () => '/master/profile',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useHostContext', () => ({
  useHostContext: () => 'dev',
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => null,
}))

vi.mock('@/components/shared/PendingDeletionBanner', () => ({
  PendingDeletionBanner: () => React.createElement('div'),
}))

import MasterProfileLayout from '../layout'

const TAB_LABELS = ['Профиль', 'Безопасность', 'Уведомления', 'Приватность']

describe('MasterProfileLayout tab nav', () => {
  it('renders every settings tab', () => {
    render(<MasterProfileLayout><div /></MasterProfileLayout>)
    for (const label of TAB_LABELS) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
    }
  })

  // M4 — the pills were px-3 py-1.5 ≈ 32px tall.
  it('each tab pill clears the 44px floor on coarse pointers', () => {
    render(<MasterProfileLayout><div /></MasterProfileLayout>)
    for (const label of TAB_LABELS) {
      const tab = screen.getByRole('link', { name: label })
      expect(tab.className).toContain('[@media(pointer:coarse)]:min-h-11')
    }
  })
})

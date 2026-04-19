import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

import { PendingProfileDeletionBanner } from '../PendingProfileDeletionBanner'

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, ui)
}

describe('PendingProfileDeletionBanner', () => {
  it('renders banner with deletion info', () => {
    const { container } = render(wrap(
      <PendingProfileDeletionBanner
        scheduledAt="2025-07-15T00:00:00Z"
        entityLabel="профиль"
        restoreFn={vi.fn(() => Promise.resolve())}
        queryKeysToInvalidate={[]}
      />,
    ))
    expect(container.firstChild).toBeTruthy()
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(10)
  })
})

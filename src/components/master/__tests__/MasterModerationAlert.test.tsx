import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: { getMyProfile: vi.fn() },
}))

import { MasterModerationAlert } from '../MasterModerationAlert'
import { mastersApi } from '@/lib/api'

const mockGetProfile = vi.mocked(mastersApi.getMyProfile)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

function mockProfile(data: Record<string, unknown>) {
  mockGetProfile.mockResolvedValue({ data: { success: true, data } } as never)
}

beforeEach(() => { vi.clearAllMocks() })

describe('MasterModerationAlert', () => {
  it('renders a blocked alert with reason, fix-hint and a pre-filled appeal mailto', async () => {
    mockProfile({
      id: 'm1',
      displayName: 'Анна',
      moderationStatus: 'BLOCKED',
      moderationReasonCategory: 'CONTACT_INFO_IN_PROFILE',
      moderationReasonNote: 'ллллллл',
    })

    await act(async () => { render(<MasterModerationAlert />, { wrapper }) })

    const alert = await waitFor(() => screen.getByTestId('master-moderation-blocked'))
    expect(alert).toHaveTextContent('Профиль заблокирован')
    expect(alert).toHaveTextContent('скрыт из каталога') // consequence is spelled out
    expect(alert).toHaveTextContent('Контакты в профиле') // category label
    expect(alert).toHaveTextContent('ллллллл') // moderator note
    expect(alert).toHaveTextContent(/Уберите телефон/) // per-category fix hint
    const appeal = screen.getByText(/Оспорить решение/i).closest('a')
    expect(appeal?.getAttribute('href')).toMatch(/^mailto:hello@qleex\.com\?subject=/)
  })

  it('renders a softer rejected alert with a fix-profile CTA', async () => {
    mockProfile({ id: 'm1', displayName: 'Анна', moderationStatus: 'REJECTED', moderationReasonCategory: 'PHOTO_QUALITY' })

    await act(async () => { render(<MasterModerationAlert />, { wrapper }) })

    const alert = await waitFor(() => screen.getByTestId('master-moderation-rejected'))
    expect(alert).toHaveTextContent('Профиль не прошёл проверку')
    expect(screen.getByText(/Исправить профиль/i)).toBeInTheDocument()
  })

  it('renders nothing for DRAFT, PENDING and APPROVED (only REJECTED/BLOCKED show here)', async () => {
    for (const moderationStatus of ['DRAFT', 'PENDING', 'APPROVED'] as const) {
      mockProfile({ id: 'm1', displayName: 'Анна', moderationStatus })
      const { container } = render(<MasterModerationAlert />, { wrapper })
      await waitFor(() => expect(mockGetProfile).toHaveBeenCalled())
      expect(container.querySelector('[data-testid^="master-moderation"]')).toBeNull()
    }
  })
})

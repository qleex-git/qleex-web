import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/api', () => ({ authApi: { staffConfirmEmail: vi.fn() } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))

import StaffConfirmEmailPage from '../page'
import { authApi } from '@/lib/api'

const mockConfirm = vi.mocked(authApi.staffConfirmEmail)

beforeEach(() => {
  vi.clearAllMocks()
  window.location.hash = ''
})

describe('StaffConfirmEmailPage', () => {
  it('with no token shows the invalid-link state', async () => {
    render(<StaffConfirmEmailPage />)
    await waitFor(() => expect(screen.getByText('Ссылка недействительна')).toBeInTheDocument())
  })

  it('with a #token confirms on explicit click and shows success', async () => {
    window.location.hash = '#token=abc123'
    mockConfirm.mockResolvedValue({ data: { data: null } } as never)

    render(<StaffConfirmEmailPage />)
    const btn = await screen.findByText('Подтвердить почту')
    fireEvent.click(btn)

    await waitFor(() => expect(mockConfirm).toHaveBeenCalledWith('abc123'))
    await waitFor(() => expect(screen.getByText('Почта подтверждена')).toBeInTheDocument())
  })
})

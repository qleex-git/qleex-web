import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

let mockAuthed = true
const mockLogout = vi.fn()

vi.mock('@/lib/api', () => ({ authApi: { staffChangePassword: vi.fn() } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isAuthenticated: mockAuthed, logout: mockLogout }),
}))

import StaffChangePasswordPage from '../page'
import { authApi } from '@/lib/api'

const mockChange = vi.mocked(authApi.staffChangePassword)

beforeEach(() => {
  vi.clearAllMocks()
  mockAuthed = true
})

describe('StaffChangePasswordPage', () => {
  it('shows session-not-found when unauthenticated', () => {
    mockAuthed = false
    render(<StaffChangePasswordPage />)
    expect(screen.getByText('Сессия не найдена')).toBeInTheDocument()
  })

  it('submits current + new password and logs out on success', async () => {
    mockChange.mockResolvedValue({ data: { data: null } } as never)
    render(<StaffChangePasswordPage />)

    const inputs = screen.getAllByLabelText(/пароль/i)
    fireEvent.change(inputs[0], { target: { value: 'TempPass123!x' } }) // current
    fireEvent.change(inputs[1], { target: { value: 'NewValidPass1!' } }) // new
    fireEvent.change(inputs[2], { target: { value: 'NewValidPass1!' } }) // confirm
    fireEvent.click(screen.getByText('Сохранить пароль'))

    await waitFor(() => expect(mockChange).toHaveBeenCalledWith('TempPass123!x', 'NewValidPass1!'))
    await waitFor(() => expect(mockLogout).toHaveBeenCalled())
  })

  it('disables submit when new password fails policy', () => {
    render(<StaffChangePasswordPage />)
    const inputs = screen.getAllByLabelText(/пароль/i)
    fireEvent.change(inputs[0], { target: { value: 'whatever' } })
    fireEvent.change(inputs[1], { target: { value: 'short' } }) // <12, no special
    fireEvent.change(inputs[2], { target: { value: 'short' } })
    expect(screen.getByText('Сохранить пароль').closest('button')).toBeDisabled()
  })
})

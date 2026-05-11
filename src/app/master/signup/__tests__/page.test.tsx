import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: { declareTaxStatus: vi.fn() },
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import MasterSignupPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { mastersApi } from '@/lib/api'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)
const mockDeclareTaxStatus = vi.mocked(mastersApi.declareTaxStatus)

beforeEach(() => {
  vi.clearAllMocks()
  mockUseRequireAuth.mockReturnValue(true)
  mockUseAuthStore.mockReturnValue({
    user: { id: 'u1', role: 'MASTER' },
  } as never)
})

describe('MasterSignupPage', () => {
  it('returns null when not authenticated', () => {
    mockUseRequireAuth.mockReturnValue(false)
    mockUseAuthStore.mockReturnValue({ user: null } as never)
    const { container } = render(<MasterSignupPage />)
    expect(container.innerHTML).toBe('')
  })

  it('renders 3 tax-form options', () => {
    render(<MasterSignupPage />)
    expect(screen.getByTestId('tax-form-npd')).toBeInTheDocument()
    expect(screen.getByTestId('tax-form-ip')).toBeInTheDocument()
    expect(screen.getByTestId('tax-form-ooo')).toBeInTheDocument()
  })

  it('does not show ИНН input until a form is picked', () => {
    render(<MasterSignupPage />)
    expect(screen.queryByTestId('master-inn-input')).toBeNull()
  })

  it('shows ИНН input + terms checkbox after picking a form', async () => {
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)
    await user.click(screen.getByTestId('tax-form-npd'))
    expect(screen.getByTestId('master-inn-input')).toBeInTheDocument()
    expect(screen.getByTestId('master-terms-accept')).toBeInTheDocument()
  })

  it('Submit stays disabled with empty ИНН', async () => {
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)
    await user.click(screen.getByTestId('tax-form-npd'))
    await user.click(screen.getByTestId('master-terms-accept'))
    expect(screen.getByTestId('master-signup-submit')).toBeDisabled()
  })

  it('Submit stays disabled with bad-checksum ИНН', async () => {
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)
    await user.click(screen.getByTestId('tax-form-npd'))
    await user.type(screen.getByTestId('master-inn-input'), '500100732250') // bad checksum
    await user.click(screen.getByTestId('master-terms-accept'))
    expect(screen.getByTestId('master-signup-submit')).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(/контрольная сумма/i)
  })

  it('Submit stays disabled with NPD + 10-digit ИНН (length mismatch)', async () => {
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)
    await user.click(screen.getByTestId('tax-form-npd'))
    await user.type(screen.getByTestId('master-inn-input'), '7736207543') // valid 10-digit but NPD wants 12
    await user.click(screen.getByTestId('master-terms-accept'))
    expect(screen.getByTestId('master-signup-submit')).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(/12 цифр/i)
  })

  it('Submit stays disabled when terms not accepted', async () => {
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)
    await user.click(screen.getByTestId('tax-form-ooo'))
    await user.type(screen.getByTestId('master-inn-input'), '7736207543')
    expect(screen.getByTestId('master-signup-submit')).toBeDisabled()
  })

  it('Submit enabled with valid ООО + 10-digit ИНН + terms; calls declareTaxStatus', async () => {
    mockDeclareTaxStatus.mockResolvedValue({
      data: { success: true, data: {} },
    } as never)
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)

    await user.click(screen.getByTestId('tax-form-ooo'))
    await user.type(screen.getByTestId('master-inn-input'), '7736207543')
    await user.click(screen.getByTestId('master-terms-accept'))

    const submit = screen.getByTestId('master-signup-submit')
    expect(submit).toBeEnabled()
    await user.click(submit)

    await waitFor(() => {
      expect(mockDeclareTaxStatus).toHaveBeenCalledWith({
        taxStatus: 'OOO',
        inn: '7736207543',
      })
    })
  })

  it('strips non-digit characters from ИНН input', async () => {
    const user = userEvent.setup({ delay: null })
    render(<MasterSignupPage />)
    await user.click(screen.getByTestId('tax-form-npd'))
    const input = screen.getByTestId('master-inn-input') as HTMLInputElement
    await user.type(input, '5001ab732259')
    expect(input.value).toBe('5001732259') // letters dropped → 10 digits remaining
  })
})

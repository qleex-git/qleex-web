import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PendingPhoneChangeBanner } from '../PendingPhoneChangeBanner'
import {
  usePendingPhoneChange,
  useCancelPhoneChange,
} from '@/hooks/usePhoneManagement'

const mockCancel = vi.fn()
const mockMutateAsync = vi.fn()

vi.mock('@/hooks/usePhoneManagement', () => ({
  usePendingPhoneChange: vi.fn(),
  useCancelPhoneChange: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

const mockedUsePendingPhoneChange = vi.mocked(usePendingPhoneChange)
const mockedUseCancelPhoneChange = vi.mocked(useCancelPhoneChange)

beforeEach(() => {
  vi.clearAllMocks()
  mockMutateAsync.mockResolvedValue(undefined)
  mockedUseCancelPhoneChange.mockReturnValue({
    mutate: mockCancel,
    mutateAsync: mockMutateAsync,
    isPending: false,
  } as unknown as ReturnType<typeof useCancelPhoneChange>)
})

describe('PendingPhoneChangeBanner', () => {
  it('renders nothing when no pending change', () => {
    mockedUsePendingPhoneChange.mockReturnValue({
      data: null,
      isLoading: false,
    } as unknown as ReturnType<typeof usePendingPhoneChange>)

    const { container } = render(<PendingPhoneChangeBanner />, { wrapper: Wrapper })
    expect(container.firstChild).toBeNull()
  })

  it('renders banner with masked phones + cancel CTA when pending', () => {
    mockedUsePendingPhoneChange.mockReturnValue({
      data: {
        oldPhoneMasked: '+7 9•• ••• •• 11',
        newPhoneMasked: '+7 9•• ••• •• 22',
        createdAt: '2026-05-27T10:00:00Z',
        revertExpiresAt: '2026-05-28T10:00:00Z',
      },
      isLoading: false,
    } as unknown as ReturnType<typeof usePendingPhoneChange>)

    render(<PendingPhoneChangeBanner />, { wrapper: Wrapper })

    expect(screen.getByTestId('pending-phone-change-banner')).toBeInTheDocument()
    expect(screen.getByText('+7 9•• ••• •• 11')).toBeInTheDocument()
    expect(screen.getByText('+7 9•• ••• •• 22')).toBeInTheDocument()
    expect(screen.getByTestId('pending-phone-change-cancel')).toBeInTheDocument()
  })

  it('cancel CTA opens AlertDialog; confirm button fires mutation', async () => {
    mockedUsePendingPhoneChange.mockReturnValue({
      data: {
        oldPhoneMasked: '+7 9•• ••• •• 11',
        newPhoneMasked: '+7 9•• ••• •• 22',
        createdAt: '2026-05-27T10:00:00Z',
        revertExpiresAt: '2026-05-28T10:00:00Z',
      },
      isLoading: false,
    } as unknown as ReturnType<typeof usePendingPhoneChange>)

    render(<PendingPhoneChangeBanner />, { wrapper: Wrapper })
    // 1st click opens the AlertDialog — mutation NOT yet fired.
    fireEvent.click(screen.getByTestId('pending-phone-change-cancel'))
    expect(mockMutateAsync).not.toHaveBeenCalled()
    // The dialog now exposes the confirm button.
    const confirmBtn = await screen.findByTestId('pending-phone-change-confirm')
    fireEvent.click(confirmBtn)
    await Promise.resolve()
    expect(mockMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('AlertDialog "Не отменять" cancel does NOT fire mutation', async () => {
    mockedUsePendingPhoneChange.mockReturnValue({
      data: {
        oldPhoneMasked: '+7 9•• ••• •• 11',
        newPhoneMasked: '+7 9•• ••• •• 22',
        createdAt: '2026-05-27T10:00:00Z',
        revertExpiresAt: '2026-05-28T10:00:00Z',
      },
      isLoading: false,
    } as unknown as ReturnType<typeof usePendingPhoneChange>)

    render(<PendingPhoneChangeBanner />, { wrapper: Wrapper })
    fireEvent.click(screen.getByTestId('pending-phone-change-cancel'))
    const cancelBtn = await screen.findByText('Не отменять')
    fireEvent.click(cancelBtn)
    await Promise.resolve()
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  it('cancel button disabled while mutation pending', () => {
    mockedUsePendingPhoneChange.mockReturnValue({
      data: {
        oldPhoneMasked: '+7 9•• ••• •• 11',
        newPhoneMasked: '+7 9•• ••• •• 22',
        createdAt: '2026-05-27T10:00:00Z',
        revertExpiresAt: '2026-05-28T10:00:00Z',
      },
      isLoading: false,
    } as unknown as ReturnType<typeof usePendingPhoneChange>)
    mockedUseCancelPhoneChange.mockReturnValue({
      mutate: mockCancel,
      mutateAsync: mockMutateAsync,
      isPending: true,
    } as unknown as ReturnType<typeof useCancelPhoneChange>)

    render(<PendingPhoneChangeBanner />, { wrapper: Wrapper })

    const button = screen.getByTestId('pending-phone-change-cancel')
    expect(button).toBeDisabled()
    expect(button).toHaveTextContent('Отменяем…')
  })
})

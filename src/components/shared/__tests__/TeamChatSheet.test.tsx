import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TeamChatSheet } from '../TeamChatSheet'

const mockMutate = vi.fn()

vi.mock('@/hooks/useTeamChat', () => ({
  useTeamMessages: vi.fn(() => ({ data: undefined, isLoading: false })),
  useSendTeamMessage: vi.fn(() => ({ mutate: mockMutate, isPending: false })),
}))

vi.mock('../ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? <div data-testid="sheet"><h2>{title}</h2>{children}</div> : null,
}))

const { useTeamMessages } = await import('@/hooks/useTeamChat')

describe('TeamChatSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('does not render when closed', () => {
    render(<TeamChatSheet open={false} onOpenChange={vi.fn()} />)
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('renders title when open', () => {
    render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    expect(screen.getByText('Чат команды')).toBeDefined()
  })

  it('shows loading shimmer', () => {
    vi.mocked(useTeamMessages).mockReturnValue({ data: undefined, isLoading: true } as ReturnType<typeof useTeamMessages>)
    const { container } = render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    expect(container.querySelectorAll('.motion-shimmer').length).toBeGreaterThanOrEqual(1)
  })

  it('shows empty state when no messages', () => {
    vi.mocked(useTeamMessages).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useTeamMessages>)
    render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    expect(screen.getByText('Нет сообщений')).toBeDefined()
  })

  it('renders messages', () => {
    vi.mocked(useTeamMessages).mockReturnValue({
      data: [
        { id: '1', message: 'Привет', isMine: false, senderName: 'Анна', senderRole: 'MASTER', createdAt: '2026-01-15T12:00:00Z', isQuickAction: false },
        { id: '2', message: 'Ответ', isMine: true, senderName: 'Я', senderRole: 'OWNER', createdAt: '2026-01-15T12:01:00Z', isQuickAction: false },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useTeamMessages>)
    render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    expect(screen.getByText('Привет')).toBeDefined()
    expect(screen.getByText('Ответ')).toBeDefined()
    expect(screen.getByText(/Анна/)).toBeDefined()
  })

  it('renders quick action buttons', () => {
    render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    expect(screen.getByText('Опаздываю')).toBeDefined()
    expect(screen.getByText('Нужна помощь')).toBeDefined()
    expect(screen.getByText('Клиент пришёл')).toBeDefined()
  })

  it('sends message on Enter', async () => {
    const user = userEvent.setup()
    render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    const input = screen.getByPlaceholderText('Сообщение...')
    await user.type(input, 'Тест{Enter}')
    expect(mockMutate).toHaveBeenCalledWith({ message: 'Тест' })
  })

  it('sends quick action on click', async () => {
    const user = userEvent.setup()
    render(<TeamChatSheet open={true} onOpenChange={vi.fn()} />)
    await user.click(screen.getByText('Опаздываю'))
    expect(mockMutate).toHaveBeenCalledWith({ message: 'Опаздываю', quickAction: 'RUNNING_LATE' })
  })
})

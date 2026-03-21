import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { PushNotificationPrompt } from '../PushNotificationPrompt'

const mockSubscribePush = vi.fn()
const mockUnsubscribePush = vi.fn()

vi.mock('@/hooks/usePushSubscription', () => ({
  usePushSubscription: vi.fn(() => ({
    permission: 'default' as NotificationPermission,
    isSubscribed: false,
    isLoading: false,
    isSupported: true,
    subscribePush: mockSubscribePush,
    unsubscribePush: mockUnsubscribePush,
  })),
}))

import { usePushSubscription } from '@/hooks/usePushSubscription'

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.mocked(usePushSubscription).mockReturnValue({
    permission: 'default' as NotificationPermission,
    isSubscribed: false,
    isLoading: false,
    isSupported: true,
    subscribePush: mockSubscribePush,
    unsubscribePush: mockUnsubscribePush,
  })
})

describe('PushNotificationPrompt', () => {
  it('shows when permission=default and not subscribed', () => {
    render(<PushNotificationPrompt />)
    expect(screen.getByText('Получайте уведомления о записях')).toBeInTheDocument()
    expect(screen.getByText('Включить')).toBeInTheDocument()
  })

  it('hidden when permission=denied', () => {
    vi.mocked(usePushSubscription).mockReturnValue({
      permission: 'denied',
      isSubscribed: false,
      isLoading: false,
      isSupported: true,
      subscribePush: mockSubscribePush,
      unsubscribePush: mockUnsubscribePush,
    })

    const { container } = render(<PushNotificationPrompt />)
    expect(container.innerHTML).toBe('')
  })

  it('hidden when already subscribed', () => {
    vi.mocked(usePushSubscription).mockReturnValue({
      permission: 'granted',
      isSubscribed: true,
      isLoading: false,
      isSupported: true,
      subscribePush: mockSubscribePush,
      unsubscribePush: mockUnsubscribePush,
    })

    const { container } = render(<PushNotificationPrompt />)
    expect(container.innerHTML).toBe('')
  })

  it('hidden when not supported', () => {
    vi.mocked(usePushSubscription).mockReturnValue({
      permission: 'unsupported' as NotificationPermission,
      isSubscribed: false,
      isLoading: false,
      isSupported: false,
      subscribePush: mockSubscribePush,
      unsubscribePush: mockUnsubscribePush,
    })

    const { container } = render(<PushNotificationPrompt />)
    expect(container.innerHTML).toBe('')
  })

  it('dismiss persists in localStorage', () => {
    render(<PushNotificationPrompt />)
    fireEvent.click(screen.getByText('Не сейчас'))
    expect(localStorage.getItem('push-prompt-dismissed-at')).toBeTruthy()
  })

  it('hidden when recently dismissed', () => {
    localStorage.setItem('push-prompt-dismissed-at', String(Date.now()))
    const { container } = render(<PushNotificationPrompt />)
    expect(container.innerHTML).toBe('')
  })

  it('calls subscribePush when clicking Включить', () => {
    render(<PushNotificationPrompt />)
    fireEvent.click(screen.getByText('Включить'))
    expect(mockSubscribePush).toHaveBeenCalledTimes(1)
  })
})

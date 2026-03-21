import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ChatBubble } from '../ChatBubble'

describe('ChatBubble', () => {
  it('own message is right-aligned', () => {
    render(<ChatBubble message="Hello" isMe time="10:00" />)
    const bubble = screen.getByTestId('bubble-own')
    expect(bubble).toBeInTheDocument()
  })

  it('other message is left-aligned', () => {
    render(<ChatBubble message="Hi" isMe={false} senderName="Master" time="10:01" />)
    const bubble = screen.getByTestId('bubble-other')
    expect(bubble).toBeInTheDocument()
    expect(screen.getByText('Master')).toBeInTheDocument()
  })

  it('pending message shows spinner', () => {
    render(<ChatBubble message="Sending..." isMe time="" status="pending" />)
    expect(screen.getByTestId('bubble-pending')).toBeInTheDocument()
  })

  it('failed message shows retry button', () => {
    const onRetry = vi.fn()
    render(<ChatBubble message="Failed" isMe time="" status="failed" onRetry={onRetry} />)
    const retryBtn = screen.getByTestId('bubble-retry')
    expect(retryBtn).toBeInTheDocument()
    fireEvent.click(retryBtn)
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('does not show sender name for own messages', () => {
    render(<ChatBubble message="My msg" isMe senderName="Me" time="10:00" />)
    expect(screen.queryByText('Me')).not.toBeInTheDocument()
  })
})

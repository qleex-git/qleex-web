import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReasonDialog } from '../ReasonDialog'

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  title: 'Test title',
  description: 'Test description',
  actionLabel: 'Confirm',
  onConfirm: vi.fn(),
}

describe('ReasonDialog', () => {
  it('confirm button disabled when reason is empty', () => {
    render(<ReasonDialog {...baseProps} />)
    const btn = screen.getByTestId('reason-confirm-button')
    expect(btn).toBeDisabled()
  })

  it('confirm button disabled when reason is only whitespace', () => {
    render(<ReasonDialog {...baseProps} />)
    const textarea = screen.getByTestId('reason-textarea')
    fireEvent.change(textarea, { target: { value: '     ' } })
    const btn = screen.getByTestId('reason-confirm-button')
    expect(btn).toBeDisabled()
  })

  it('confirm button disabled when trimmed reason < 5 chars', () => {
    render(<ReasonDialog {...baseProps} />)
    const textarea = screen.getByTestId('reason-textarea')
    fireEvent.change(textarea, { target: { value: 'abcd' } })
    expect(screen.getByTestId('reason-confirm-button')).toBeDisabled()
  })

  it('confirm button enabled when trimmed reason >= 5 chars', () => {
    render(<ReasonDialog {...baseProps} />)
    const textarea = screen.getByTestId('reason-textarea')
    fireEvent.change(textarea, { target: { value: 'abcde' } })
    expect(screen.getByTestId('reason-confirm-button')).not.toBeDisabled()
  })

  it('calls onConfirm with trimmed reason', async () => {
    const onConfirm = vi.fn()
    render(<ReasonDialog {...baseProps} onConfirm={onConfirm} />)
    const textarea = screen.getByTestId('reason-textarea')
    fireEvent.change(textarea, { target: { value: '  valid reason  ' } })
    await userEvent.click(screen.getByTestId('reason-confirm-button'))
    expect(onConfirm).toHaveBeenCalledWith('valid reason')
  })

  it('displays character counter', () => {
    render(<ReasonDialog {...baseProps} />)
    expect(screen.getByText('0 / 500')).toBeInTheDocument()
    const textarea = screen.getByTestId('reason-textarea')
    fireEvent.change(textarea, { target: { value: 'hello' } })
    expect(screen.getByText('5 / 500')).toBeInTheDocument()
  })
})

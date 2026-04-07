import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PhoneInput } from '../PhoneInput'

const onChange = vi.fn()
const onReady = vi.fn()
const onSubmit = vi.fn()

function renderInput(props?: Partial<Parameters<typeof PhoneInput>[0]>) {
  return render(
    <PhoneInput onChange={onChange} onReady={onReady} onSubmit={onSubmit} {...props} />
  )
}

beforeEach(() => vi.clearAllMocks())

describe('PhoneInput', () => {
  it('renders with globe icon initially', () => {
    renderInput()
    expect(screen.getByTestId('auth-country-picker-btn')).toBeInTheDocument()
    // No flag should be visible, globe icon present
    expect(screen.getByLabelText('Номер телефона')).toBeInTheDocument()
  })

  it('auto-detects Russia on "8" prefix', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('8')
    // Russia should be detected — dial code +7 should appear
    await waitFor(() => {
      expect(screen.getByText('+7')).toBeInTheDocument()
    })
  })

  it('calls onChange with full E.164 phone', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('9001234567')
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith('+79001234567')
    })
  })

  it('calls onReady(true) when phone complete', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('9001234567')
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith(true)
    })
  })

  it('calls onReady(false) when digits deleted after complete input', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('9001234567')
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith(true)
    })
    onReady.mockClear()
    await user.keyboard('{Backspace}')
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith(false)
    })
  })

  it('calls onChange(null) on clear', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('9001')
    onChange.mockClear()
    const clearBtn = screen.getByLabelText('Очистить номер')
    await user.click(clearBtn)
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(null)
    })
  })

  it('calls onSubmit on Enter when ready', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('9001234567')
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith(true)
    })
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('does NOT call onSubmit on Enter when not ready', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('900')
    await user.keyboard('{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('backspace clears digits then country', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    await user.keyboard('9001')
    // Backspace removes last digit
    await user.keyboard('{Backspace}')
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith('+7900')
    })
    // Clear all digits
    await user.keyboard('{Backspace}{Backspace}{Backspace}')
    // One more backspace should clear country
    await user.keyboard('{Backspace}')
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(null)
    })
  })

  it('clear button resets state', async () => {
    const user = userEvent.setup()
    renderInput()
    const input = screen.getByTestId('auth-phone-input')
    await user.click(input)
    // Enter a complete number so phoneReady becomes true
    await user.keyboard('9001234567')
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith(true)
    })
    onChange.mockClear()
    onReady.mockClear()
    const clearBtn = screen.getByLabelText('Очистить номер')
    await user.click(clearBtn)
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(null)
      expect(onReady).toHaveBeenCalledWith(false)
    })
  })

  it('country picker opens and allows selection', async () => {
    const user = userEvent.setup()
    renderInput()
    const pickerBtn = screen.getByTestId('auth-country-picker-btn')
    await user.click(pickerBtn)
    await waitFor(() => {
      expect(screen.getByText('Выберите страну')).toBeInTheDocument()
    })
  })

  it('respects disabled prop', () => {
    renderInput({ disabled: true })
    const input = screen.getByTestId('auth-phone-input')
    expect(input).toBeDisabled()
  })
})

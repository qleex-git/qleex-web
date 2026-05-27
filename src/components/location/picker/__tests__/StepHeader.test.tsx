import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StepHeader } from '../StepHeader'

describe('StepHeader', () => {
  it('renders the title text', () => {
    render(<StepHeader title="Выберите адрес" />)
    expect(screen.getByText('Выберите адрес')).toBeInTheDocument()
  })

  it('omits the back button when onBack is not provided', () => {
    const { container } = render(<StepHeader title="t" />)
    expect(container.querySelectorAll('button')).toHaveLength(0)
  })

  it('renders the back button when onBack is provided', () => {
    render(<StepHeader title="t" onBack={() => {}} />)
    expect(screen.getByRole('button')).toBeInTheDocument()
  })

  it('clicking the back button fires onBack exactly once', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<StepHeader title="t" onBack={onBack} />)

    await user.click(screen.getByRole('button'))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

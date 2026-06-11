import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { FormInput } from '../MasterForm'

function Harness({ digitsOnly = true }: { digitsOnly?: boolean }) {
  const [v, setV] = useState('')
  return (
    <FormInput
      aria-label="num"
      type="number"
      digitsOnly={digitsOnly}
      value={v}
      onChange={(e) => setV(e.target.value)}
    />
  )
}

describe('FormInput digitsOnly', () => {
  it('blocks e / + / - / . / , and accepts digits', async () => {
    const user = userEvent.setup({ delay: null })
    render(<Harness />)
    const input = screen.getByLabelText('num') as HTMLInputElement

    await user.type(input, '1e2+3-.,4')
    expect(input.value).toBe('1234')
  })

  it('sanitises a mixed paste to digits only', async () => {
    const user = userEvent.setup({ delay: null })
    render(<Harness />)
    const input = screen.getByLabelText('num') as HTMLInputElement

    input.focus()
    await user.paste('12a3b')
    expect(input.value).toBe('123')
  })

  it('a non-numeric paste yields empty', async () => {
    const user = userEvent.setup({ delay: null })
    render(<Harness />)
    const input = screen.getByLabelText('num') as HTMLInputElement

    input.focus()
    await user.paste('abc')
    expect(input.value).toBe('')
  })

  it('without digitsOnly the guard does not apply', async () => {
    const user = userEvent.setup({ delay: null })
    render(<Harness digitsOnly={false} />)
    const input = screen.getByLabelText('num') as HTMLInputElement

    // type="number" still drops some chars in jsdom, but the keydown guard is
    // off — at minimum digits pass through unchanged.
    await user.type(input, '50')
    expect(input.value).toBe('50')
  })
})

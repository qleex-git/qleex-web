import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useState } from 'react'

import {
  DemographicsStep,
  initialDemographicsState,
  type DemographicsState,
} from '../DemographicsStep'

function Harness({ onChange }: { onChange?: (s: DemographicsState) => void }) {
  const [state, setState] = useState<DemographicsState>(initialDemographicsState)
  return (
    <DemographicsStep
      value={state}
      onChange={(next) => {
        setState(next)
        onChange?.(next)
      }}
    />
  )
}

describe('DemographicsStep', () => {
  it('renders 3 gender options + birth-date input', () => {
    render(<Harness />)
    expect(screen.getByTestId('demographics-gender-not_specified')).toBeInTheDocument()
    expect(screen.getByTestId('demographics-gender-female')).toBeInTheDocument()
    expect(screen.getByTestId('demographics-gender-male')).toBeInTheDocument()
    expect(screen.getByTestId('demographics-birth-date')).toBeInTheDocument()
  })

  it('toggles gender via aria-pressed', async () => {
    const onChange = vi.fn<(s: DemographicsState) => void>()
    render(<Harness onChange={onChange} />)
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('demographics-gender-female'))
    expect(onChange.mock.calls.at(-1)![0].gender).toBe('FEMALE')
    expect(screen.getByTestId('demographics-gender-female')).toHaveAttribute('aria-pressed', 'true')
  })

  it('flags birth date < 18 years ago as invalid', async () => {
    const onChange = vi.fn<(s: DemographicsState) => void>()
    render(<Harness onChange={onChange} />)

    const user = userEvent.setup({ delay: null })
    const today = new Date()
    const tenYearsAgo = new Date(today)
    tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10)
    const dateValue = tenYearsAgo.toISOString().slice(0, 10)

    const input = screen.getByTestId('demographics-birth-date') as HTMLInputElement
    await user.clear(input)
    await user.type(input, dateValue)

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.birthDate).toBe(dateValue)
    expect(last.birthDateValid).toBe(false)
    expect(screen.getByText(/Сервис доступен с 18 лет/i)).toBeInTheDocument()
  })

  it('accepts a 30-year-old birth date as valid', async () => {
    const onChange = vi.fn<(s: DemographicsState) => void>()
    render(<Harness onChange={onChange} />)

    const user = userEvent.setup({ delay: null })
    const today = new Date()
    const thirtyYearsAgo = new Date(today)
    thirtyYearsAgo.setFullYear(thirtyYearsAgo.getFullYear() - 30)
    const dateValue = thirtyYearsAgo.toISOString().slice(0, 10)

    const input = screen.getByTestId('demographics-birth-date') as HTMLInputElement
    await user.clear(input)
    await user.type(input, dateValue)

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.birthDate).toBe(dateValue)
    expect(last.birthDateValid).toBe(true)
  })

  it('treats blank birth date as valid (optional field)', async () => {
    const onChange = vi.fn<(s: DemographicsState) => void>()
    render(<Harness onChange={onChange} />)

    const user = userEvent.setup({ delay: null })
    const input = screen.getByTestId('demographics-birth-date') as HTMLInputElement
    // type then clear to trigger an empty-string change event
    await user.type(input, '2000-01-01')
    await user.clear(input)

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.birthDate).toBeNull()
    expect(last.birthDateValid).toBe(true)
  })

  it('default gender is NOT_SPECIFIED', () => {
    render(<Harness />)
    expect(screen.getByTestId('demographics-gender-not_specified')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

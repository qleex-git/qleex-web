import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FormError, fieldErrorProps } from '../form-error'

describe('FormError', () => {
  it('renders nothing when children is empty', () => {
    const { container } = render(<FormError id="err" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when children is falsy (empty string)', () => {
    const { container } = render(<FormError id="err">{''}</FormError>)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders role="alert" with the message when present', () => {
    render(<FormError id="err">Некорректный email</FormError>)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveAttribute('id', 'err')
    // role="alert" is already an assertive live region — we deliberately do NOT
    // set an explicit aria-live (a polite one would contradict role="alert").
    expect(alert).not.toHaveAttribute('aria-live')
    expect(alert).toHaveTextContent('Некорректный email')
  })

  it('renders nothing for whitespace-only children', () => {
    const { container } = render(<FormError id="err">{'   '}</FormError>)
    expect(container.firstChild).toBeNull()
  })
})

describe('fieldErrorProps', () => {
  it('returns undefined aria attrs when there is no error', () => {
    expect(fieldErrorProps(false, 'email-error')).toEqual({
      'aria-invalid': undefined,
      'aria-describedby': undefined,
    })
  })

  it('returns wired aria attrs when there is an error', () => {
    expect(fieldErrorProps(true, 'email-error')).toEqual({
      'aria-invalid': true,
      'aria-describedby': 'email-error',
    })
  })
})

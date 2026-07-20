import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FormError, fieldErrorProps } from '../form-error'
import { Input } from '../input'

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

  it('drops role="alert" when announce={false} (live-validating fields)', () => {
    render(<FormError id="err" announce={false}>Нужны буквы и цифры</FormError>)
    expect(screen.queryByRole('alert')).toBeNull()
    const node = screen.getByText('Нужны буквы и цифры')
    expect(node).toHaveAttribute('id', 'err')
    expect(node).not.toHaveAttribute('aria-live')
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

describe('Input a11y wiring', () => {
  it('renders no aria-invalid / aria-describedby when no error props are passed', () => {
    render(<Input aria-label="Имя" />)
    const el = screen.getByLabelText('Имя')
    expect(el).not.toHaveAttribute('aria-invalid')
    expect(el).not.toHaveAttribute('aria-describedby')
  })

  it('wires aria-invalid + aria-describedby to the FormError it is paired with', () => {
    render(
      <>
        <Input aria-label="Email" error="Некорректный email" errorId="email-error" />
        <FormError id="email-error">Некорректный email</FormError>
      </>,
    )
    const el = screen.getByLabelText('Email')
    expect(el).toHaveAttribute('aria-invalid', 'true')
    expect(el).toHaveAttribute('aria-describedby', 'email-error')
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'email-error')
  })

  it('merges a caller-supplied aria-describedby with the error id', () => {
    render(<Input aria-label="Пароль" aria-describedby="pw-hint" error errorId="pw-error" />)
    expect(screen.getByLabelText('Пароль')).toHaveAttribute('aria-describedby', 'pw-error pw-hint')
  })

  it('lets an explicit aria-invalid from the caller win', () => {
    render(<Input aria-label="Код" aria-invalid={false} error="упс" errorId="code-error" />)
    expect(screen.getByLabelText('Код')).toHaveAttribute('aria-invalid', 'false')
  })
})

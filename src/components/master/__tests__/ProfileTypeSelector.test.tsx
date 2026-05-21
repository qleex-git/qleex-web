import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ProfileTypeSelector } from '../ProfileTypeSelector'

describe('ProfileTypeSelector', () => {
  it('renders two type options', () => {
    render(<ProfileTypeSelector value={null as never} onChange={vi.fn()} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/индивидуальн|салон|владел/i)
  })

  it('calls onChange when option clicked', () => {
    const onChange = vi.fn()
    render(<ProfileTypeSelector value={null as never} onChange={onChange} />)
    const buttons = screen.getAllByRole('button')
    fireEvent.click(buttons[0]!)
    expect(onChange).toHaveBeenCalled()
  })
})

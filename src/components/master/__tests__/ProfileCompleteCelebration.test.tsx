import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { ProfileCompleteCelebration } from '../ProfileCompleteCelebration'

describe('ProfileCompleteCelebration', () => {
  it('renders card with title and dismiss button', () => {
    render(<ProfileCompleteCelebration visible onDismiss={vi.fn()} />)
    expect(screen.getByText('Профиль готов!')).toBeInTheDocument()
    expect(screen.getByTestId('celebration-dismiss')).toBeInTheDocument()
  })

  it('calls onDismiss when X clicked', () => {
    const onDismiss = vi.fn()
    render(<ProfileCompleteCelebration visible onDismiss={onDismiss} />)
    fireEvent.click(screen.getByTestId('celebration-dismiss'))
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})

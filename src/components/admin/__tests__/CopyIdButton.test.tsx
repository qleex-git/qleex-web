import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { CopyIdButton } from '../CopyIdButton'

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
})

describe('CopyIdButton', () => {
  it('renders truncated ID', () => {
    render(<CopyIdButton id="12345678-1234-1234-1234-123456789012" />)
    expect(screen.getByText(/12345678/)).toBeInTheDocument()
  })

  it('copies full ID to clipboard on click', async () => {
    render(<CopyIdButton id="test-uuid" />)
    const btn = screen.getByRole('button')
    fireEvent.click(btn)
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test-uuid')
  })
})

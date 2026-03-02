import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { MotionProvider, useMotion } from '../MotionProvider'

// Track mock values
let mockReduced = false
let mockConnectionSlow = false

vi.mock('@/hooks/useReducedMotion', () => ({
  useReducedMotion: () => mockReduced,
}))

vi.mock('@/hooks/useConnection', () => ({
  useConnection: () => ({
    effectiveType: mockConnectionSlow ? '2g' : '4g',
    saveData: false,
    slow: mockConnectionSlow,
  }),
}))

function Consumer() {
  const { motionOK, reduced, slowConnection } = useMotion()
  return (
    <div>
      <span data-testid="motionOK">{String(motionOK)}</span>
      <span data-testid="reduced">{String(reduced)}</span>
      <span data-testid="slowConnection">{String(slowConnection)}</span>
    </div>
  )
}

describe('MotionProvider', () => {
  beforeEach(() => {
    mockReduced = false
    mockConnectionSlow = false
  })

  it('motionOK=false when connection is slow', () => {
    mockConnectionSlow = true
    render(
      <MotionProvider>
        <Consumer />
      </MotionProvider>
    )
    expect(screen.getByTestId('motionOK').textContent).toBe('false')
    expect(screen.getByTestId('slowConnection').textContent).toBe('true')
  })

  it('motionOK=true when connection is fast and no reduced motion', () => {
    render(
      <MotionProvider>
        <Consumer />
      </MotionProvider>
    )
    expect(screen.getByTestId('motionOK').textContent).toBe('true')
    expect(screen.getByTestId('slowConnection').textContent).toBe('false')
  })

  it('slowConnection=true exposed in context when network is 2g', () => {
    mockConnectionSlow = true
    render(
      <MotionProvider>
        <Consumer />
      </MotionProvider>
    )
    expect(screen.getByTestId('slowConnection').textContent).toBe('true')
  })

  it('motionOK=false when prefers-reduced-motion even on fast connection', () => {
    mockReduced = true
    render(
      <MotionProvider>
        <Consumer />
      </MotionProvider>
    )
    expect(screen.getByTestId('motionOK').textContent).toBe('false')
    expect(screen.getByTestId('reduced').textContent).toBe('true')
    expect(screen.getByTestId('slowConnection').textContent).toBe('false')
  })
})

import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth-sheet', () => ({ useAuthSheetStore: vi.fn((sel) => sel ? sel({ openAuth: vi.fn() }) : { openAuth: vi.fn() }) }))

import { ClientFooter } from '../ClientFooter'

describe('ClientFooter', () => {
  it('renders without crash', () => {
    const { container } = render(<ClientFooter />)
    expect(container).toBeTruthy()
  })
})

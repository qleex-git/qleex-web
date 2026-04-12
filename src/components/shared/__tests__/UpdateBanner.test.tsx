import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'

import { UpdateBanner } from '../UpdateBanner'

describe('UpdateBanner', () => {
  it('renders without crash (no update pending by default)', () => {
    const { container } = render(<UpdateBanner />)
    expect(container).toBeTruthy()
  })
})

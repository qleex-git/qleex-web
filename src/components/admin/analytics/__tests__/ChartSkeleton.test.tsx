import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'
import { ChartSkeleton } from '../ChartSkeleton'

describe('ChartSkeleton', () => {
  it('renders with default height 300px', () => {
    const { container } = render(<ChartSkeleton />)
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.style.height).toBe('300px')
  })

  it('renders with custom height prop', () => {
    const { container } = render(<ChartSkeleton height={500} />)
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.style.height).toBe('500px')
  })
})

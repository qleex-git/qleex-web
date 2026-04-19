/**
 * Smoke tests for catalog sub-sections.
 */
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useScrollReveal', () => ({ useScrollReveal: () => ({ ref: { current: null }, visible: true }) }))

import { CatalogEmptyState } from '../CatalogEmptyState'
import { SkeletonGrid } from '../SkeletonGrid'

describe('CatalogEmptyState', () => {
  it('renders empty state message', () => {
    render(<CatalogEmptyState reason="no_results" />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/не найден|пусто|нет мастер/i)
  })
})

describe('SkeletonGrid', () => {
  it('renders multiple skeleton cards', () => {
    const { container } = render(<SkeletonGrid />)
    expect(container.querySelectorAll('[class*="shimmer"], [class*="animate-pulse"]').length).toBeGreaterThan(0)
  })
})

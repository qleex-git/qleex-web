import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StickyActionBar } from '../StickyActionBar'

describe('StickyActionBar', () => {
  it('renders children', () => {
    render(<StickyActionBar><button>Save</button></StickyActionBar>)
    expect(screen.getByText('Save')).toBeInTheDocument()
  })

  it('has toolbar role with aria-label', () => {
    render(<StickyActionBar><button>Save</button></StickyActionBar>)
    expect(screen.getByRole('toolbar', { name: 'Actions' })).toBeInTheDocument()
  })

  it('renders spacer div', () => {
    const { container } = render(<StickyActionBar><button>Save</button></StickyActionBar>)
    const spacer = container.querySelector('[aria-hidden]')
    expect(spacer).toBeInTheDocument()
  })
})

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { CrossDomainLink } from '../CrossDomainLink'

describe('CrossDomainLink', () => {
  it('renders children as a link', () => {
    render(<CrossDomainLink targetCtx="master" path="/dashboard">Dashboard</CrossDomainLink>)
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('renders an anchor element', () => {
    render(<CrossDomainLink targetCtx="master" path="/dashboard">Go</CrossDomainLink>)
    const link = screen.getByText('Go').closest('a')
    expect(link).toBeTruthy()
  })

  it('href contains target path', () => {
    render(<CrossDomainLink targetCtx="master" path="/dashboard">Go</CrossDomainLink>)
    const link = screen.getByText('Go').closest('a')
    expect(link?.getAttribute('href')).toContain('/dashboard')
  })
})

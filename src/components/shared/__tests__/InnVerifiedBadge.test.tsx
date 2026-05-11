import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

import { InnVerifiedBadge } from '../InnVerifiedBadge'

describe('InnVerifiedBadge', () => {
  it('renders nothing when innVerified is false', () => {
    const { container } = render(
      <InnVerifiedBadge taxStatus="NPD" innVerified={false} innMasked="5001**59" />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders nothing when innVerified is undefined', () => {
    const { container } = render(<InnVerifiedBadge taxStatus="NPD" />)
    expect(container.firstChild).toBeNull()
  })

  it('renders nothing for NOT_SET tax status', () => {
    const { container } = render(
      <InnVerifiedBadge taxStatus="NOT_SET" innVerified={true} innMasked="" />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders «Самозанятый · ИНН подтверждён ФНС» for NPD', () => {
    render(<InnVerifiedBadge taxStatus="NPD" innVerified={true} innMasked="5001**59" />)
    expect(screen.getByTestId('inn-verified-badge')).toBeInTheDocument()
    expect(screen.getByText(/Самозанятый/)).toBeInTheDocument()
    expect(screen.getByText(/ИНН подтверждён ФНС/)).toBeInTheDocument()
  })

  it('renders «ИП · ИНН подтверждён ФНС» for IP', () => {
    render(<InnVerifiedBadge taxStatus="IP" innVerified={true} innMasked="5001**59" />)
    expect(screen.getByText(/ИП/)).toBeInTheDocument()
  })

  it('renders «ООО · ИНН подтверждён ФНС» for OOO', () => {
    render(<InnVerifiedBadge taxStatus="OOO" innVerified={true} innMasked="7736**43" />)
    expect(screen.getByText(/ООО/)).toBeInTheDocument()
  })

  it('compact variant hides text label but keeps icon + tooltip', () => {
    render(<InnVerifiedBadge taxStatus="NPD" innVerified={true} innMasked="5001**59" compact />)
    const badge = screen.getByTestId('inn-verified-badge')
    expect(badge).toBeInTheDocument()
    expect(badge.getAttribute('title')).toContain('ИНН 5001**59')
    expect(screen.queryByText('Самозанятый')).toBeNull()
  })

  it('tooltip falls back to status-only when innMasked is empty', () => {
    render(<InnVerifiedBadge taxStatus="NPD" innVerified={true} innMasked="" />)
    const badge = screen.getByTestId('inn-verified-badge')
    expect(badge.getAttribute('title')).toBe('Самозанятый, ИНН подтверждён ФНС')
  })
})

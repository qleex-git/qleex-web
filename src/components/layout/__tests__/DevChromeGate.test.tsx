import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'
import { HostContextProvider } from '@/hooks/useHostContext'

let mockPathname = '/masters'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

import { DevChromeGate } from '../DevChromeGate'

function renderGate(ctx: string, pathname: string) {
  mockPathname = pathname
  return render(
    React.createElement(
      HostContextProvider,
      { value: ctx as never },
      React.createElement(DevChromeGate, null, React.createElement('div', { 'data-testid': 'child' }))
    )
  )
}

describe('DevChromeGate', () => {
  it('dev + /masters → renders children', () => {
    const { getByTestId } = renderGate('dev', '/masters')
    expect(getByTestId('child')).toBeInTheDocument()
  })

  it('dev + /master/dashboard → null (master has own chrome)', () => {
    const { queryByTestId } = renderGate('dev', '/master/dashboard')
    expect(queryByTestId('child')).not.toBeInTheDocument()
  })

  it('dev + /admin/users → null (admin has own chrome)', () => {
    const { queryByTestId } = renderGate('dev', '/admin/users')
    expect(queryByTestId('child')).not.toBeInTheDocument()
  })

  it('dev + /auth → null (auth has own UI)', () => {
    const { queryByTestId } = renderGate('dev', '/auth')
    expect(queryByTestId('child')).not.toBeInTheDocument()
  })

  it('client + /anything → renders (gate passes through)', () => {
    const { getByTestId } = renderGate('client', '/anything')
    expect(getByTestId('child')).toBeInTheDocument()
  })
})

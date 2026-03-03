import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import React from 'react'
import { HostContextProvider } from '../useHostContext'
import { useCrossDomainLink } from '../useCrossDomainLink'

function createWrapper(ctx: string) {
  function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(HostContextProvider, { value: ctx as never }, children)
  }
  return Wrapper
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('useCrossDomainLink', () => {
  // ── Dev context: all internal with prefixes ──

  it('dev + master → internal with /master prefix', () => {
    const { result } = renderHook(() => useCrossDomainLink('master', '/dashboard'), {
      wrapper: createWrapper('dev'),
    })
    expect(result.current).toEqual({
      href: '/master/dashboard',
      kind: 'internal',
      props: { href: '/master/dashboard' },
    })
  })

  it('dev + client → internal, no prefix', () => {
    const { result } = renderHook(() => useCrossDomainLink('client', '/masters'), {
      wrapper: createWrapper('dev'),
    })
    expect(result.current).toEqual({
      href: '/masters',
      kind: 'internal',
      props: { href: '/masters' },
    })
  })

  it('dev + support → internal with /support prefix', () => {
    const { result } = renderHook(() => useCrossDomainLink('support', '/tickets'), {
      wrapper: createWrapper('dev'),
    })
    expect(result.current).toEqual({
      href: '/support/tickets',
      kind: 'internal',
      props: { href: '/support/tickets' },
    })
  })

  // ── Same host: internal ──

  it('client + client → internal', () => {
    const { result } = renderHook(() => useCrossDomainLink('client', '/masters'), {
      wrapper: createWrapper('client'),
    })
    expect(result.current.kind).toBe('internal')
    expect(result.current.href).toBe('/masters')
  })

  it('master + master → internal', () => {
    const { result } = renderHook(() => useCrossDomainLink('master', '/dashboard'), {
      wrapper: createWrapper('master'),
    })
    expect(result.current.kind).toBe('internal')
    expect(result.current.href).toBe('/dashboard')
  })

  // ── Cross-host: external ──

  it('client + master → external with rel', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_URL', 'https://master.qleex.com')
    const { result } = renderHook(() => useCrossDomainLink('master', '/dashboard'), {
      wrapper: createWrapper('client'),
    })
    expect(result.current.kind).toBe('external')
    expect(result.current.href).toBe('https://master.qleex.com/dashboard')
    expect((result.current as { props: { rel: string } }).props.rel).toBe('noopener noreferrer')
  })

  it('master + client → external with rel', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_URL', 'https://qleex.com')
    const { result } = renderHook(() => useCrossDomainLink('client', '/masters'), {
      wrapper: createWrapper('master'),
    })
    expect(result.current.kind).toBe('external')
    expect(result.current.href).toBe('https://qleex.com/masters')
    expect((result.current as { props: { rel: string } }).props.rel).toBe('noopener noreferrer')
  })

  it('admin + client → external', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_URL', 'https://qleex.com')
    const { result } = renderHook(() => useCrossDomainLink('client', '/masters'), {
      wrapper: createWrapper('admin'),
    })
    expect(result.current.kind).toBe('external')
  })

  it('admin + support → external', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_URL', 'https://support.qleex.com')
    const { result } = renderHook(() => useCrossDomainLink('support', '/dashboard'), {
      wrapper: createWrapper('admin'),
    })
    expect(result.current.kind).toBe('external')
    expect(result.current.href).toBe('https://support.qleex.com/dashboard')
  })

  // ── With env vars ──

  it('cross-domain with env vars → correct origin', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_URL', 'https://master.test.com')
    const { result } = renderHook(() => useCrossDomainLink('master', '/services'), {
      wrapper: createWrapper('client'),
    })
    expect(result.current.href).toBe('https://master.test.com/services')
  })

  // ── returnTo ──

  it('dev + master + returnTo → includes query param', () => {
    const { result } = renderHook(
      () => useCrossDomainLink('master', '/auth', { returnTo: '/dashboard' }),
      { wrapper: createWrapper('dev') },
    )
    expect(result.current.href).toBe('/master/auth?returnTo=%2Fdashboard')
    expect(result.current.kind).toBe('internal')
  })

  it('client + master + /auth + returnTo → cross-domain with getAuthUrl sanitization', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_URL', 'https://master.qleex.com')
    const { result } = renderHook(
      () => useCrossDomainLink('master', '/auth', { returnTo: '/dashboard' }),
      { wrapper: createWrapper('client') },
    )
    expect(result.current.kind).toBe('external')
    expect(result.current.href).toContain('returnTo=%2Fdashboard')
  })

  // ── Invariants ──

  it('invariant: no internal prefix leak on prod hosts', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_URL', 'https://master.qleex.com')
    const { result } = renderHook(
      () => useCrossDomainLink('master', '/dashboard'),
      { wrapper: createWrapper('client') },
    )
    // Should never return '/master/dashboard' — either short or absolute
    expect(result.current.href).not.toBe('/master/dashboard')
  })

  it('invariant: all external include rel', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_URL', 'https://master.qleex.com')
    const { result } = renderHook(
      () => useCrossDomainLink('master', '/dashboard'),
      { wrapper: createWrapper('client') },
    )
    expect(result.current.kind).toBe('external')
    expect((result.current as { props: { rel: string } }).props.rel).toBe('noopener noreferrer')
  })
})

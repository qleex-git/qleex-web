import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import React from 'react'
import { HostContextProvider, useHostContext, useHostContextStrict } from '../useHostContext'

describe('useHostContext', () => {
  it('default → dev', () => {
    const { result } = renderHook(() => useHostContext())
    expect(result.current).toBe('dev')
  })

  it('SSR render does NOT apply URL override (Issue 1 hydration-mismatch regression)', () => {
    // Reproduces the bug: server rendered ctx="dev", client read ?ctx=master from URL on
    // the *same* render → CrossDomainLink href differed between SSR and CSR. Fix moved the
    // URL read into useEffect, so server output (no effects) is always the provider value.
    function Probe() {
      return React.createElement('span', null, useHostContext())
    }
    const original = window.location
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, search: '?ctx=master', origin: 'http://localhost:3000' },
    })
    try {
      const html = renderToString(React.createElement(Probe))
      // SSR produces <span>dev</span> regardless of URL — same as the client's first paint.
      expect(html).toBe('<span>dev</span>')
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  it('client applies dev URL override after mount', () => {
    const original = window.location
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, search: '?ctx=master', origin: 'http://localhost:3000' },
    })
    try {
      const { result, rerender } = renderHook(() => useHostContext())
      act(() => { rerender() })
      expect(result.current).toBe('master')
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  it('ignores invalid ?ctx= values', () => {
    const original = window.location
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, search: '?ctx=evil', origin: 'http://localhost:3000' },
    })
    try {
      const { result, rerender } = renderHook(() => useHostContext())
      act(() => { rerender() })
      expect(result.current).toBe('dev')
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  it('provider client → client', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(HostContextProvider, { value: 'client' }, children)
    const { result } = renderHook(() => useHostContext(), { wrapper })
    expect(result.current).toBe('client')
  })

  it('provider master → master', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(HostContextProvider, { value: 'master' }, children)
    const { result } = renderHook(() => useHostContext(), { wrapper })
    expect(result.current).toBe('master')
  })

  it('nested override', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(HostContextProvider, { value: 'client' },
        React.createElement(HostContextProvider, { value: 'admin' }, children)
      )
    const { result } = renderHook(() => useHostContext(), { wrapper })
    expect(result.current).toBe('admin')
  })
})

describe('useHostContextStrict', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('no warn in dev env with dev value', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    // NODE_ENV is 'test' by default, not 'production'
    renderHook(() => useHostContextStrict())
    expect(warnSpy).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import React from 'react'
import { HostContextProvider, useHostContext, useHostContextStrict } from '../useHostContext'

describe('useHostContext', () => {
  it('default → dev', () => {
    const { result } = renderHook(() => useHostContext())
    expect(result.current).toBe('dev')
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

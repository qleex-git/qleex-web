import { describe, it, expect, vi, beforeEach } from 'vitest'

// redirect() throws internally in Next; here we just record the target.
const redirectMock = vi.fn()
vi.mock('next/navigation', () => ({ redirect: (...args: unknown[]) => redirectMock(...args) }))

import MasterContentPage from '../page'

beforeEach(() => vi.clearAllMocks())

describe('Master /content route', () => {
  it('redirects to /promote (the studio moved into Продвижение)', () => {
    MasterContentPage()
    expect(redirectMock).toHaveBeenCalledWith('/promote')
  })
})

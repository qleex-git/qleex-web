import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { BlockedClientDto } from '@/types/api'

// sonner toast — assert nothing, just avoid a real toast portal.
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

// Mutable per test: what the blocklist query returns + loading/error flags.
let blockedData: BlockedClientDto[] = []
let listState: { isLoading: boolean; isError: boolean } = { isLoading: false, isError: false }
const blockMutate = vi.fn()
const unblockMutate = vi.fn()

vi.mock('@/hooks/useClientCrm', () => ({
  useBlockedClients: () => ({ data: blockedData, ...listState }),
  useBlockClient: () => ({ mutate: blockMutate, isPending: false }),
  useUnblockClient: () => ({ mutate: unblockMutate, isPending: false }),
}))

import { ClientBlockAction } from '../ClientBlockAction'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  blockedData = []
  listState = { isLoading: false, isError: false }
  blockMutate.mockReset()
  unblockMutate.mockReset()
})

describe('ClientBlockAction', () => {
  it('shows the block CTA when the client is not blocked', () => {
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })
    expect(screen.getByTestId('client-block-btn')).toBeInTheDocument()
    expect(screen.queryByTestId('client-block-badge')).not.toBeInTheDocument()
  })

  it('blocks with a reason → mutate called with { clientId, reason }', async () => {
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })

    fireEvent.click(screen.getByTestId('client-block-btn'))

    const reasonInput = await screen.findByTestId('block-reason-input')
    fireEvent.change(reasonInput, { target: { value: 'частые неявки' } })

    fireEvent.click(screen.getByTestId('block-confirm-btn'))

    expect(blockMutate).toHaveBeenCalledTimes(1)
    expect(blockMutate.mock.calls[0]![0]).toEqual({ clientId: 'c1', reason: 'частые неявки' })
  })

  it('blocks without a reason → mutate called with reason null', async () => {
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })
    fireEvent.click(screen.getByTestId('client-block-btn'))
    await screen.findByTestId('block-reason-input')
    fireEvent.click(screen.getByTestId('block-confirm-btn'))
    expect(blockMutate.mock.calls[0]![0]).toEqual({ clientId: 'c1', reason: null })
  })

  it('shows the «Заблокирован» badge with reason and an unblock CTA when blocked', () => {
    blockedData = [{ clientId: 'c1', reason: 'много неявок', blockedAt: '2026-07-01T10:00:00Z' }]
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })

    expect(screen.getByTestId('client-block-badge')).toHaveTextContent('Заблокирован')
    expect(screen.getByTestId('client-block-reason')).toHaveTextContent('много неявок')
    expect(screen.getByTestId('client-unblock-btn')).toBeInTheDocument()
    expect(screen.queryByTestId('client-block-btn')).not.toBeInTheDocument()
  })

  it('cross-references by clientId — a different blocked client does not mark this one', () => {
    blockedData = [{ clientId: 'other', reason: null, blockedAt: '2026-07-01T10:00:00Z' }]
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })
    expect(screen.getByTestId('client-block-btn')).toBeInTheDocument()
    expect(screen.queryByTestId('client-block-badge')).not.toBeInTheDocument()
  })

  it('unblocks → mutate called with the clientId', () => {
    blockedData = [{ clientId: 'c1', reason: null, blockedAt: '2026-07-01T10:00:00Z' }]
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })
    fireEvent.click(screen.getByTestId('client-unblock-btn'))
    expect(unblockMutate).toHaveBeenCalledTimes(1)
    expect(unblockMutate.mock.calls[0]![0]).toBe('c1')
  })

  it('renders a loading placeholder while the blocklist loads', () => {
    listState = { isLoading: true, isError: false }
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })
    expect(screen.getByTestId('client-block-loading')).toBeInTheDocument()
  })

  it('renders an error message when the blocklist fails to load', () => {
    listState = { isLoading: false, isError: true }
    render(<ClientBlockAction clientId="c1" clientName="Анна" />, { wrapper })
    expect(screen.getByTestId('client-block-error')).toBeInTheDocument()
  })
})

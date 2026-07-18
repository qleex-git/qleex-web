import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { CommandPalette, COMMAND_PALETTE_EVENT } from '../CommandPalette'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => 'master' }))
vi.mock('@/lib/api', () => ({
  mastersApi: { getMyProfile: vi.fn().mockResolvedValue({ data: { data: { profileType: 'INDIVIDUAL' } } }) },
}))
// Hide all flag-gated entries so the visible command set is deterministic.
vi.mock('@/lib/features', () => ({
  isInventoryEnabled: () => false, isTaxEnabled: () => false, isContentEnabled: () => false,
  isDemandEnabled: () => false, isFinanceEnabled: () => false, isCalendarSyncEnabled: () => false,
}))
vi.mock('@/lib/payment-visibility', () => ({ showPackagesUi: () => false, showPayoutUi: () => false }))

function renderPalette() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, <CommandPalette />),
  )
}

describe('CommandPalette', () => {
  beforeEach(() => push.mockClear())

  it('is closed initially and opens on ⌘K', () => {
    renderPalette()
    expect(screen.queryByPlaceholderText('Куда перейти?')).not.toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'k', metaKey: true })
    expect(screen.getByPlaceholderText('Куда перейти?')).toBeInTheDocument()
  })

  it('opens on the COMMAND_PALETTE_EVENT (sidebar trigger)', () => {
    renderPalette()
    fireEvent(window, new Event(COMMAND_PALETTE_EVENT))
    expect(screen.getByPlaceholderText('Куда перейти?')).toBeInTheDocument()
  })

  it('filters the command list by query', () => {
    renderPalette()
    fireEvent.keyDown(document, { key: 'k', metaKey: true })
    fireEvent.change(screen.getByPlaceholderText('Куда перейти?'), { target: { value: 'календар' } })
    expect(screen.getByRole('option', { name: 'Календарь' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Дашборд' })).not.toBeInTheDocument()
  })

  it('navigates (host-aware) on Enter', async () => {
    renderPalette()
    fireEvent.keyDown(document, { key: 'k', metaKey: true })
    const input = screen.getByPlaceholderText('Куда перейти?')
    fireEvent.change(input, { target: { value: 'календар' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(push).toHaveBeenCalledWith('/calendar'))
  })

  it('navigates on click', async () => {
    renderPalette()
    fireEvent.keyDown(document, { key: 'k', metaKey: true })
    fireEvent.click(screen.getByRole('option', { name: 'Клиенты' }))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/clients'))
  })
})

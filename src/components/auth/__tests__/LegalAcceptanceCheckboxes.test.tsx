import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useState } from 'react'

import {
  LegalAcceptanceCheckboxes,
  initialLegalAcceptanceState,
  type LegalAcceptanceState,
} from '../LegalAcceptanceCheckboxes'
import { legalApi } from '@/lib/api/legal'

vi.mock('@/lib/api/legal', () => ({
  legalApi: {
    listCurrentDocuments: vi.fn(),
  },
}))

const DOCS = [
  { id: 'terms-id', type: 'TERMS', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/terms', contentHash: 'h' },
  { id: 'privacy-id', type: 'PRIVACY', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/privacy', contentHash: 'h' },
  { id: 'pd-id', type: 'PD_CONSENT', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/legal/pd-consent', contentHash: 'h' },
]

function Harness({ onChange }: { onChange?: (s: LegalAcceptanceState) => void }) {
  const [state, setState] = useState<LegalAcceptanceState>(initialLegalAcceptanceState)
  return (
    <LegalAcceptanceCheckboxes
      value={state}
      onChange={(next) => {
        setState(next)
        onChange?.(next)
      }}
    />
  )
}

describe('LegalAcceptanceCheckboxes — slim 1-mandatory shape (iteration 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(legalApi.listCurrentDocuments).mockResolvedValue(DOCS)
  })

  it('renders only PD-consent (mandatory) + marketing (optional) rows', async () => {
    render(<Harness />)
    await waitFor(() => {
      expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeEnabled()
    })
    expect(screen.getByTestId('legal-checkbox-marketing')).toBeInTheDocument()
    // T&C+Privacy + Age rows must NOT render — they're browse-wrap server-side
    expect(screen.queryByTestId('legal-checkbox-terms-privacy')).toBeNull()
    expect(screen.queryByTestId('legal-checkbox-age_declaration')).toBeNull()
  })

  it('ready stays false until PD is ticked', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeEnabled())

    // No clicks yet — onChange untouched
    expect(onChange).not.toHaveBeenCalled()
  })

  it('ready becomes true once PD is ticked; acceptances contains ONLY PD UUID', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-pd_consent'))

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.ready).toBe(true)
    expect(last.acceptances).toEqual(['pd-id'])
    // Critical: NO false attestation — TERMS / PRIVACY UUIDs absent here.
    // They're appended server-side as browse-wrap.
    expect(last.acceptances).not.toContain('terms-id')
    expect(last.acceptances).not.toContain('privacy-id')
  })

  it('unticking PD flips ready back to false', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    const pd = screen.getByTestId('legal-checkbox-pd_consent')
    await user.click(pd)
    expect(onChange.mock.calls.at(-1)![0].ready).toBe(true)
    await user.click(pd)
    expect(onChange.mock.calls.at(-1)![0].ready).toBe(false)
    expect(onChange.mock.calls.at(-1)![0].acceptances).toEqual([])
  })

  it('marketing opt-in is independent of ready', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-marketing')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-marketing'))

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.marketingOptIn).toBe(true)
    expect(last.ready).toBe(false) // PD still unchecked
  })

  it('shows error when document fetch fails', async () => {
    vi.mocked(legalApi.listCurrentDocuments).mockRejectedValueOnce(new Error('500'))
    await act(async () => {
      render(<Harness />)
    })
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Не удалось загрузить/i)
    })
  })

  it('disables PD checkbox until docs load', async () => {
    let resolveDocs!: (docs: typeof DOCS) => void
    vi.mocked(legalApi.listCurrentDocuments).mockReturnValueOnce(
      new Promise((r) => { resolveDocs = r }),
    )
    render(<Harness />)
    expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeDisabled()
    await act(async () => { resolveDocs(DOCS) })
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeEnabled())
  })

  it('ageDeclared always reported as true (server derives from DOB now)', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-pd_consent'))
    expect(onChange.mock.calls.at(-1)![0].ageDeclared).toBe(true)
  })
})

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
  { id: 'age-id', type: 'AGE_DECLARATION', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/legal/age', contentHash: 'h' },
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

describe('LegalAcceptanceCheckboxes — slim 3-mandatory shape', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(legalApi.listCurrentDocuments).mockResolvedValue(DOCS)
  })

  it('renders 3 mandatory rows (T&C+Privacy combined / PD / Age) + 1 marketing', async () => {
    render(<Harness />)
    await waitFor(() => {
      expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeEnabled()
    })
    expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeInTheDocument()
    expect(screen.getByTestId('legal-checkbox-age_declaration')).toBeInTheDocument()
    expect(screen.getByTestId('legal-checkbox-marketing')).toBeInTheDocument()
  })

  it('ready stays false when any mandatory row unchecked (no hidden auto-include)', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    // Tick combined T&C+Privacy (one click → 2 UUIDs in acceptances)
    await user.click(screen.getByTestId('legal-checkbox-terms-privacy'))
    // Tick PD
    await user.click(screen.getByTestId('legal-checkbox-pd_consent'))
    // Age NOT ticked yet

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.ready).toBe(false)
    expect(last.acceptances).toContain('terms-id')
    expect(last.acceptances).toContain('privacy-id')
    expect(last.acceptances).toContain('pd-id')
    expect(last.acceptances).not.toContain('age-id')
    expect(last.ageDeclared).toBe(false)
  })

  it('ready becomes true only when all 3 mandatory rows ticked (4 UUIDs total)', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-terms-privacy'))
    await user.click(screen.getByTestId('legal-checkbox-pd_consent'))
    await user.click(screen.getByTestId('legal-checkbox-age_declaration'))

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.ready).toBe(true)
    expect(last.acceptances).toEqual(
      expect.arrayContaining(['terms-id', 'privacy-id', 'pd-id', 'age-id']),
    )
    expect(last.ageDeclared).toBe(true)
  })

  it('combined T&C+Privacy row adds AND removes both UUIDs as one act', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    const tp = screen.getByTestId('legal-checkbox-terms-privacy')
    await user.click(tp)
    let last = onChange.mock.calls.at(-1)![0]
    expect(last.acceptances).toContain('terms-id')
    expect(last.acceptances).toContain('privacy-id')

    await user.click(tp)
    last = onChange.mock.calls.at(-1)![0]
    expect(last.acceptances).not.toContain('terms-id')
    expect(last.acceptances).not.toContain('privacy-id')
  })

  it('does NOT auto-include any document UUID before user clicks (no false attestation)', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeEnabled())
    // No clicks yet — onChange should not have been called with anything
    // pre-populated. (Docs loading itself doesn't emit onChange in this
    // component — only user actions do.)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('marketing opt-in is independent of ready', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-marketing')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-marketing'))

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.marketingOptIn).toBe(true)
    expect(last.ready).toBe(false) // mandatory still unchecked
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

  it('disables checkboxes until docs load', async () => {
    let resolveDocs!: (docs: typeof DOCS) => void
    vi.mocked(legalApi.listCurrentDocuments).mockReturnValueOnce(
      new Promise((r) => { resolveDocs = r }),
    )
    render(<Harness />)
    expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeDisabled()
    await act(async () => { resolveDocs(DOCS) })
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms-privacy')).toBeEnabled())
  })
})

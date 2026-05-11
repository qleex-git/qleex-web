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

describe('LegalAcceptanceCheckboxes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(legalApi.listCurrentDocuments).mockResolvedValue(DOCS)
  })

  it('renders 4 mandatory + 1 marketing checkbox after docs load', async () => {
    render(<Harness />)
    await waitFor(() => {
      expect(screen.getByTestId('legal-checkbox-terms')).toBeEnabled()
    })
    expect(screen.getByTestId('legal-checkbox-privacy')).toBeInTheDocument()
    expect(screen.getByTestId('legal-checkbox-pd_consent')).toBeInTheDocument()
    expect(screen.getByTestId('legal-checkbox-age_declaration')).toBeInTheDocument()
    expect(screen.getByTestId('legal-checkbox-marketing')).toBeInTheDocument()
  })

  it('ready stays false when any mandatory unchecked (Guardrail 1+3)', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-terms'))
    await user.click(screen.getByTestId('legal-checkbox-privacy'))
    await user.click(screen.getByTestId('legal-checkbox-pd_consent'))

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.ready).toBe(false)
    expect(last.acceptances).toContain('terms-id')
    expect(last.acceptances).toContain('privacy-id')
    expect(last.acceptances).toContain('pd-id')
    expect(last.ageDeclared).toBe(false)
  })

  it('ready becomes true only when all 4 mandatory are checked', async () => {
    const onChange = vi.fn<(s: LegalAcceptanceState) => void>()
    render(<Harness onChange={onChange} />)
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms')).toBeEnabled())

    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByTestId('legal-checkbox-terms'))
    await user.click(screen.getByTestId('legal-checkbox-privacy'))
    await user.click(screen.getByTestId('legal-checkbox-pd_consent'))
    await user.click(screen.getByTestId('legal-checkbox-age_declaration'))

    const last = onChange.mock.calls.at(-1)![0]
    expect(last.ready).toBe(true)
    expect(last.acceptances).toEqual(
      expect.arrayContaining(['terms-id', 'privacy-id', 'pd-id', 'age-id']),
    )
    expect(last.ageDeclared).toBe(true)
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
    expect(screen.getByTestId('legal-checkbox-terms')).toBeDisabled()
    await act(async () => { resolveDocs(DOCS) })
    await waitFor(() => expect(screen.getByTestId('legal-checkbox-terms')).toBeEnabled())
  })
})

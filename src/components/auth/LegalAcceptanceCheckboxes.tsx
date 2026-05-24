'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { legalApi, type LegalDocumentSummary } from '@/lib/api/legal'
import { CONSENT_LABELS, LEGAL_URLS } from '@/lib/legalCopy'
import { cn } from '@/lib/utils'

/**
 * Only the document type that requires explicit click-wrap per
 * 156-ФЗ от 24.06.2025 + 152-ФЗ ст.9. TERMS + PRIVACY are accepted
 * via browse-wrap (footer disclosure + click on «Создать аккаунт») and
 * recorded server-side in `AuthService.completePendingRegistration` with
 * `acceptance_mode = BROWSE` — no checkbox shown.
 */
const MANDATORY_TYPES = ['PD_CONSENT'] as const

export interface LegalAcceptanceState {
  /**
   * Document UUIDs the user **actually clicked**. In the iteration-2
   * slim UX this is at most one entry: PD_CONSENT UUID. TERMS + PRIVACY
   * are appended server-side as browse-wrap rows (not shipped from the
   * client). No hidden auto-include — every UUID here maps to an
   * explicit user act per 156-ФЗ active-consent rule.
   */
  acceptances: string[]
  /**
   * Vestigial — kept on the type for back-compat with callers
   * (useAuthFlow.buildRegistrationData). Always `true` in the new flow;
   * server derives 18+ from the mandatory DOB field.
   */
  ageDeclared: boolean
  marketingOptIn: boolean
  ready: boolean
}

interface Props {
  value: LegalAcceptanceState
  onChange: (next: LegalAcceptanceState) => void
}

/**
 * Slim consent shape — iteration 2 (2026-05-24): 1 mandatory checkbox +
 * 1 optional. Matches the registration shape of top RU services
 * (Yandex / VK / Ozon / Tinkoff / Sber / WB / Avito):
 *
 * Row 1 — ПДн consent (separate per 156-ФЗ от 24.06.2025;
 *   click-wrap mandatory; cannot be browse-wrap).
 *
 * Row 2 — Marketing (optional, 38-ФЗ ст.18 strict opt-in).
 *
 * **NOT shown as checkboxes** (recorded server-side as browse-wrap):
 *  - TERMS — civil-law oferta (ГК ст.435), acceptance via conclusive
 *    action per ст.438 ч.3 (clicking «Создать аккаунт»). Footer
 *    disclosure on the consent screen carries the visible notice.
 *  - PRIVACY — 152-ФЗ ст.18.1 ч.2 publication; not consent, no row
 *    semantically required — but recorded anyway with
 *    `acceptance_mode = BROWSE` so DSAR export shows the canonical
 *    version the user was exposed to.
 *  - AGE 18+ — derived from the mandatory DOB field on the consent
 *    step + server-side `Period.between` check.
 *
 * **`acceptances` invariant**: contains UUIDs ONLY for documents the
 * user actively clicked (PD_CONSENT in this flow). NO hidden auto-
 * include — that would be a false attestation (300-700k₽ fine per
 * Roskomnadzor 2025-2026 enforcement reading).
 *
 * Backend guard: `LegalGateService.assertAcceptanceComplete` independently
 * verifies PD_CONSENT UUID + birthDate ≥ 18; `AuthService.findOrCreate
 * UserWithLegalGate` appends TERMS+PRIVACY browse-wrap rows in the same
 * transaction so audit completeness is preserved.
 */
export function LegalAcceptanceCheckboxes({ value, onChange }: Props) {
  const [documents, setDocuments] = useState<LegalDocumentSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    legalApi.listCurrentDocuments('ru').then(
      (docs) => {
        if (cancelled) return
        if (!Array.isArray(docs) || docs.length === 0) {
          setError('Документы временно недоступны. Попробуйте обновить страницу.')
          return
        }
        setDocuments(docs)
      },
      () => {
        if (cancelled) return
        setError('Не удалось загрузить документы. Попробуйте обновить страницу.')
      },
    )
    return () => { cancelled = true }
  }, [])

  const docsByType = new Map<string, LegalDocumentSummary>(
    (documents ?? []).map((d) => [d.type, d]),
  )
  const pdId = docsByType.get('PD_CONSENT')?.id

  const pdChecked = !!pdId && value.acceptances.includes(pdId)

  function setPd(checked: boolean) {
    if (!pdId) return
    const ids = new Set(value.acceptances)
    if (checked) ids.add(pdId)
    else ids.delete(pdId)
    propagate([...ids], value.marketingOptIn)
  }

  function setMarketing(checked: boolean) {
    propagate(value.acceptances, checked)
  }

  function propagate(acceptances: string[], marketingOptIn: boolean) {
    const ready = computeReady(acceptances, documents)
    // ageDeclared kept always-true for back-compat with the regData
    // payload — server derives age from the DOB field, no longer from
    // this flag.
    onChange({ acceptances, ageDeclared: true, marketingOptIn, ready })
  }

  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-state-error/30 bg-state-error/5 p-3 text-sm text-state-error">
        {error}
      </div>
    )
  }

  const disabled = !documents

  return (
    <div className="space-y-2.5">
      <CheckboxRow
        id="legal-checkbox-pd-consent"
        testId="legal-checkbox-pd_consent"
        checked={pdChecked}
        disabled={disabled}
        mandatory
        onChange={setPd}
        label={
          <>
            Я даю{' '}
            <Link href={LEGAL_URLS.pdConsent} target="_blank" className="text-primary hover:underline">
              согласие на обработку персональных данных
            </Link>
          </>
        }
      />

      <CheckboxRow
        id="legal-checkbox-marketing"
        testId="legal-checkbox-marketing"
        checked={value.marketingOptIn}
        disabled={disabled}
        mandatory={false}
        onChange={setMarketing}
        label={CONSENT_LABELS.marketing}
      />
    </div>
  )
}

/**
 * Card-style checkbox row (iteration-2 polish, 2026-05-24).
 *
 * Visual: full-width tappable card with rounded corners, hover/checked
 * background tint, and a custom checkmark SVG so the tick uses the
 * brand-primary colour reliably across light/dark/system colour schemes.
 * Native <input type="checkbox"> stays in the DOM for screen-readers and
 * form semantics but is visually hidden (peer-checked drives the custom
 * box state).
 */
function CheckboxRow({
  id,
  testId,
  checked,
  disabled,
  mandatory,
  onChange,
  label,
}: {
  id: string
  testId: string
  checked: boolean
  disabled: boolean
  mandatory: boolean
  onChange: (next: boolean) => void
  label: React.ReactNode
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'group flex w-full cursor-pointer items-start gap-3 rounded-2xl border bg-surface-base p-3.5 text-sm leading-relaxed text-foreground transition-all',
        'hover:bg-surface-tinted',
        checked
          ? 'border-primary/40 bg-primary/5 shadow-sm'
          : 'border-border-rest',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
      <input
        id={id}
        data-testid={testId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all',
          checked
            ? 'border-primary bg-primary text-white'
            : 'border-border-interactive bg-surface-base group-hover:border-primary/60',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-border-focus peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface-base',
        )}
      >
        {checked && (
          <svg
            viewBox="0 0 16 16"
            fill="none"
            className="h-3 w-3"
            aria-hidden="true"
          >
            <path
              d="M3 8L6.5 11.5L13 5"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <span className="flex-1">
        {label}
        {mandatory && <span className="ml-1 text-state-error" aria-hidden="true">*</span>}
      </span>
    </label>
  )
}

function computeReady(
  acceptances: string[],
  documents: LegalDocumentSummary[] | null,
): boolean {
  if (!documents) return false
  const docsByType = new Map<string, LegalDocumentSummary>(documents.map((d) => [d.type, d]))
  for (const required of MANDATORY_TYPES) {
    const doc = docsByType.get(required)
    if (!doc) return false
    if (!acceptances.includes(doc.id)) return false
  }
  return true
}

export const initialLegalAcceptanceState: LegalAcceptanceState = {
  acceptances: [],
  ageDeclared: true,
  marketingOptIn: false,
  ready: false,
}

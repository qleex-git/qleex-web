'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { legalApi, type LegalDocumentSummary } from '@/lib/api/legal'
import { CONSENT_LABELS, LEGAL_URLS } from '@/lib/legalCopy'

const MANDATORY_TYPES = ['TERMS', 'PRIVACY', 'PD_CONSENT', 'AGE_DECLARATION'] as const

export interface LegalAcceptanceState {
  /**
   * Document UUIDs the user **actually clicked**. Includes both TERMS and
   * PRIVACY when the combined "Условия + Политика" row is ticked — we
   * still record one acceptance row per document for audit completeness
   * (one user-action → two persisted rows). PD_CONSENT and AGE_DECLARATION
   * each correspond to their own row. No hidden auto-include — every UUID
   * here maps to an explicit user act per 156-ФЗ active-consent rule.
   */
  acceptances: string[]
  ageDeclared: boolean
  marketingOptIn: boolean
  ready: boolean
}

interface Props {
  value: LegalAcceptanceState
  onChange: (next: LegalAcceptanceState) => void
}

/**
 * Slim consent shape (2026-05-24): 3 mandatory checkboxes + 1 optional.
 *
 * Row 1 — combined T&C + Privacy (1 checkbox → 2 acceptance rows on submit).
 *   Civil-law oferta acceptance (ГК ст.435) + publication acknowledgement
 *   (152-ФЗ ст.18.1 ч.2) — bundled into one click is acceptable since
 *   neither is ПДн consent under 156-ФЗ.
 *
 * Row 2 — ПДн consent (separate per 156-ФЗ от 24.06.2025).
 *
 * Row 3 — Age 18+ + legal capacity self-declaration. Distinct from the
 *   factual DOB the user enters on the consent step — this is the
 *   AGE_DECLARATION document (synthetic) where the user attests their
 *   legal capacity (дееспособность). Server cross-checks DOB → computed
 *   age; AGE_DECLARATION mismatch (computed <18 with declared >=18)
 *   triggers AGE_DECLARATION_MISMATCH audit + 400 in completePendingRegistration.
 *
 * Row 4 — Marketing (optional, 38-ФЗ ст.18 strict opt-in).
 *
 * **`acceptances` invariant**: contains UUIDs ONLY for documents the
 * user actively clicked. NO hidden auto-include — that would be a false
 * attestation (300-700k₽ fine per Roskomnadzor reading).
 *
 * Backend guard: `LegalGateService.assertAcceptanceComplete` independently
 * verifies all 4 mandatory UUIDs (TERMS, PRIVACY, PD_CONSENT, AGE_DECLARATION)
 * are present.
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
  const termsId = docsByType.get('TERMS')?.id
  const privacyId = docsByType.get('PRIVACY')?.id
  const pdId = docsByType.get('PD_CONSENT')?.id
  const ageId = docsByType.get('AGE_DECLARATION')?.id

  const termsAndPrivacyChecked =
    !!termsId && !!privacyId &&
    value.acceptances.includes(termsId) && value.acceptances.includes(privacyId)
  const pdChecked = !!pdId && value.acceptances.includes(pdId)
  const ageChecked = value.ageDeclared && !!ageId && value.acceptances.includes(ageId)

  function setTermsAndPrivacy(checked: boolean) {
    if (!termsId || !privacyId) return
    const ids = new Set(value.acceptances)
    if (checked) {
      ids.add(termsId)
      ids.add(privacyId)
    } else {
      ids.delete(termsId)
      ids.delete(privacyId)
    }
    propagate([...ids], value.ageDeclared, value.marketingOptIn)
  }

  function setPd(checked: boolean) {
    if (!pdId) return
    const ids = new Set(value.acceptances)
    if (checked) ids.add(pdId)
    else ids.delete(pdId)
    propagate([...ids], value.ageDeclared, value.marketingOptIn)
  }

  function setAge(checked: boolean) {
    if (!ageId) return
    const ids = new Set(value.acceptances)
    if (checked) ids.add(ageId)
    else ids.delete(ageId)
    propagate([...ids], checked, value.marketingOptIn)
  }

  function setMarketing(checked: boolean) {
    propagate(value.acceptances, value.ageDeclared, checked)
  }

  function propagate(acceptances: string[], ageDeclared: boolean, marketingOptIn: boolean) {
    const ready = computeReady(acceptances, ageDeclared, documents)
    onChange({ acceptances, ageDeclared, marketingOptIn, ready })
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
        id="legal-checkbox-terms-privacy"
        testId="legal-checkbox-terms-privacy"
        checked={termsAndPrivacyChecked}
        disabled={disabled}
        mandatory
        onChange={setTermsAndPrivacy}
        label={
          <>
            Я принимаю{' '}
            <Link href={LEGAL_URLS.terms} target="_blank" className="text-primary hover:underline">
              Условия использования
            </Link>{' '}и{' '}
            <Link href={LEGAL_URLS.privacy} target="_blank" className="text-primary hover:underline">
              Политику конфиденциальности
            </Link>
          </>
        }
      />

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
        id="legal-checkbox-age"
        testId="legal-checkbox-age_declaration"
        checked={ageChecked}
        disabled={disabled}
        mandatory
        onChange={setAge}
        label={CONSENT_LABELS.age}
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
      className="flex items-start gap-2.5 text-sm leading-relaxed text-text-secondary"
    >
      {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
      <input
        id={id}
        data-testid={testId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-interactive text-primary focus:ring-2 focus:ring-border-focus disabled:opacity-50"
      />
      <span>
        {label}
        {mandatory && <span className="ml-1 text-state-error" aria-hidden="true">*</span>}
      </span>
    </label>
  )
}

function computeReady(
  acceptances: string[],
  ageDeclared: boolean,
  documents: LegalDocumentSummary[] | null,
): boolean {
  if (!documents) return false
  if (!ageDeclared) return false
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
  ageDeclared: false,
  marketingOptIn: false,
  ready: false,
}

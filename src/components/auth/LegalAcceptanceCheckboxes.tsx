'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { legalApi, type LegalDocumentSummary } from '@/lib/api/legal'

const MANDATORY_TYPES = ['TERMS', 'PRIVACY', 'PD_CONSENT', 'AGE_DECLARATION'] as const

interface CheckboxRow {
  type: string
  label: React.ReactNode
  mandatory: boolean
  documentId?: string
  contentUrl?: string
}

export interface LegalAcceptanceState {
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
 * 4 mandatory + 1 opt-in checkbox group rendered above the auth submit
 * button. Loads current legal-document IDs from the backend on mount so
 * `acceptances` carries real UUIDs that match `legal_documents` rows.
 *
 * Guardrail 3 (frontend half): submit button must remain disabled until
 * `value.ready === true`. The backend re-validates the same set on the
 * verify call, so frontend devtools manipulation cannot bypass the gate
 * (the backend rejects with 400).
 */
export function LegalAcceptanceCheckboxes({ value, onChange }: Props) {
  const [documents, setDocuments] = useState<LegalDocumentSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    legalApi.listCurrentDocuments('ru').then(
      (docs) => {
        if (cancelled) return
        // Guard against malformed-but-200 responses (backend bug, MITM, future
        // schema drift). An empty list also blocks the gate — better a visible
        // error than a silent permanent disable.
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

  const rows: CheckboxRow[] = [
    {
      type: 'TERMS',
      mandatory: true,
      documentId: docsByType.get('TERMS')?.id,
      contentUrl: docsByType.get('TERMS')?.contentUrl ?? '/terms',
      label: (
        <>Я согласен с{' '}
          <Link href="/terms" target="_blank" className="text-primary hover:underline">
            Пользовательским соглашением
          </Link>
        </>
      ),
    },
    {
      type: 'PRIVACY',
      mandatory: true,
      documentId: docsByType.get('PRIVACY')?.id,
      contentUrl: docsByType.get('PRIVACY')?.contentUrl ?? '/privacy',
      label: (
        <>Я ознакомлен с{' '}
          <Link href="/privacy" target="_blank" className="text-primary hover:underline">
            Политикой конфиденциальности
          </Link>
        </>
      ),
    },
    {
      type: 'PD_CONSENT',
      mandatory: true,
      documentId: docsByType.get('PD_CONSENT')?.id,
      contentUrl: docsByType.get('PD_CONSENT')?.contentUrl ?? '/legal/pd-consent',
      label: (
        <>Я даю{' '}
          <Link href="/legal/pd-consent" target="_blank" className="text-primary hover:underline">
            согласие на обработку персональных данных
          </Link>
        </>
      ),
    },
    {
      type: 'AGE_DECLARATION',
      mandatory: true,
      documentId: docsByType.get('AGE_DECLARATION')?.id,
      label: <>Мне есть 18 лет, и я являюсь дееспособным лицом</>,
    },
    {
      type: 'MARKETING',
      mandatory: false,
      label: <>Согласен получать рассылку о новостях и предложениях (опционально)</>,
    },
  ]

  function setRow(row: CheckboxRow, checked: boolean) {
    const ids = new Set(value.acceptances)
    let ageDeclared = value.ageDeclared
    let marketingOptIn = value.marketingOptIn

    if (row.type === 'AGE_DECLARATION') {
      ageDeclared = checked
      if (row.documentId) {
        if (checked) ids.add(row.documentId)
        else ids.delete(row.documentId)
      }
    } else if (row.type === 'MARKETING') {
      marketingOptIn = checked
    } else if (row.documentId) {
      if (checked) ids.add(row.documentId)
      else ids.delete(row.documentId)
    }

    const acceptances = [...ids]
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

  return (
    <div className="space-y-2.5">
      {rows.map((row) => {
        const isChecked = (() => {
          if (row.type === 'AGE_DECLARATION') return value.ageDeclared
          if (row.type === 'MARKETING') return value.marketingOptIn
          if (row.documentId) return value.acceptances.includes(row.documentId)
          return false
        })()

        const id = `legal-checkbox-${row.type}`
        const disabled = !documents

        return (
          <label
            key={row.type}
            htmlFor={id}
            className="flex items-start gap-2.5 text-sm leading-relaxed text-text-secondary"
          >
            {/*
              Label association: the parent <label htmlFor={id}> wraps both this
              input and its visible text (row.label), satisfying both nesting and
              for/id ARIA association. The lint rule flags the input because it
              has no inline-text sibling, but the parent label provides the name.
            */}
            {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
            <input
              id={id}
              data-testid={`legal-checkbox-${row.type.toLowerCase()}`}
              type="checkbox"
              checked={isChecked}
              disabled={disabled}
              onChange={(e) => setRow(row, e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-interactive text-primary focus:ring-2 focus:ring-border-focus disabled:opacity-50"
            />
            <span>
              {row.label}
              {row.mandatory && <span className="ml-1 text-state-error" aria-hidden="true">*</span>}
            </span>
          </label>
        )
      })}
    </div>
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

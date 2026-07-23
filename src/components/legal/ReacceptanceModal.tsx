'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth'
import { legalApi, type LegalDocumentSummary } from '@/lib/api/legal'
import { extractError } from '@/app/auth/utils'

const TYPE_LABELS: Record<string, string> = {
  TERMS: 'Пользовательское соглашение',
  PRIVACY: 'Политика конфиденциальности',
  PD_CONSENT: 'Согласие на обработку ПДн',
  AGE_DECLARATION: 'Возрастное подтверждение (18+)',
  COOKIE_POLICY: 'Политика cookie',
  MASTER_TERMS: 'Условия для мастеров',
  REFUND_POLICY: 'Политика возврата',
}

/**
 * Re-acceptance modal — fires on first authenticated load when the user's
 * latest accepted versions are below the current. Closes the loop on
 * 152-ФЗ ст.9 obligation: when the operator publishes a new version of
 * any mandatory document, every existing user must re-accept before the
 * platform can continue to process their PD under the prior consent.
 *
 * Backend:
 *   - GET /api/v1/app/legal/required — returns Set<LegalDocumentType>
 *   - POST /api/v1/app/legal/acceptances — atomic record
 *
 * Mounted globally in Providers; only renders when authenticated AND
 * the required-set is non-empty.
 */
export function ReacceptanceModal() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userId = useAuthStore((s) => s.user?.id ?? null)
  // Gate on a live access token (not just the optimistic `isAuthenticated`) so we
  // don't probe an authed endpoint during the F5 bootstrap window before the
  // silent refresh restores the AT. The axios gate would make it wait anyway;
  // this just avoids the needless queued request + modal flicker.
  const hasToken = useAuthStore((s) => !!s.accessToken)

  const [open, setOpen] = useState(false)
  const [requiredTypes, setRequiredTypes] = useState<string[]>([])
  const [documents, setDocuments] = useState<LegalDocumentSummary[]>([])
  const [accepted, setAccepted] = useState<Set<string>>(new Set())
  const [submitting, setSubmitting] = useState(false)

  // Probe once per logged-in identity. Re-running on every store update would
  // hammer the endpoint; the answer rarely changes within a session because
  // the user has just accepted the docs we surface.
  const probedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!isAuthenticated || !userId || !hasToken) {
      probedFor.current = null
      return
    }
    if (probedFor.current === userId) return
    probedFor.current = userId

    legalApi.listRequired('ru').then(
      (types) => {
        if (!types || types.length === 0) return
        // Resolve current document IDs for the required types so the user can
        // accept them.
        legalApi.listCurrentDocuments('ru').then(
          (docs) => {
            const filtered = docs.filter((d) => types.includes(d.type))
            if (filtered.length === 0) return
            setRequiredTypes(types)
            setDocuments(filtered)
            setAccepted(new Set())
            setOpen(true)
          },
          () => {
            // Transient failure: clear the probe marker so a later effect run
            // (navigation / state change) retries — otherwise a 152-ФЗ
            // re-acceptance would be silently skipped for the whole session.
            probedFor.current = null
          },
        )
      },
      () => {
        probedFor.current = null // transient — allow a later retry (see above)
      },
    )
  }, [isAuthenticated, userId, hasToken])

  function toggle(docId: string, checked: boolean) {
    setAccepted((prev) => {
      const next = new Set(prev)
      if (checked) next.add(docId)
      else next.delete(docId)
      return next
    })
  }

  const allChecked = documents.length > 0 && documents.every((d) => accepted.has(d.id))

  async function onAccept() {
    if (!allChecked || submitting) return
    setSubmitting(true)
    try {
      await legalApi.recordAcceptances(documents.map((d) => d.id))
      toast.success('Спасибо! Условия обновлены.')
      setOpen(false)
      setRequiredTypes([])
      setDocuments([])
    } catch (err) {
      toast.error(extractError(err, 'Не удалось записать согласие'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!open || documents.length === 0) return null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Modal is non-dismissable: user MUST accept to continue. The
        // X-button in DialogContent is suppressed by passing
        // showCloseButton=false. Clicking outside is also ignored.
        if (!next) return
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-lg"
        // Block ESC and outside-click dismissal.
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <div className="space-y-4">
          <div>
            <DialogTitle className="text-xl font-semibold">
              Обновлены условия использования
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm text-text-secondary">
              Мы обновили {requiredTypes.length === 1 ? 'документ' : 'документы'} и просим
              вас подтвердить согласие, чтобы продолжить пользоваться сервисом
              (152-ФЗ ст.9).
            </DialogDescription>
          </div>

          <ul className="space-y-3">
            {documents.map((doc) => {
              const id = `reacceptance-${doc.id}`
              return (
                <li key={doc.id}>
                  <label
                    htmlFor={id}
                    className="flex items-start gap-3 rounded-xl border border-border-rest bg-surface-base p-3 cursor-pointer hover:border-border-focus"
                  >
                    {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
                    <input
                      id={id}
                      data-testid={`reacceptance-check-${doc.type.toLowerCase()}`}
                      type="checkbox"
                      checked={accepted.has(doc.id)}
                      onChange={(e) => toggle(doc.id, e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-interactive text-primary focus:ring-2 focus:ring-border-focus"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {TYPE_LABELS[doc.type] ?? doc.type}{' '}
                        <span className="text-xs text-text-muted">v{doc.version}</span>
                      </p>
                      <Link
                        href={doc.contentUrl}
                        target="_blank"
                        className="text-xs text-primary hover:underline"
                      >
                        Прочитать документ
                      </Link>
                    </div>
                  </label>
                </li>
              )
            })}
          </ul>

          <Button
            data-testid="reacceptance-submit"
            onClick={onAccept}
            disabled={!allChecked || submitting}
            className="w-full"
          >
            {submitting ? 'Сохраняем...' : 'Подтверждаю'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

'use client'

import Link from 'next/link'
import { useLegalInfo } from '@/hooks/useLegalInfo'

/**
 * Operator identity disclosure block (149-ФЗ ст.10 + 38-ФЗ ст.18).
 *
 * Renders on every page via the global footer. Pre-ООО when backend has
 * not yet been configured with `LEGAL_ENTITY_INN` / `LEGAL_ENTITY_OGRN` /
 * `LEGAL_ENTITY_ADDRESS`, displays a graceful fallback so the page
 * doesn't show empty rows.
 *
 * The legal-document index lives at `/legal` — link is rendered alongside
 * the identity block so users can review all current versions in one
 * place (Sprint 3 page).
 */
export function LegalFooter() {
  const info = useLegalInfo()
  const hasFullIdentity = info && info.entityInn && info.entityOgrn && info.entityAddress

  return (
    <div className="border-t border-border-interactive bg-surface-base">
      <div className="mx-auto max-w-6xl px-5 py-6 text-xs leading-relaxed text-text-muted sm:px-8">
        {hasFullIdentity ? (
          <div className="grid grid-cols-1 gap-y-1 sm:grid-cols-2 sm:gap-x-8">
            <div>
              <span className="font-medium text-foreground">{info.entityName}</span>
            </div>
            <div className="sm:text-right">
              <a
                href={`mailto:${info.supportEmail}`}
                className="transition-colors hover:text-primary"
              >
                {info.supportEmail}
              </a>
            </div>
            <div>ИНН {info.entityInn} · ОГРН {info.entityOgrn}</div>
            <div className="sm:text-right">{info.entityAddress}</div>
          </div>
        ) : (
          <div className="text-center sm:text-left">
            <span className="font-medium text-foreground">
              {info?.entityName || 'Qleex'}
            </span>
            <span className="ml-2 text-text-placeholder">
              Юридические реквизиты будут опубликованы после регистрации юрлица.
            </span>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:justify-start">
          <Link href="/legal" className="transition-colors hover:text-primary">
            Документы
          </Link>
          <Link href="/legal/terms" className="transition-colors hover:text-primary">
            Пользовательское соглашение
          </Link>
          <Link href="/legal/privacy" className="transition-colors hover:text-primary">
            Политика конфиденциальности
          </Link>
          <Link href="/legal/pd-consent" className="transition-colors hover:text-primary">
            Согласие на обработку ПДн
          </Link>
          <Link href="/legal/cookies" className="transition-colors hover:text-primary">
            Cookie
          </Link>
          <Link href="/legal/refunds" className="transition-colors hover:text-primary">
            Возврат и отмена
          </Link>
        </div>
      </div>
    </div>
  )
}

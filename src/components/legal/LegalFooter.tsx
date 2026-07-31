'use client'

import Link from 'next/link'
import { useLegalInfo } from '@/hooks/useLegalInfo'
import { ogrnLabel } from '@/lib/api/legal'

/**
 * Раскрытие сведений об операторе (149-ФЗ ст.10 ч.2, ЗоЗПП ст.9, 38-ФЗ ст.18).
 * Рендерится в подвале каждой страницы.
 *
 * Достаточный минимум для ИП — ФИО со статусом «ИП», ОГРНИП и ИНН: именно по ним
 * потребитель однозначно идентифицирует исполнителя и находит его в ЕГРИП.
 * Поэтому блок считается заполненным по наличию названия + ИНН + ОГРН, а адрес
 * необязателен (аудит 2026-07-31): у ИП это адрес места жительства, и раньше
 * требование адреса в `hasFullIdentity` роняло весь блок в заглушку, скрывая
 * уже опубликованные ИНН и ОГРНИП. Адрес отображается, если задан.
 *
 * Индекс документов — на `/legal`.
 */
export function LegalFooter() {
  const info = useLegalInfo()
  const hasIdentity = Boolean(info && info.entityName && info.entityInn && info.entityOgrn)

  return (
    <div className="border-t border-border-interactive bg-surface-base">
      <div className="mx-auto max-w-6xl px-5 py-6 text-xs leading-relaxed text-text-muted sm:px-8">
        {hasIdentity && info ? (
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
            <div>
              ИНН {info.entityInn} · {ogrnLabel(info.entityOgrn)} {info.entityOgrn}
            </div>
            {info.entityAddress && <div className="sm:text-right">{info.entityAddress}</div>}
            {info.entityRegistrar && (
              <div className="sm:col-span-2">Зарегистрирован: {info.entityRegistrar}</div>
            )}
          </div>
        ) : (
          <div className="text-center sm:text-left">
            <span className="font-medium text-foreground">
              {info?.entityName || 'Qleex'}
            </span>
            <span className="ml-2 text-text-placeholder">
              Реквизиты оператора временно недоступны.
            </span>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:justify-start">
          <Link href="/legal" className="transition-colors hover:text-primary">
            Документы
          </Link>
          <Link href="/terms" className="transition-colors hover:text-primary">
            Пользовательское соглашение
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-primary">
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

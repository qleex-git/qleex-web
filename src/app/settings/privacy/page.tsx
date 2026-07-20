'use client'

import Link from 'next/link'
import { ArrowLeft, Trash2, Download, Shield, FileText, Cookie } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { DataExportButton } from '@/components/shared/DataExportButton'
import { DeleteAccountDialog } from '@/components/shared/DeleteAccountDialog'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'
import { useConsent } from '@/hooks/useConsent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { Card } from '@/components/ui/card'

/**
 * Конфиденциальность и данные — 152-ФЗ / GDPR-style права субъекта данных.
 *
 * Содержит:
 *  - Скачивание полной выгрузки данных (DataExportButton, rate-limit 1/24ч)
 *  - Удаление аккаунта с 30-дневным grace period (DeleteAccountDialog)
 *  - Объяснение какие данные хранятся, политика retention, контакт DPO
 *
 * Линкуется из /profile (NavCard «Данные и удаление аккаунта»).
 */
export default function PrivacySettingsPage() {
  const auth = useRequireAuth()
  const { user, hydrated } = useAuthStore()
  const { functional, analytics, analyticsMode, marketing, globalState } = useConsent()
  const openPreferences = useConsentUiStore((s) => s.openPreferences)

  if (!hydrated) {
    return (
      <div data-testid="privacy-skeleton" className="mx-auto max-w-2xl px-5 pt-8 sm:px-8">
        <div className="h-8 w-64 rounded-lg motion-shimmer" />
        <div className="mt-6 h-32 w-full rounded-2xl motion-shimmer" />
        <div className="mt-3 h-32 w-full rounded-2xl motion-shimmer" />
      </div>
    )
  }
  if (!auth || !user) return null

  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-12 sm:px-8 lg:max-w-4xl">
      {/* Back link */}
      <Link
        href="/profile"
        className="-ml-2 inline-flex min-h-[var(--tap)] items-center gap-2 rounded-lg px-2 text-sm text-text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} />
        К профилю
      </Link>

      <header className="mt-4">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          Конфиденциальность и данные
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Управление персональными данными в соответствии с 152-ФЗ.
        </p>
      </header>

      {/* Pending-deletion warning if applicable */}
      <div className="mt-4">
        <PendingDeletionBanner user={user} />
      </div>

      {/* ═══ EXPORT ═══ */}
      <Card asChild variant="flat" className="mt-6 gap-0 p-5">
        <section data-testid="privacy-export-section">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
              <Download size={18} className="text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-foreground">
                Скачать мои данные
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                ZIP-архив со всеми вашими данными: профиль, бронирования, отзывы,
                платежи, аудит-лог. Доступен раз в сутки, ссылка живёт 24&nbsp;часа.
              </p>
              <div className="mt-3">
                <DataExportButton />
              </div>
            </div>
          </div>
        </section>
      </Card>

      {/* ═══ DELETION ═══ */}
      <Card asChild variant="flat" className="mt-3 gap-0 p-5">
        <section data-testid="privacy-delete-section">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-state-error/10">
              <Trash2 size={18} className="text-state-error" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-foreground">
                Удалить аккаунт
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Аккаунт переходит в режим soft-delete на 30&nbsp;дней — за это время
                можно восстановить вход. После — все персональные данные
                анонимизируются необратимо. Финансовая отчётность сохраняется по
                требованию НК&nbsp;РФ.
              </p>
              {user.status === 'ACTIVE' && (
                <div className="mt-3">
                  <DeleteAccountDialog
                    trigger={
                      <button
                        data-testid="settings-delete-account-trigger"
                        className="flex items-center gap-2 rounded-full border border-state-error/20 px-5 py-2.5 text-sm font-medium text-state-error transition-colors hover:bg-state-error/5"
                      >
                        <Trash2 size={16} />
                        Удалить аккаунт
                      </button>
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      </Card>

      {/* ═══ COOKIE / ANALYTICS PREFERENCES ═══ */}
      {/*
        Closes the third claim in /legal/cookies §3:
        "Изменить решение можно в любой момент через настройки профиля
        → «Конфиденциальность»". Re-opens the same ConsentBanner
        PreferencesView used at first-visit prompt — single source of
        truth for per-category toggles + analytics mode.
      */}
      <Card asChild variant="flat" className="mt-3 gap-0 p-5">
        <section data-testid="privacy-cookies-section">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
              <Cookie size={18} className="text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-foreground">
                Cookie и аналитика
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Управление согласием на категории cookie. Изменения вступают
                в силу сразу — аналитические и маркетинговые трекеры
                отключаются/включаются без перезагрузки страницы.
              </p>
              <dl
                data-testid="privacy-cookies-status"
                className="mt-3 grid grid-cols-2 gap-2 text-sm"
              >
                <dt className="text-text-muted">Необходимые</dt>
                <dd className="font-medium text-foreground">всегда вкл.</dd>

                <dt className="text-text-muted">Функциональные</dt>
                <dd className="font-medium text-foreground">
                  {globalState === 'NO_DECISION'
                    ? 'не выбрано'
                    : functional ? 'вкл.' : 'выкл.'}
                </dd>

                <dt className="text-text-muted">Статистика</dt>
                <dd className="font-medium text-foreground">
                  {globalState === 'NO_DECISION'
                    ? 'не выбрано'
                    : analytics
                      ? analyticsMode === 'FULL' ? 'полная' : 'сокращённая'
                      : 'выкл.'}
                </dd>

                <dt className="text-text-muted">Маркетинг</dt>
                <dd className="font-medium text-foreground">
                  {globalState === 'NO_DECISION'
                    ? 'не выбрано'
                    : marketing ? 'вкл.' : 'выкл.'}
                </dd>
              </dl>
              <div className="mt-4">
                <button
                  type="button"
                  data-testid="privacy-cookies-manage-btn"
                  onClick={openPreferences}
                  className="rounded-full border border-border-rest px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted"
                >
                  Изменить настройки
                </button>
              </div>
              <p className="mt-3 text-xs text-text-muted">
                Подробности — в&nbsp;
                <Link href="/legal/cookies" className="text-primary hover:underline">
                  политике cookie
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </Card>

      {/* ═══ POLICY DETAILS ═══ */}
      <Card asChild variant="flat" className="mt-3 gap-0 p-5">
        <section data-testid="privacy-policy-section">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
              <Shield size={18} className="text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-foreground">
                Какие данные мы храним
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm text-text-muted">
                <li>· Контакты: телефон / email (для входа и уведомлений)</li>
                <li>· История бронирований и платежей</li>
                <li>· Отзывы и рейтинги (публичные)</li>
                <li>· Технические логи (IP, user-agent) — 90&nbsp;дней</li>
                <li>· Аудит действий — до 3&nbsp;лет (требование 152-ФЗ)</li>
              </ul>
              <p className="mt-3 text-sm text-text-muted">
                Данные хранятся в&nbsp;РФ, передача&nbsp;— по&nbsp;HTTPS, доступ
                сотрудников Qleex&nbsp;— по&nbsp;принципу least-privilege и
                логируется.
              </p>
            </div>
          </div>
        </section>
      </Card>

      {/* ═══ DOCS / DPO ═══ */}
      <Card asChild variant="flat" className="mt-3 gap-0 p-5">
        <section>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
              <FileText size={18} className="text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-foreground">
                Документы и контакт DPO
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                <li>
                  <Link href="/legal/privacy" className="text-primary hover:underline">
                    Политика конфиденциальности
                  </Link>
                </li>
                <li>
                  <Link href="/legal/terms" className="text-primary hover:underline">
                    Пользовательское соглашение
                  </Link>
                </li>
                <li className="text-text-muted">
                  По&nbsp;вопросам персональных данных:&nbsp;
                  <a
                    href="mailto:privacy@qleex.com"
                    className="text-primary hover:underline"
                  >
                    privacy@qleex.com
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </Card>
    </div>
  )
}

'use client'

import Link from 'next/link'
import { ArrowLeft, Trash2, Download, Shield, FileText } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { DataExportButton } from '@/components/shared/DataExportButton'
import { DeleteAccountDialog } from '@/components/shared/DeleteAccountDialog'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'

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
        className="inline-flex items-center gap-2 text-[14px] text-text-muted hover:text-foreground transition-colors"
      >
        <ArrowLeft size={16} />
        К профилю
      </Link>

      <header className="mt-4">
        <h1 className="font-display text-[26px] font-semibold text-foreground">
          Конфиденциальность и данные
        </h1>
        <p className="mt-2 text-[14px] text-text-muted">
          Управление персональными данными в соответствии с 152-ФЗ.
        </p>
      </header>

      {/* Pending-deletion warning if applicable */}
      <div className="mt-4">
        <PendingDeletionBanner user={user} />
      </div>

      {/* ═══ EXPORT ═══ */}
      <section
        data-testid="privacy-export-section"
        className="mt-6 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
            <Download size={18} className="text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-[16px] font-semibold text-foreground">
              Скачать мои данные
            </h2>
            <p className="mt-1 text-[13px] text-text-muted">
              ZIP-архив со всеми вашими данными: профиль, бронирования, отзывы,
              платежи, аудит-лог. Доступен раз в сутки, ссылка живёт 24&nbsp;часа.
            </p>
            <div className="mt-3">
              <DataExportButton />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ DELETION ═══ */}
      <section
        data-testid="privacy-delete-section"
        className="mt-3 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-state-error/10">
            <Trash2 size={18} className="text-state-error" />
          </div>
          <div className="flex-1">
            <h2 className="text-[16px] font-semibold text-foreground">
              Удалить аккаунт
            </h2>
            <p className="mt-1 text-[13px] text-text-muted">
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
                      className="flex items-center gap-2 rounded-full border border-state-error/20 px-5 py-2.5 text-[14px] font-medium text-state-error transition-colors hover:bg-state-error/5"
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

      {/* ═══ POLICY DETAILS ═══ */}
      <section
        data-testid="privacy-policy-section"
        className="mt-3 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
            <Shield size={18} className="text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-[16px] font-semibold text-foreground">
              Какие данные мы храним
            </h2>
            <ul className="mt-2 space-y-1.5 text-[13px] text-text-muted">
              <li>· Контакты: телефон / email (для входа и уведомлений)</li>
              <li>· История бронирований и платежей</li>
              <li>· Отзывы и рейтинги (публичные)</li>
              <li>· Технические логи (IP, user-agent) — 90&nbsp;дней</li>
              <li>· Аудит действий — до 3&nbsp;лет (требование 152-ФЗ)</li>
            </ul>
            <p className="mt-3 text-[13px] text-text-muted">
              Данные хранятся в&nbsp;РФ, передача&nbsp;— по&nbsp;HTTPS, доступ
              сотрудников Qleex&nbsp;— по&nbsp;принципу least-privilege и
              логируется.
            </p>
          </div>
        </div>
      </section>

      {/* ═══ DOCS / DPO ═══ */}
      <section className="mt-3 rounded-2xl border border-border-rest bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
            <FileText size={18} className="text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-[16px] font-semibold text-foreground">
              Документы и контакт DPO
            </h2>
            <ul className="mt-2 space-y-1.5 text-[13px]">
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
    </div>
  )
}

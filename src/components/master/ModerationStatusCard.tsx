'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Clock, Circle, AlertCircle, Ban, Eye, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterProfile } from '@/types/api'
import { MODERATION_CATEGORY_LABELS } from './ModerationBanner'
import { MasterPublicPreview } from './MasterPublicPreview'

/**
 * Rich moderation status card for the dashboard — gives the master OPERATIONAL
 * CLARITY (timeline, ETA, what to do meanwhile, why it was rejected) instead of a
 * one-line banner. Marketplace-onboarding best practice for sellers awaiting
 * approval. APPROVED/undefined renders nothing.
 *
 * Note: while PENDING the public profile + QR 404, so we deliberately do NOT show
 * any "share your link" affordance — only the self-rendered preview.
 */
export function ModerationStatusCard({ profile }: { profile: MasterProfile }) {
  const status = profile.moderationStatus
  const [previewOpen, setPreviewOpen] = useState(false)

  if (!status || status === 'APPROVED') return null

  if (status === 'PENDING') {
    return (
      <div
        data-testid="moderation-status-pending"
        className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
            <Clock size={16} />
          </span>
          <h2 className="font-display text-[17px] font-semibold text-amber-900">Профиль на проверке</h2>
        </div>

        {/* Status timeline — Submitted → Under review → Live in catalog. */}
        <ol className="mt-4 space-y-3">
          <TimelineStep state="done" title="Профиль отправлен" />
          <TimelineStep state="active" title="Проверка модератором" sub="Обычно занимает до 1 рабочего дня" />
          <TimelineStep state="todo" title="Публикация в каталоге" sub="После одобрения вас увидят клиенты" />
        </ol>

        {/* What they can do meanwhile — operational, not motivational. */}
        <div className="mt-4 rounded-xl border border-amber-200/70 bg-white/70 p-3">
          <p className="text-[12px] font-semibold text-amber-900">Пока идёт проверка:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <MeanwhileLink href="/master/services" label="Проверить услуги и цены" />
            <MeanwhileLink href="/master/portfolio" label="Загрузить портфолио" />
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-rest bg-white px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
            >
              <Eye size={13} /> Как вас видят клиенты
              <ChevronDown size={12} className={cn('transition-transform', previewOpen && 'rotate-180')} />
            </button>
          </div>
          <p className="mt-2 text-[11px] text-amber-700/80">
            Ссылку и QR-код можно будет отправлять клиентам после публикации.
          </p>
          {previewOpen && (
            <div className="mt-3">
              <MasterPublicPreview profile={profile} />
            </div>
          )}
        </div>
      </div>
    )
  }

  if (status === 'REJECTED') {
    const categoryLabel = profile.moderationReasonCategory
      ? MODERATION_CATEGORY_LABELS[profile.moderationReasonCategory] ?? profile.moderationReasonCategory
      : null
    return (
      <div
        data-testid="moderation-status-rejected"
        className="rounded-2xl border border-state-error/30 bg-state-error/5 p-5"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-state-error/10 text-state-error">
            <AlertCircle size={16} />
          </span>
          <h2 className="font-display text-[17px] font-semibold text-state-error">Профиль отклонён</h2>
        </div>
        {categoryLabel && <p className="mt-2 text-sm text-foreground">Причина: {categoryLabel}</p>}
        {profile.moderationReasonNote && (
          <p className="mt-1 text-sm text-text-muted">{profile.moderationReasonNote}</p>
        )}
        <div className="mt-3 rounded-xl border border-state-error/20 bg-white/70 p-3">
          <p className="text-[12px] font-semibold text-foreground">Как пройти проверку:</p>
          <ul className="mt-1.5 space-y-1 text-[12px] text-foreground/70">
            <li>• Свои фото работ хорошего качества (без чужих/стоковых)</li>
            <li>• Без контактов и ссылок в описании</li>
            <li>• Понятные названия услуг и категории</li>
          </ul>
          <Link
            href="/master/profile"
            className="mt-3 inline-flex items-center rounded-xl bg-primary px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-primary/90"
          >
            Исправить профиль
          </Link>
          <p className="mt-2 text-[11px] text-text-muted">
            После сохранения профиль снова уйдёт на проверку.
          </p>
        </div>
      </div>
    )
  }

  // BLOCKED — terminal.
  const categoryLabel = profile.moderationReasonCategory
    ? MODERATION_CATEGORY_LABELS[profile.moderationReasonCategory] ?? profile.moderationReasonCategory
    : null
  return (
    <div data-testid="moderation-status-blocked" className="rounded-2xl border border-gray-300 bg-gray-100 p-5 flex gap-3">
      <Ban size={20} className="mt-0.5 shrink-0 text-gray-600" />
      <div className="space-y-1">
        <p className="font-semibold text-gray-800">Профиль заблокирован</p>
        {categoryLabel && <p className="text-sm text-foreground">Причина: {categoryLabel}</p>}
        {profile.moderationReasonNote && <p className="text-sm text-text-muted">{profile.moderationReasonNote}</p>}
        <p className="text-sm text-gray-600">
          Если вы считаете, что это ошибка, напишите в поддержку: hello@qleex.com
        </p>
      </div>
    </div>
  )
}

function TimelineStep({
  state,
  title,
  sub,
}: {
  state: 'done' | 'active' | 'todo'
  title: string
  sub?: string
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
          state === 'done' && 'bg-state-success text-white',
          state === 'active' && 'bg-amber-500 text-white',
          state === 'todo' && 'border border-border-rest bg-white text-foreground/30',
        )}
      >
        {state === 'done' ? <Check size={12} /> : state === 'active' ? <Clock size={12} /> : <Circle size={8} />}
      </span>
      <div>
        <p className={cn('text-[13px] font-medium', state === 'todo' ? 'text-foreground/50' : 'text-foreground')}>{title}</p>
        {sub && <p className="text-[12px] text-foreground/50">{sub}</p>}
      </div>
    </li>
  )
}

function MeanwhileLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-lg border border-border-rest bg-white px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
    >
      {label}
    </Link>
  )
}

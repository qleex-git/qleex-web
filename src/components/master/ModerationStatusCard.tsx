'use client'

import { useState } from 'react'
import { Check, Clock, Circle, Eye, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { MasterProfile } from '@/types/api'
import { MasterPublicPreview } from './MasterPublicPreview'

/**
 * Rich PENDING onboarding card for the dashboard — gives a master awaiting approval OPERATIONAL
 * CLARITY (timeline, ETA, what to do meanwhile, self-preview) instead of a one-line banner.
 * Marketplace-onboarding best practice for sellers awaiting approval.
 *
 * Scope: PENDING only. The two business-blocking states (REJECTED / BLOCKED) are handled globally by
 * {@link MasterModerationAlert} (mounted in the master layout, above every page), so this card returns
 * nothing for them — no duplicate. APPROVED / undefined also render nothing (profile live / mod off).
 *
 * Note: while PENDING the public profile + QR 404, so we deliberately do NOT show any "share your link"
 * affordance — only the self-rendered preview.
 */
export function ModerationStatusCard({ profile }: { profile: MasterProfile }) {
  const status = profile.moderationStatus
  const [previewOpen, setPreviewOpen] = useState(false)

  if (status !== 'PENDING') return null

  return (
    <div
      data-testid="moderation-status-pending"
      className="rounded-2xl border border-state-warning/30 bg-state-warning/10 p-5"
    >
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-state-warning/15 text-state-warning">
          <Clock size={16} />
        </span>
        <h2 className="font-display text-xl font-semibold text-state-warning">Профиль на проверке</h2>
      </div>

      {/* Status timeline — Submitted → Under review → Live in catalog. */}
      <ol className="mt-4 space-y-3">
        <TimelineStep state="done" title="Профиль отправлен" />
        <TimelineStep state="active" title="Проверка модератором" sub="Обычно занимает до 1 рабочего дня" />
        <TimelineStep state="todo" title="Публикация в каталоге" sub="После одобрения вас увидят клиенты" />
      </ol>

      {/* What they can do meanwhile — operational, not motivational. */}
      <div className="mt-4 rounded-xl border border-state-warning/25 bg-card/70 p-3">
        <p className="text-xs font-semibold text-foreground">Пока идёт проверка:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <MeanwhileLink href="/master/services" label="Проверить услуги и цены" />
          <MeanwhileLink href="/master/portfolio" label="Загрузить портфолио" />
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-rest bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            <Eye size={13} /> Как вас видят клиенты
            <ChevronDown size={12} className={cn('transition-transform', previewOpen && 'rotate-180')} />
          </button>
        </div>
        <p className="mt-2 text-xs text-foreground/60">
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
          state === 'done' && 'bg-state-success-solid text-white',
          state === 'active' && 'bg-state-warning-solid text-white',
          state === 'todo' && 'border border-border-rest bg-card text-foreground/30',
        )}
      >
        {state === 'done' ? <Check size={12} /> : state === 'active' ? <Clock size={12} /> : <Circle size={8} />}
      </span>
      <div>
        <p className={cn('text-sm font-medium', state === 'todo' ? 'text-foreground/50' : 'text-foreground')}>{title}</p>
        {sub && <p className="text-xs text-foreground/50">{sub}</p>}
      </div>
    </li>
  )
}

function MeanwhileLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-lg border border-border-rest bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-tinted"
    >
      {label}
    </Link>
  )
}

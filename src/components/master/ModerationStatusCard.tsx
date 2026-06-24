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

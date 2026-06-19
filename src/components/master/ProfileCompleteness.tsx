'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { ChevronDown, Check, Circle, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import type { MasterProfile } from '@/types/api'

interface ChecklistItem {
  key: string
  label: string
  done: boolean
  cta: string
  href: string
  hint: string
  /** Required items gate visibility/bookability; recommended ones strengthen the profile. */
  required: boolean
}

// Ordered required-first → the primary "next action" CTA always points at the
// most impactful missing step (services), matching the Booksy "bookable" framing.
function getItems(profile: MasterProfile): ChecklistItem[] {
  return [
    {
      key: 'services',
      label: 'Услуги',
      done: profile.services.length > 0,
      cta: 'Добавить услуги',
      href: '/master/services',
      hint: 'Добавьте услуги, чтобы клиенты могли записываться',
      required: true,
    },
    {
      key: 'schedule',
      label: 'Расписание',
      done: profile.schedule.length > 0,
      cta: 'Настроить расписание',
      href: '/master/schedule',
      hint: 'Укажите рабочие часы, чтобы открыть запись',
      required: true,
    },
    {
      key: 'address',
      label: 'Адрес',
      done: !!profile.address,
      cta: 'Указать адрес',
      href: '/master/profile',
      hint: 'Клиенты увидят, где вас найти, и смогут построить маршрут',
      required: true,
    },
    {
      key: 'bio',
      label: 'О себе',
      done: !!profile.bio,
      cta: 'Добавить описание',
      href: '/master/profile',
      hint: 'Расскажите о себе — это повысит доверие клиентов',
      required: false,
    },
    {
      key: 'portfolio',
      label: 'Портфолио',
      done: profile.portfolio.length > 0,
      cta: 'Добавить фото',
      href: '/master/portfolio',
      hint: 'Добавьте фото работ — так вам будут доверять больше',
      required: false,
    },
    {
      key: 'avatar',
      label: 'Фото профиля',
      done: !!profile.avatarUrl,
      cta: 'Загрузить фото',
      href: '/master/profile',
      hint: 'Загрузите фото профиля — клиенты увидят вас в каталоге',
      required: false,
    },
  ]
}

function getMilestone(completeness: number): string {
  if (completeness < 40) return 'Профиль почти пустой'
  if (completeness < 80) return 'Профиль выглядит неплохо'
  return 'Почти готово!'
}

function getProgressColor(completeness: number): string {
  if (completeness < 80) return 'bg-primary'
  return 'bg-gradient-to-r from-primary to-accent'
}

/**
 * Go-live readiness — the HARD requirements for a master to be useful to clients
 * (services + schedule + address). Distinct from the backend strength % (which
 * excludes street address). A master can be 100% "strong" yet not go-live-ready.
 */
export function isGoLiveReady(profile: MasterProfile): boolean {
  return (profile.services?.length ?? 0) > 0 && (profile.schedule?.length ?? 0) > 0 && !!profile.address
}

interface ProfileCompletenessProps {
  completeness: number
  profile: MasterProfile
  source?: 'dashboard' | 'profile' | 'promote'
}

export function ProfileCompleteness({ completeness, profile, source }: ProfileCompletenessProps) {
  const [expanded, setExpanded] = useState(false)
  const viewedRef = useRef(false)

  useEffect(() => {
    if (!viewedRef.current) {
      viewedRef.current = true
      track('onboarding_checklist_viewed', { source, completeness })
    }
  }, [source, completeness])

  const items = getItems(profile)
  const nextAction = items.find((i) => !i.done)
  const requiredItems = items.filter((i) => i.required)
  const recommendedItems = items.filter((i) => !i.required)
  const requiredDone = requiredItems.filter((i) => i.done).length
  const goLiveReady = isGoLiveReady(profile)
  const stepsLeft = requiredItems.length - requiredDone

  // Stay visible until the master is BOTH strong (100%) AND go-live-ready — so a
  // 100%-but-no-address master is still guided to finish (the % excludes address).
  if (completeness >= 100 && goLiveReady) return null

  // Headline names the outcome: setup-first while not bookable, strength after.
  const headline = !goLiveReady
    ? stepsLeft === 1
      ? 'Остался 1 шаг до приёма записей'
      : `Осталось ${stepsLeft} ${stepsLeft < 5 ? 'шага' : 'шагов'} до приёма записей`
    : getMilestone(completeness)

  const trackClick = (step: string) => {
    track('completeness_item_clicked', { source, step, completeness })
    track('onboarding_step_clicked', { source, step, completeness })
  }

  return (
    <div data-testid="profile-completeness" className="rounded-2xl border border-rest bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{headline}</p>
        <span className="text-xs font-medium text-foreground/50">{completeness}%</span>
      </div>

      <div className="h-2 rounded-full bg-[var(--color-border-rest)] overflow-hidden">
        <div
          data-testid="completeness-bar"
          className={cn('h-full rounded-full transition-all', getProgressColor(completeness))}
          style={{ width: `${completeness}%` }}
        />
      </div>

      {/* Money-framed nudge — ties profile completion to the outcome that matters (bookings). */}
      <p className="text-[11px] font-medium text-primary">
        Полный профиль заметнее в каталоге — это до 30% больше записей
      </p>

      {/* Required steps — always visible, the path to becoming bookable. */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground/40">
          Чтобы клиенты могли записаться · {requiredDone}/{requiredItems.length}
        </p>
        {requiredItems.map((item) => (
          <ChecklistRow key={item.key} item={item} onClick={() => trackClick(item.key)} />
        ))}
      </div>

      {nextAction && (
        <div className="space-y-1.5 pt-1">
          <p className="text-xs text-foreground/50">{nextAction.hint}</p>
          <Link href={nextAction.href} onClick={() => trackClick(nextAction.key)}>
            <Button size="sm" variant="outline" className="rounded-xl text-xs" data-testid="completeness-cta">
              {nextAction.cta}
            </Button>
          </Link>
        </div>
      )}

      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-xs text-foreground/50 hover:text-foreground transition-colors"
        data-testid="completeness-toggle"
      >
        <ChevronDown size={12} className={cn('transition-transform', expanded && 'rotate-180')} />
        {expanded ? 'Скрыть рекомендации' : 'Усилить профиль'}
      </button>

      {expanded && (
        <div data-testid="completeness-checklist" className="space-y-1.5">
          {recommendedItems.map((item) => (
            <ChecklistRow key={item.key} item={item} onClick={() => trackClick(item.key)} />
          ))}
        </div>
      )}
    </div>
  )
}

/** One checklist row: done → struck-through; not done → deep-link "Заполнить →". */
function ChecklistRow({ item, onClick }: { item: ChecklistItem; onClick: () => void }) {
  if (item.done) {
    return (
      <div className="flex items-center gap-2 text-xs">
        <Check size={14} className="shrink-0 text-state-success" />
        <span className="text-foreground/50 line-through">{item.label}</span>
      </div>
    )
  }
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className="group flex items-center gap-2 rounded-lg px-1 py-1 text-xs transition-colors hover:bg-surface-tinted"
    >
      <Circle size={14} className="shrink-0 text-foreground/30" />
      <span className="text-foreground">{item.label}</span>
      <span className="ml-auto inline-flex items-center gap-0.5 font-medium text-primary">
        Заполнить <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}

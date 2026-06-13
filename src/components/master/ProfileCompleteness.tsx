'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { ChevronDown, Check, X } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import type { MasterProfile } from '@/types/api'

interface MissingItem {
  key: string
  label: string
  done: boolean
  cta: string
  href: string
  hint: string
}

function getMissingItems(profile: MasterProfile): MissingItem[] {
  return [
    {
      key: 'services',
      label: 'Услуги',
      done: profile.services.length > 0,
      cta: 'Добавить услуги',
      href: '/master/services',
      hint: 'Добавьте услуги, чтобы клиенты могли записываться',
    },
    {
      key: 'schedule',
      label: 'Расписание',
      done: profile.schedule.length > 0,
      cta: 'Настроить расписание',
      href: '/master/schedule',
      hint: 'Укажите рабочие часы, чтобы открыть запись',
    },
    {
      key: 'bio',
      label: 'О себе',
      done: !!profile.bio,
      cta: 'Добавить описание',
      href: '/master/profile',
      hint: 'Расскажите о себе — это повысит доверие клиентов',
    },
    {
      key: 'portfolio',
      label: 'Портфолио',
      done: profile.portfolio.length > 0,
      cta: 'Добавить фото',
      href: '/master/portfolio',
      hint: 'Добавьте фото работ — так вам будут доверять больше',
    },
    {
      key: 'avatar',
      label: 'Фото профиля',
      done: !!profile.avatarUrl,
      cta: 'Загрузить фото',
      href: '/master/profile',
      hint: 'Загрузите фото профиля — клиенты увидят вас в каталоге',
    },
  ]
}

function getMilestone(completeness: number): string {
  if (completeness < 40) return 'Профиль почти пустой'
  if (completeness < 80) return 'Профиль выглядит неплохо'
  return 'Почти готово!'
}

function getProgressColor(completeness: number): string {
  if (completeness < 40) return 'bg-primary'
  if (completeness < 80) return 'bg-primary'
  return 'bg-gradient-to-r from-primary to-accent'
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

  if (completeness >= 100) return null

  const items = getMissingItems(profile)
  const nextAction = items.find(i => !i.done)

  return (
    <div data-testid="profile-completeness" className="rounded-2xl border border-rest bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{getMilestone(completeness)}</p>
        <span className="text-xs text-foreground/50">{completeness}%</span>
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

      {nextAction && (
        <div className="space-y-2">
          <p className="text-xs text-foreground/50">{nextAction.hint}</p>
          <Link
            href={nextAction.href}
            onClick={() => {
              // Plan-canonical event name + the original (kept for funnel continuity).
              track('completeness_item_clicked', { source, step: nextAction.key, completeness })
              track('onboarding_step_clicked', { source, step: nextAction.key, completeness })
            }}
          >
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl text-xs"
              data-testid="completeness-cta"
            >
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
        {expanded ? 'Скрыть чеклист' : 'Показать чеклист'}
      </button>

      {expanded && (
        <div data-testid="completeness-checklist" className="space-y-1.5">
          {items.map(item => (
            <div key={item.key} className="flex items-center gap-2 text-xs">
              {item.done ? (
                <Check size={12} className="text-primary shrink-0" />
              ) : (
                <X size={12} className="text-foreground/50 shrink-0" />
              )}
              <span className={cn(item.done ? 'text-foreground/50 line-through' : 'text-foreground')}>{item.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

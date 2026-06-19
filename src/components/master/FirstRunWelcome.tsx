'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Sparkles, X, Scissors, CalendarClock, MapPin, ArrowRight } from 'lucide-react'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import type { MasterProfile } from '@/types/api'

const STORAGE_PREFIX = 'master:first-run:v1:'

interface Tip {
  key: string
  label: string
  href: string
  icon: typeof Scissors
  done: boolean
}

/**
 * One-time welcome card for a master's first dashboard visit (speed-to-value
 * onboarding pattern). Shows the essential setup steps as deep-link buttons so
 * the master can jump straight into each tab. Dismissible; never reappears once
 * dismissed (localStorage) or once every essential is done. SSR-safe: hidden on
 * the first render to match server output, then revealed post-mount (same pattern
 * as useOnboardingCelebration).
 */
export function FirstRunWelcome({
  userId,
  profile,
}: {
  userId: string | undefined
  profile: MasterProfile
}) {
  const [visible, setVisible] = useState(false)

  /* eslint-disable react-hooks/set-state-in-effect -- SSR-safe reveal: server
     renders nothing, the client flips to the localStorage-derived value after
     mount so the first render matches the server exactly (no hydration flash). */
  useEffect(() => {
    if (!userId) return
    setVisible(!localStorage.getItem(`${STORAGE_PREFIX}${userId}`))
  }, [userId])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (visible) track('master_first_run_shown', {})
  }, [visible])

  const tips: Tip[] = [
    { key: 'services', label: 'Добавьте услуги', href: '/master/services', icon: Scissors, done: (profile.services?.length ?? 0) > 0 },
    { key: 'schedule', label: 'Настройте расписание', href: '/master/schedule', icon: CalendarClock, done: (profile.schedule?.length ?? 0) > 0 },
    { key: 'address', label: 'Подтвердите адрес', href: '/master/profile', icon: MapPin, done: !!profile.address },
  ]
  const pending = tips.filter((t) => !t.done)

  if (!visible || pending.length === 0) return null

  function dismiss() {
    if (userId) localStorage.setItem(`${STORAGE_PREFIX}${userId}`, '1')
    setVisible(false)
    track('master_first_run_dismissed', {})
  }

  return (
    <div
      data-testid="master-first-run"
      className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5 p-5"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Скрыть подсказку"
        className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-lg text-foreground/40 transition-colors hover:bg-white/60 hover:text-foreground"
      >
        <X size={16} />
      </button>

      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles size={16} />
        </span>
        <h2 className="font-display text-[17px] font-semibold text-foreground">Добро пожаловать в Qleex!</h2>
      </div>
      <p className="mt-1.5 text-[13px] text-foreground/60">
        Заполните профиль за пару минут — и клиенты смогут записываться к вам.
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {pending.map((t) => {
          const Icon = t.icon
          return (
            <Link
              key={t.key}
              href={t.href}
              onClick={() => track('master_first_run_tip_clicked', { step: t.key })}
              className={cn(
                'group flex items-center gap-2 rounded-xl border border-border-rest bg-white px-3 py-2.5 text-[13px] font-medium text-foreground',
                'transition-colors hover:border-primary/40 hover:bg-primary/4',
              )}
            >
              <Icon size={16} className="shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate">{t.label}</span>
              <ArrowRight size={14} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
            </Link>
          )
        })}
      </div>
    </div>
  )
}

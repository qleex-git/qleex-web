'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Sparkles, Check, Circle, ArrowRight, ChevronDown, Rocket, MapPin, Store, User, CheckCircle2 } from 'lucide-react'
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
  /** Required items gate bookability; optional ones strengthen the profile (the last 10%). */
  required: boolean
}

function getItems(profile: MasterProfile): ChecklistItem[] {
  return [
    { key: 'services', label: 'Услуги', done: (profile.services?.length ?? 0) > 0, cta: 'Добавить услуги', href: '/master/services', hint: 'Добавьте услуги, чтобы клиенты могли записываться', required: true },
    { key: 'schedule', label: 'Расписание', done: (profile.schedule?.length ?? 0) > 0, cta: 'Настроить расписание', href: '/master/schedule', hint: 'Укажите рабочие часы, чтобы открыть запись', required: true },
    { key: 'address', label: 'Адрес', done: !!profile.address || (profile.serviceRadiusKm ?? 0) > 0, cta: 'Указать адрес', href: '/master/profile', hint: 'Укажите адрес — или зону выезда, если работаете на выезде', required: true },
    { key: 'bio', label: 'О себе', done: !!profile.bio, cta: 'Добавить описание', href: '/master/profile', hint: 'Расскажите о себе — это повысит доверие клиентов', required: false },
    { key: 'portfolio', label: 'Портфолио', done: (profile.portfolio?.length ?? 0) > 0, cta: 'Добавить фото', href: '/master/portfolio', hint: 'Добавьте фото работ — так вам будут доверять больше', required: false },
    { key: 'avatar', label: 'Фото профиля', done: !!profile.avatarUrl, cta: 'Загрузить фото', href: '/master/profile', hint: 'Загрузите фото профиля — клиенты увидят вас в каталоге', required: false },
  ]
}

/**
 * Go-live readiness — the HARD requirements for a master to take bookings (services + schedule +
 * address). The strength % weights these at ~90% (see backend calculateCompleteness), so a go-live-ready
 * master is at 90% and the last 10% is the optional "strengthen" work.
 */
export function isGoLiveReady(profile: MasterProfile): boolean {
  // Location is satisfied by a fixed address OR a service radius (at-home / выезд masters).
  const hasLocation = !!profile.address || (profile.serviceRadiusKm ?? 0) > 0
  return (profile.services?.length ?? 0) > 0 && (profile.schedule?.length ?? 0) > 0 && hasLocation
}

function getMilestone(completeness: number): string {
  if (completeness < 40) return 'Заполните профиль'
  if (completeness < 90) return 'Профиль выглядит неплохо'
  return 'Почти готово!'
}

function getProgressColor(completeness: number): string {
  return completeness < 90 ? 'bg-primary' : 'bg-gradient-to-r from-primary to-accent'
}

interface ProfileSetupCardProps {
  /** The master's own profile, or null/undefined when they haven't created one yet (the first-step state). */
  profile: MasterProfile | null | undefined
  source?: 'dashboard' | 'profile' | 'promote'
}

/**
 * The single onboarding/setup card — merges the old "Добро пожаловать" welcome and the
 * "Осталось N шагов" completeness card into one. Three states:
 *   1. No profile  → the FIRST step: create a profile (city + individual/salon), CTA into the wizard.
 *   2. In progress → warm header + progress bar + required checklist + collapsible "Усилить профиль".
 *   3. Done (100% AND go-live-ready) → renders nothing.
 * Non-dismissible by design: setup guidance shouldn't be hideable; it self-retires at 100%.
 */
export function ProfileSetupCard({ profile, source }: ProfileSetupCardProps) {
  const [expanded, setExpanded] = useState(false)
  const viewedRef = useRef(false)

  const completeness = profile?.profileCompleteness ?? 0
  useEffect(() => {
    if (!viewedRef.current) {
      viewedRef.current = true
      track('profile_setup_viewed', { source, completeness, hasProfile: !!profile })
    }
  }, [source, completeness, profile])

  // ── State 1: no profile yet → the very first step. ──
  if (!profile) {
    return (
      <div
        data-testid="profile-setup-create"
        className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5 p-5"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles size={16} />
          </span>
          <h2 className="font-display text-[17px] font-semibold text-foreground">Создайте профиль за пару минут</h2>
        </div>
        <p className="mt-1.5 text-[13px] text-foreground/60">
          Шаг 1 — выберите город и тип. Дальше добавим услуги и расписание, и мы отправим профиль на проверку.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <span className="flex items-center gap-2 rounded-xl border border-border-rest bg-white px-3 py-2.5 text-[13px] font-medium text-foreground">
            <User size={16} className="shrink-0 text-primary" /> Индивидуальный мастер
          </span>
          <span className="flex items-center gap-2 rounded-xl border border-border-rest bg-white px-3 py-2.5 text-[13px] font-medium text-foreground">
            <Store size={16} className="shrink-0 text-primary" /> Салон
          </span>
        </div>

        <Link
          href="/master/onboarding"
          onClick={() => track('profile_setup_create_clicked', { source })}
          data-testid="profile-setup-create-cta"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-primary/90"
        >
          <MapPin size={15} /> Создать профиль
        </Link>
      </div>
    )
  }

  const goLiveReady = isGoLiveReady(profile)
  // Stay until BOTH strong (100%) AND go-live-ready (covers a 100%-but-no-address edge).
  if (completeness >= 100 && goLiveReady) return null

  const items = getItems(profile)
  const requiredItems = items.filter((i) => i.required)
  const recommendedItems = items.filter((i) => !i.required)
  const requiredDone = requiredItems.filter((i) => i.done).length
  const stepsLeft = requiredItems.length - requiredDone
  const nextAction = items.find((i) => !i.done)
  // Once the required set is complete the backend auto-submits the profile to review (DRAFT → PENDING).
  const submitted = profile.moderationStatus === 'PENDING'
  const allOptionalDone = recommendedItems.every((i) => i.done)

  // Headline names where they are in the journey: fill → review → strengthen.
  const headline = !goLiveReady
    ? stepsLeft === 1
      ? 'Остался 1 шаг до публикации'
      : `Осталось ${stepsLeft} ${stepsLeft < 5 ? 'шага' : 'шагов'} до публикации`
    : submitted
      ? 'Профиль на проверке'
      : getMilestone(completeness)

  const trackClick = (step: string) => track('profile_setup_step_clicked', { source, step, completeness })

  return (
    <div
      data-testid="profile-setup"
      className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5 p-5 space-y-3"
    >
      {/* Warm header (absorbed from the welcome card). */}
      <div className="flex items-center gap-2">
        <span className={cn('flex size-8 items-center justify-center rounded-lg', submitted ? 'bg-state-success/10 text-state-success' : 'bg-primary/10 text-primary')}>
          {submitted ? <CheckCircle2 size={16} /> : <Rocket size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[16px] font-semibold text-foreground">{headline}</h2>
        </div>
        <span className="shrink-0 text-[13px] font-semibold text-foreground/50">{completeness}%</span>
      </div>

      <div className="h-2 rounded-full bg-white/70 overflow-hidden">
        <div
          data-testid="completeness-bar"
          className={cn('h-full rounded-full transition-all', getProgressColor(completeness))}
          style={{ width: `${completeness}%` }}
        />
      </div>

      {/* Journey copy: fill → review → publish. The submitted state is a green confirmation so the
          master clearly understands the profile is now on its way to the catalog. */}
      {submitted ? (
        <p className="flex items-start gap-1.5 text-[12px] font-medium text-state-success">
          <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
          Профиль отправлен на проверку — опубликуем после одобрения, обычно за 1 рабочий день. Пока усильте профиль ниже, чтобы получать больше записей.
        </p>
      ) : (
        <p className="text-[12px] font-medium text-primary">
          {goLiveReady
            ? 'Полный профиль заметнее в каталоге — это до 30% больше записей'
            : 'Заполните обязательное — мы проверим профиль и опубликуем его в каталоге, обычно за 1 рабочий день'}
        </p>
      )}

      {/* Required steps — the path to becoming bookable + reviewed. */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground/40">
          Обязательно для публикации · {requiredDone}/{requiredItems.length}
        </p>
        {requiredItems.map((item) => (
          <ChecklistRow key={item.key} item={item} onClick={() => trackClick(item.key)} />
        ))}
      </div>

      {nextAction && (
        <div className="space-y-1.5 pt-1">
          <p className="text-xs text-foreground/60">{nextAction.hint}</p>
          <Link
            href={nextAction.href}
            onClick={() => trackClick(nextAction.key)}
            data-testid="profile-setup-cta"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-primary/90"
          >
            {nextAction.cta} <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {/* Optional "strengthen" — the last 10%; hidden entirely once every optional item is done
          (showing a toggle that expands an all-struck-through list is pointless). */}
      {!allOptionalDone && (
        <>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            data-testid="profile-setup-toggle"
            className="flex items-center gap-1 text-xs font-medium text-foreground/60 hover:text-foreground transition-colors"
          >
            <ChevronDown size={13} className={cn('transition-transform', expanded && 'rotate-180')} />
            Усилить профиль · +{recommendedItems.filter((i) => !i.done).length}
          </button>

          {expanded && (
            <div data-testid="profile-setup-optional" className="space-y-1.5">
              {recommendedItems.filter((i) => !i.done).map((item) => (
                <ChecklistRow key={item.key} item={item} onClick={() => trackClick(item.key)} />
              ))}
            </div>
          )}
        </>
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
      className="group flex items-center gap-2 rounded-lg px-1 py-1 text-xs transition-colors hover:bg-white/50"
    >
      <Circle size={14} className="shrink-0 text-foreground/30" />
      <span className="text-foreground">{item.label}</span>
      <span className="ml-auto inline-flex items-center gap-0.5 font-medium text-primary">
        Заполнить <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}

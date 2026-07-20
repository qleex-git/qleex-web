'use client'

import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'

/* ── Quick Actions ──────────────────────────────────────────────────── */

interface QuickAction {
  label: string
  href: string
  icon: React.ReactNode
  requiresPayments?: boolean
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: 'Отменить / перенести',
    href: '/bookings',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    label: 'Проблема с оплатой',
    href: '/tickets/new?subject=payment',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    ),
    requiresPayments: true,
  },
  {
    label: 'Доступ к аккаунту',
    href: '/tickets/new?subject=account',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    label: 'Сообщить о проблеме',
    href: '/tickets/new?subject=safety',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
]

/* ── Topic Cards ────────────────────────────────────────────────────── */

interface Topic {
  title: string
  description: string
  href: string
  gradient: string
  icon: React.ReactNode
  requiresPayments?: boolean
}

const TOPICS: Topic[] = [
  {
    title: 'Запись и бронирование',
    description: 'Как записаться, отменить или перенести визит к мастеру.',
    href: '/help-center',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-violet-rgb), 0.06) 0%, rgba(var(--raw-violet-glow-rgb), 0.04) 100%)',
    icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>,
  },
  {
    title: 'Оплата и возвраты',
    description: 'Депозит, полная оплата, возврат средств, подарочные сертификаты.',
    href: '/help-center',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-gold-rgb), 0.06) 0%, rgba(var(--raw-gold-rgb), 0.02) 100%)',
    icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>,
    requiresPayments: true,
  },
  {
    title: 'Аккаунт и профиль',
    description: 'Вход, настройки, привязка Telegram, удаление аккаунта.',
    href: '/help-center',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-violet-glow-rgb), 0.06) 0%, rgba(var(--raw-violet-rgb), 0.03) 100%)',
    icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  },
  {
    title: 'Безопасность и данные',
    description: 'Защита данных, приватность, управление согласиями.',
    href: '/help-center',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-violet-rgb), 0.04) 0%, rgba(var(--raw-gold-rgb), 0.04) 100%)',
    icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
  },
]

/* ── Page ────────────────────────────────────────────────────────────── */

export function HelpPage() {
  const paymentsOn = showPaymentProcessingUi()
  const quickActions = QUICK_ACTIONS.filter(a => paymentsOn || !a.requiresPayments)
  const topics = TOPICS.filter(t => paymentsOn || !t.requiresPayments)

  return (
    <div className="relative min-h-dvh text-foreground">
      {/* Full-page background */}
      <div className="pointer-events-none fixed inset-0 -z-20" style={{ background: [
        'radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%)',
        'radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.06) 0%, transparent 50%)',
        'radial-gradient(ellipse 140% 60% at 50% 0%, rgba(var(--raw-violet-glow-rgb), 0.10) 0%, transparent 50%)',
        'radial-gradient(ellipse 80% 50% at 70% 100%, rgba(var(--raw-violet-rgb), 0.04) 0%, transparent 50%)',
        'linear-gradient(180deg, var(--wash-1) 0%, var(--wash-2) 15%, var(--wash-3) 30%, var(--q-surface-base) 55%, var(--q-surface-base) 100%)',
      ].join(', ') }} />
      <div className="pointer-events-none fixed -left-32 -top-32 -z-10 h-96 w-96 rounded-full opacity-20 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-violet) 0%, transparent 70%)' }} />
      <div className="pointer-events-none fixed -right-24 top-16 -z-10 h-80 w-80 rounded-full opacity-15 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-gold) 0%, transparent 70%)' }} />

      {/* Hero */}
      <section className="relative overflow-hidden pb-12 pt-24 sm:pb-16 sm:pt-32">

        <div className="relative mx-auto max-w-4xl px-5 text-center sm:px-8">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Как мы можем{' '}
            <GradientText>помочь?</GradientText>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
            Найдите ответ в справочнике или напишите в поддержку — мы ответим в течение 24 часов.
          </p>
        </div>
      </section>

      {/* Quick Actions — glass cards */}
      <section className="mx-auto max-w-4xl px-5 pb-12 sm:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className="group flex flex-col items-center gap-2.5 rounded-2xl border border-white/60 bg-white/75 p-5 text-center shadow-sm backdrop-blur-sm transition-all hover:border-primary/30 hover:shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.12)]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 text-primary transition-colors group-hover:from-primary/20 group-hover:to-primary/10">
                {action.icon}
              </div>
              <span className="text-xs font-medium text-text-secondary group-hover:text-primary">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Topics — with subtle gradient fills */}
      <section className="mx-auto max-w-4xl px-5 pb-12 sm:px-8">
        <h2 className="mb-6 text-lg font-bold">Популярные темы</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {topics.map((topic) => (
            <Link
              key={topic.title}
              href={topic.href}
              className="group relative overflow-hidden rounded-2xl border border-border-rest bg-card p-5 transition sm:p-6-all hover:border-primary/30 hover:shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.10)]"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100"
                style={{ background: topic.gradient }}
              />
              <div className="relative">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 text-primary">
                  {topic.icon}
                </div>
                <h3 className="text-base font-semibold group-hover:text-primary">{topic.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{topic.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Full FAQ link — gold accent */}
      <section className="mx-auto max-w-4xl px-5 pb-12 sm:px-8">
        <Link
          href="/help-center"
          className="group flex items-center justify-between rounded-2xl border border-border-rest bg-card p-5 transition sm:p-6-all hover:border-primary/30 hover:shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.10)]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[rgba(var(--raw-gold-rgb),0.12)] to-[rgba(var(--raw-gold-rgb),0.04)]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--raw-gold)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold group-hover:text-primary">Справочный центр</h3>
              <p className="mt-0.5 text-sm text-text-secondary">Все вопросы и ответы в одном месте</p>
            </div>
          </div>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="shrink-0 text-text-muted transition-transform group-hover:translate-x-1 group-hover:text-primary">
            <path d="M7 4l6 6-6 6" />
          </svg>
        </Link>
      </section>

      {/* CTA — full-width gradient section (homepage style) */}
      <section
        className="py-16 text-center sm:py-24"
        style={{
          background: [
            'radial-gradient(ellipse 70% 60% at 20% 60%, rgba(var(--raw-violet-rgb), 0.12) 0%, transparent 60%)',
            'radial-gradient(ellipse 50% 50% at 80% 60%, rgba(var(--raw-gold-rgb), 0.08) 0%, transparent 50%)',
            'linear-gradient(180deg, var(--q-surface-base) 0%, var(--wash-tint) 15%, var(--wash-1) 35%, var(--wash-3) 65%, var(--wash-4) 85%, var(--q-surface-base) 100%)',
          ].join(', '),
        }}
      >
        <div className="mx-auto max-w-2xl px-5 sm:px-8">
          <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl lg:text-4xl">
            Не нашли ответ?
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-text-secondary sm:text-base">
            Создайте обращение — мы разберёмся и ответим
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/tickets"
              className="rounded-full bg-foreground px-8 py-3.5 text-sm font-bold text-background transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
            >
              Написать в поддержку
            </Link>
            <a
              href="mailto:hello@qleex.com"
              className="rounded-full border border-border-rest bg-card px-8 py-3.5 text-sm font-bold text-foreground transition-colors hover:border-border-focus hover:bg-surface-tinted"
            >
              hello@qleex.com
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}

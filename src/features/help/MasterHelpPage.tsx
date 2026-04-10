'use client'

import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'

/* ── Quick Actions ──────────────────────────────────────────────────── */

const QUICK_ACTIONS = [
  {
    label: 'Настроить расписание',
    href: '/master/schedule',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    label: 'Вопрос по выплате',
    href: '/master/tickets/new?subject=payout',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    ),
  },
  {
    label: 'Изменить услуги',
    href: '/master/services',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
      </svg>
    ),
  },
  {
    label: 'Проблема с записью',
    href: '/master/tickets/new?subject=booking',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    ),
  },
]

/* ── Topic Cards ────────────────────────────────────────────────────── */

const TOPICS = [
  {
    title: 'Расписание и исключения',
    description: 'Рабочие часы, выходные, отпуск, исключения по дням.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    title: 'Клиенты и записи',
    description: 'Подтверждение, отмена, неявка, переназначение мастера.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
      </svg>
    ),
  },
  {
    title: 'Платежи и выводы',
    description: 'Комиссия, депозит, возвраты, вывод средств, отчёты.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    ),
  },
  {
    title: 'Подписка и тарифы',
    description: 'FREE vs PREMIUM, возможности, оплата подписки.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
]

/* ── Page ────────────────────────────────────────────────────────────── */

export function MasterHelpPage() {
  return (
    <div className="min-h-screen bg-surface-base text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden pb-10 pt-24 sm:pb-14 sm:pt-32">
        <div
          className="absolute inset-0 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
        />
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Помощь{' '}
            <GradientText>мастерам</GradientText>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base text-text-secondary sm:text-lg">
            Ответы на вопросы о работе с платформой, расписании, оплатах и клиентах.
          </p>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="mx-auto max-w-3xl px-5 pb-10 sm:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-border-rest bg-white p-4 text-center transition-colors hover:border-primary/30"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-footer text-primary transition-colors group-hover:bg-primary/10">
                {action.icon}
              </div>
              <span className="text-xs font-medium text-text-secondary group-hover:text-primary">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Topics */}
      <section className="mx-auto max-w-3xl px-5 pb-10 sm:px-8">
        <h2 className="mb-5 text-lg font-bold">Популярные темы</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {TOPICS.map((topic) => (
            <Link
              key={topic.title}
              href={topic.href}
              className="group rounded-2xl border border-border-rest bg-white p-6 transition-colors hover:border-primary/30"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-surface-footer text-primary">
                {topic.icon}
              </div>
              <h3 className="text-base font-semibold group-hover:text-primary">{topic.title}</h3>
              <p className="mt-1 text-sm text-text-secondary">{topic.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Full FAQ link */}
      <section className="mx-auto max-w-3xl px-5 pb-10 sm:px-8">
        <Link
          href="/help-center"
          className="flex items-center justify-between rounded-2xl border border-border-rest bg-white p-6 transition-colors hover:border-primary/30"
        >
          <div>
            <h3 className="font-semibold">Справочный центр</h3>
            <p className="mt-1 text-sm text-text-secondary">Все вопросы и ответы для мастеров</p>
          </div>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="shrink-0 text-text-muted">
            <path d="M7 4l6 6-6 6" />
          </svg>
        </Link>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-3xl px-5 pb-20 sm:px-8">
        <div className="rounded-2xl border border-border-rest bg-white p-8 text-center">
          <h2 className="text-xl font-bold">Не нашли ответ?</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Создайте обращение — мы разберёмся и поможем.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/master/tickets/new"
              className="inline-flex h-11 items-center rounded-full bg-primary px-7 text-sm font-medium text-white transition-colors hover:bg-primary/90"
            >
              Написать в поддержку
            </Link>
            <a
              href="mailto:hello@qleex.com"
              className="inline-flex h-11 items-center rounded-full border border-border-interactive bg-white px-7 text-sm font-medium text-primary transition-colors hover:bg-surface-footer"
            >
              hello@qleex.com
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}

'use client'

import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'

/* ── Quick Actions ──────────────────────────────────────────────────── */

const QUICK_ACTIONS = [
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

const TOPICS = [
  {
    title: 'Запись и бронирование',
    description: 'Как записаться, отменить или перенести визит к мастеру.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    title: 'Оплата и возвраты',
    description: 'Депозит, полная оплата, возврат средств, подарочные сертификаты.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    ),
  },
  {
    title: 'Аккаунт и профиль',
    description: 'Вход, настройки, привязка Telegram, удаление аккаунта.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    title: 'Безопасность и данные',
    description: 'Защита данных, приватность, управление согласиями.',
    href: '/help-center',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
]

/* ── Page ────────────────────────────────────────────────────────────── */

export function HelpPage() {
  return (
    <div className="min-h-screen bg-surface-base text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden pb-10 pt-24 sm:pb-14 sm:pt-32">
        <div
          className="absolute inset-0 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
        />
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Как мы можем{' '}
            <GradientText>помочь?</GradientText>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base text-text-secondary sm:text-lg">
            Найдите ответ в справочнике или напишите в поддержку — мы ответим в течение 24 часов.
          </p>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="mx-auto max-w-4xl px-5 pb-10 sm:px-8">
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
      <section className="mx-auto max-w-4xl px-5 pb-10 sm:px-8">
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
      <section className="mx-auto max-w-4xl px-5 pb-10 sm:px-8">
        <Link
          href="/help-center"
          className="flex items-center justify-between rounded-2xl border border-border-rest bg-white p-6 transition-colors hover:border-primary/30"
        >
          <div>
            <h3 className="font-semibold">Справочный центр</h3>
            <p className="mt-1 text-sm text-text-secondary">Все вопросы и ответы в одном месте</p>
          </div>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="shrink-0 text-text-muted">
            <path d="M7 4l6 6-6 6" />
          </svg>
        </Link>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-4xl px-5 pb-20 sm:px-8">
        <div className="rounded-2xl border border-border-rest bg-white p-8 text-center">
          <h2 className="text-xl font-bold">Не нашли ответ?</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Создайте обращение — мы разберёмся и ответим.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/tickets/new"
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

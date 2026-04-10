'use client'

import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'
import { FooterSection } from '@/features/home/sections/FooterSection'

const VALUES = [
  {
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </svg>
    ),
    title: 'Скорость',
    text: 'Запись к мастеру за 30 секунд. Никаких звонков, ожиданий и переписок.',
  },
  {
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
    title: 'Доверие',
    text: 'Реальные отзывы, проверенные портфолио, прозрачные цены.',
  },
  {
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
      </svg>
    ),
    title: 'Для всех',
    text: 'Платформа для клиентов и мастеров. Удобно обеим сторонам.',
  },
  {
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0110 0v4" />
      </svg>
    ),
    title: 'Безопасность',
    text: 'Защита данных, безопасные платежи, контроль на каждом шаге.',
  },
]

const STATS = [
  { value: '30 сек', label: 'Среднее время записи' },
  { value: '24/7', label: 'Онлайн-бронирование' },
  { value: '0', label: 'Звонков для записи' },
]

export function AboutPage() {
  return (
    <div className="relative min-h-screen text-foreground">
      {/* Full-page background */}
      <div className="pointer-events-none fixed inset-0 -z-20" style={{ background: [
        'radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%)',
        'radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.06) 0%, transparent 50%)',
        'radial-gradient(ellipse 140% 60% at 50% 0%, rgba(192, 132, 252, 0.10) 0%, transparent 50%)',
        'radial-gradient(ellipse 80% 50% at 70% 100%, rgba(var(--raw-violet-rgb), 0.04) 0%, transparent 50%)',
        'linear-gradient(180deg, #F0E8FF 0%, #F8F0FF 15%, #FFF5FB 30%, var(--q-surface-base) 55%, var(--q-surface-base) 100%)',
      ].join(', ') }} />
      <div className="pointer-events-none fixed -left-32 -top-32 -z-10 h-96 w-96 rounded-full opacity-20 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-violet) 0%, transparent 70%)' }} />
      <div className="pointer-events-none fixed -right-24 top-16 -z-10 h-80 w-80 rounded-full opacity-15 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-gold) 0%, transparent 70%)' }} />

      {/* Hero */}
      <section className="relative overflow-hidden pb-16 pt-24 sm:pb-24 sm:pt-32">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Мы делаем запись к мастерам{' '}
            <GradientText>простой</GradientText>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
            Qleex — платформа, которая соединяет клиентов с лучшими бьюти-мастерами.
            Без звонков, без ожидания, без лишних шагов.
          </p>
        </div>
      </section>

      {/* Stats */}
      <section className="mx-auto max-w-4xl px-5 pb-16 sm:px-8">
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {STATS.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border-rest bg-white p-6 text-center">
              <div className="text-2xl font-bold text-primary sm:text-3xl">{s.value}</div>
              <div className="mt-1 text-xs text-text-secondary sm:text-sm">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Mission */}
      <section className="mx-auto max-w-3xl px-5 pb-16 text-center sm:px-8 sm:pb-24">
        <h2 className="text-2xl font-bold sm:text-3xl">Наша миссия</h2>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-text-secondary">
          Сделать бьюти-индустрию удобной для каждого. Клиенты находят проверенных мастеров за секунды,
          а мастера получают инструменты для роста: онлайн-запись, управление расписанием, клиентскую базу
          и аналитику — всё в одном месте.
        </p>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-5xl px-5 pb-16 sm:px-8 sm:pb-24">
        <h2 className="mb-10 text-center text-2xl font-bold sm:text-3xl">Наши ценности</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-2xl border border-border-rest bg-white p-6">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-footer text-primary">
                {v.icon}
              </div>
              <h3 className="text-lg font-semibold">{v.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-text-secondary">{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-3xl px-5 pb-20 text-center sm:px-8">
        <h2 className="text-2xl font-bold sm:text-3xl">Попробуйте сами</h2>
        <p className="mx-auto mt-3 max-w-lg text-base text-text-secondary">
          Найдите мастера рядом или создайте свой профиль — это бесплатно.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/masters"
            className="inline-flex h-11 items-center rounded-full bg-primary px-7 text-sm font-medium text-white transition-colors hover:bg-primary/90"
          >
            Найти мастера
          </Link>
          <Link
            href="/help-center"
            className="inline-flex h-11 items-center rounded-full border border-border-interactive bg-white px-7 text-sm font-medium text-primary transition-colors hover:bg-surface-footer"
          >
            Справочный центр
          </Link>
        </div>
      </section>

    </div>
  )
}

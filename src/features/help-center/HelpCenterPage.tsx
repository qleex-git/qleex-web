'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import { useAuthSheetStore } from '@/stores/auth-sheet'

interface FaqItem {
  q: string
  a: string
  /** Hidden in Offline Settlement Mode. */
  requiresPayments?: boolean
  /** Render a contextual CTA inside the answer body. Same pattern as the
   *  home-page FaqSection's `master-cta` slot. */
  cta?: 'master-register'
}

const SECTIONS: { title: string; icon: React.ReactNode; items: FaqItem[] }[] = [
  {
    title: 'Запись и бронирование',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
    items: [
      { q: 'Как записаться к мастеру?', a: 'Найдите мастера в каталоге, выберите услугу и свободное время — запись займёт не больше 30 секунд.' },
      { q: 'Можно ли отменить запись?', a: 'Да, вы можете отменить запись в разделе «Мои записи». Обратите внимание на политику отмены конкретного мастера.' },
      { q: 'Как перенести запись?', a: 'Откройте запись в разделе «Мои записи» и нажмите «Перенести». Выберите новое время из доступных слотов.' },
      { q: 'Как работает оплата?', a: 'Оплата производится онлайн банковской картой. Средства списываются после оказания услуги или удерживаются как депозит — зависит от настроек мастера.', requiresPayments: true },
    ],
  },
  {
    title: 'Аккаунт',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
    items: [
      { q: 'Как создать аккаунт?', a: 'Нажмите «Войти» и введите номер телефона или email. Мы отправим код подтверждения — и вы в системе.' },
      { q: 'Можно ли войти через Telegram?', a: 'Да, мы поддерживаем вход через Telegram Mini App и через бота с кодом подтверждения.' },
      { q: 'Как удалить аккаунт?', a: 'Перейдите в профиль, нажмите «Удалить аккаунт». У вас будет 30 дней на отмену решения, после чего данные будут удалены.' },
    ],
  },
  {
    title: 'Для мастеров',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
      </svg>
    ),
    items: [
      { q: 'Как стать мастером на Qleex?', a: 'Зарегистрируйтесь как мастер, заполните профиль, добавьте услуги и расписание. Всё бесплатно.', cta: 'master-register' },
      { q: 'Как управлять расписанием?', a: 'В кабинете мастера перейдите в раздел «Расписание». Настройте рабочие часы, исключения и отпуск.' },
      { q: 'Как получить больше клиентов?', a: 'Заполните портфолио фотографиями работ, попросите клиентов оставить отзывы и поддерживайте актуальное расписание.' },
    ],
  },
  {
    title: 'Безопасность и данные',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
    items: [
      { q: 'Мои данные в безопасности?', a: 'Да. Мы используем шифрование, безопасную аутентификацию и не передаём ваши данные третьим лицам без вашего согласия.' },
      { q: 'Как связаться с поддержкой?', a: 'Создайте обращение в разделе «Помощь» или напишите нам на hello@qleex.com.' },
    ],
  },
]

function Accordion({ item, defaultOpen }: { item: FaqItem; defaultOpen?: boolean }) {
  // Mirrors the home-page FaqSection visual: each question is its own
  // self-contained card; hover and open states tint THIS row only, never
  // the surrounding section. The previous version put a section-wide
  // gradient that lit up under any item hover, which made it hard to tell
  // which question you were aiming at.
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  return (
    <details
      // While a search is active, matches start expanded so the answer is
      // visible without an extra tap. `key` (set by the parent) remounts the
      // element when the search toggles so native open-state stays in sync.
      open={defaultOpen || undefined}
      className="group overflow-hidden rounded-2xl border border-border-rest bg-card transition-colors hover:border-border-interactive open:border-border-interactive open:shadow-sm"
    >
      <summary className="flex cursor-pointer items-center justify-between gap-4 px-7 py-5 text-base font-bold text-foreground [&::-webkit-details-marker]:hidden">
        {item.q}
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-180"
        >
          <path d="M4.5 7l4.5 4.5L13.5 7" />
        </svg>
      </summary>
      <div className="px-7 pb-6 text-sm leading-relaxed text-text-deep">
        <p>{item.a}</p>
        {item.cta === 'master-register' && (
          <button
            type="button"
            onClick={() => openAuth({ registrationContext: 'MASTER' })}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-2.5 text-sm font-bold text-background transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            Создать профиль мастера
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 7h8m0 0L8 4m3 3L8 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
    </details>
  )
}

export function HelpCenterPage() {
  const paymentsOn = showPaymentProcessingUi()
  const [query, setQuery] = useState('')
  const sections = useMemo(() => SECTIONS.map(s => ({
    ...s,
    items: s.items.filter(i => paymentsOn || !i.requiresPayments),
  })), [paymentsOn])

  // Search filters questions + answers and drops sections that end up empty.
  const q = query.trim().toLowerCase()
  const filteredSections = useMemo(() => {
    if (!q) return sections
    return sections
      .map(s => ({ ...s, items: s.items.filter(i => i.q.toLowerCase().includes(q) || i.a.toLowerCase().includes(q)) }))
      .filter(s => s.items.length > 0)
  }, [sections, q])

  return (
    <div className="relative min-h-dvh text-foreground">
      {/* Full-page background */}
      <div
        className="pointer-events-none fixed inset-0 -z-20"
        style={{
          background: [
            'radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%)',
            'radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.06) 0%, transparent 50%)',
            'radial-gradient(ellipse 140% 60% at 50% 0%, rgba(var(--raw-violet-glow-rgb), 0.10) 0%, transparent 50%)',
            'radial-gradient(ellipse 80% 50% at 70% 100%, rgba(var(--raw-violet-rgb), 0.04) 0%, transparent 50%)',
            'radial-gradient(ellipse 60% 40% at 20% 80%, rgba(var(--raw-gold-rgb), 0.03) 0%, transparent 50%)',
            'linear-gradient(180deg, var(--wash-1) 0%, var(--wash-2) 15%, var(--wash-3) 30%, var(--q-surface-base) 55%, var(--q-surface-base) 100%)',
          ].join(', '),
        }}
      />
      {/* Decorative blobs */}
      <div
        className="pointer-events-none fixed -left-32 -top-32 -z-10 h-96 w-96 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--raw-violet) 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none fixed -right-24 top-16 -z-10 h-80 w-80 rounded-full opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--raw-gold) 0%, transparent 70%)' }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden pb-14 pt-24 sm:pb-20 sm:pt-32">

        <div className="relative mx-auto max-w-4xl px-5 text-center sm:px-8">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Справочный{' '}
            <GradientText>центр</GradientText>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
            Ответы на частые вопросы для клиентов и мастеров.
          </p>
          <div className="mx-auto mt-7 flex max-w-md items-center gap-2.5 rounded-full border border-border-interactive bg-card px-4 py-3 text-left shadow-sm focus-within:border-border-focus">
            <Search size={18} className="shrink-0 text-text-muted" />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoCapitalize="none"
              autoCorrect="off"
              aria-label="Поиск по справочному центру"
              placeholder="Поиск по вопросам..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-base font-medium text-foreground outline-none placeholder:text-text-placeholder"
            />
          </div>
        </div>
      </section>

      {/* FAQ sections — each question is its own card, no section-wide hover tint. */}
      <section className="mx-auto max-w-5xl px-5 pb-16 sm:px-8 sm:pb-24">
        {q && filteredSections.length === 0 && (
          <p className="text-center text-sm text-text-muted">
            Ничего не найдено по запросу «{query.trim()}». Попробуйте другой запрос или{' '}
            <Link href="/tickets" className="font-medium text-primary hover:underline">напишите нам</Link>.
          </p>
        )}
        <div className="space-y-12">
          {filteredSections.map((section) => (
            <div key={section.title}>
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 text-primary">
                  {section.icon}
                </div>
                <h2 className="text-lg font-bold">{section.title}</h2>
              </div>
              <div className="flex flex-col gap-3">
                {section.items.map((item) => (
                  <Accordion key={`${item.q}:${q ? 'q' : ''}`} item={item} defaultOpen={!!q} />
                ))}
              </div>
              {/* Contextual cross-link: at the foot of the master section we
                  point readers who decided "I want to do this" to the public
                  master landing (/business). Tertiary text style — don't
                  compete with future explicit CTAs. */}
              {section.title === 'Для мастеров' && (
                <div className="mt-5 text-right">
                  {/* Лендинг для мастеров живёт на клиентском хосте. Absolute URL
                      because help-center now also renders on master.qleex.com (a
                      relative /business would 404→dashboard there). */}
                  <a
                    href="https://qleex.com/business"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
                  >
                    Подробнее о&nbsp;Qleex для мастеров
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 7h8m0 0L8 4m3 3L8 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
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
            Напишите нам — мы ответим в течение 24 часов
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

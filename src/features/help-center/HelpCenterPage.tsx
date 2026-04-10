'use client'

import { useState } from 'react'
import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'

interface FaqItem {
  q: string
  a: string
}

const SECTIONS: { title: string; icon: React.ReactNode; gradient: string; items: FaqItem[] }[] = [
  {
    title: 'Запись и бронирование',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-violet-rgb), 0.08) 0%, rgba(192, 132, 252, 0.04) 100%)',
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
      { q: 'Как работает оплата?', a: 'Оплата производится онлайн банковской картой. Средства списываются после оказания услуги или удерживаются как депозит — зависит от настроек мастера.' },
    ],
  },
  {
    title: 'Аккаунт',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-gold-rgb), 0.08) 0%, rgba(var(--raw-gold-rgb), 0.03) 100%)',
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
    gradient: 'linear-gradient(145deg, rgba(192, 132, 252, 0.08) 0%, rgba(var(--raw-violet-rgb), 0.03) 100%)',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
      </svg>
    ),
    items: [
      { q: 'Как стать мастером на Qleex?', a: 'Зарегистрируйтесь как мастер, заполните профиль, добавьте услуги и расписание. Всё бесплатно.' },
      { q: 'Как управлять расписанием?', a: 'В кабинете мастера перейдите в раздел «Расписание». Настройте рабочие часы, исключения и отпуск.' },
      { q: 'Как получить больше клиентов?', a: 'Заполните портфолио фотографиями работ, попросите клиентов оставить отзывы и поддерживайте актуальное расписание.' },
    ],
  },
  {
    title: 'Безопасность и данные',
    gradient: 'linear-gradient(145deg, rgba(var(--raw-violet-rgb), 0.05) 0%, rgba(var(--raw-gold-rgb), 0.05) 100%)',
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

function Accordion({ item }: { item: FaqItem }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-border-rest/60 last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between py-4.5 text-left text-sm font-medium text-foreground transition-colors hover:text-primary"
      >
        {item.q}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className={`shrink-0 text-text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      <div
        className="grid transition-all duration-200"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <p className="pb-4.5 text-sm leading-relaxed text-text-secondary">{item.a}</p>
        </div>
      </div>
    </div>
  )
}

export function HelpCenterPage() {
  return (
    <div className="relative min-h-screen text-foreground">
      {/* Full-page background */}
      <div
        className="pointer-events-none fixed inset-0 -z-20"
        style={{
          background: [
            'radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%)',
            'radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.06) 0%, transparent 50%)',
            'radial-gradient(ellipse 140% 60% at 50% 0%, rgba(192, 132, 252, 0.10) 0%, transparent 50%)',
            'radial-gradient(ellipse 80% 50% at 70% 100%, rgba(var(--raw-violet-rgb), 0.04) 0%, transparent 50%)',
            'radial-gradient(ellipse 60% 40% at 20% 80%, rgba(var(--raw-gold-rgb), 0.03) 0%, transparent 50%)',
            'linear-gradient(180deg, #F0E8FF 0%, #F8F0FF 15%, #FFF5FB 30%, var(--q-surface-base) 55%, var(--q-surface-base) 100%)',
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
        </div>
      </section>

      {/* FAQ sections — with gradient-tinted cards */}
      <section className="mx-auto max-w-4xl px-5 pb-16 sm:px-8 sm:pb-24">
        <div className="space-y-8">
          {SECTIONS.map((section) => (
            <div key={section.title} className="group">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 text-primary">
                  {section.icon}
                </div>
                <h2 className="text-lg font-bold">{section.title}</h2>
              </div>
              <div
                className="relative overflow-hidden rounded-2xl border border-border-rest bg-white px-6"
              >
                {/* Subtle gradient tint on hover */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{ background: section.gradient }}
                />
                <div className="relative">
                  {section.items.map((item) => (
                    <Accordion key={item.q} item={item} />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA — tinted card with visible gradient */}
      <section className="relative mx-auto max-w-4xl px-5 pb-24 text-center sm:px-8">
        <div
          className="relative overflow-hidden rounded-3xl p-8 sm:p-12"
          style={{
            background: [
              'radial-gradient(ellipse 80% 70% at 15% 100%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%)',
              'radial-gradient(ellipse 60% 60% at 85% 0%, rgba(var(--raw-gold-rgb), 0.08) 0%, transparent 50%)',
              'linear-gradient(160deg, #F8F3FF 0%, #FFFFFF 40%, #FFFBF5 100%)',
            ].join(', '),
          }}
        >
          {/* Gradient border via box-shadow inset */}
          <div
            className="pointer-events-none absolute inset-0 rounded-3xl"
            style={{
              border: '1px solid transparent',
              background: 'linear-gradient(145deg, rgba(var(--raw-violet-rgb), 0.15), rgba(var(--raw-gold-rgb), 0.10), rgba(var(--raw-violet-rgb), 0.08)) border-box',
              mask: 'linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)',
              WebkitMask: 'linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)',
              maskComposite: 'exclude',
              WebkitMaskComposite: 'xor',
            }}
          />
          <div className="relative">
            <h2 className="font-display text-xl font-bold sm:text-2xl">Не нашли ответ?</h2>
            <p className="mt-2 text-sm text-text-secondary sm:text-base">
              Напишите нам — мы ответим в течение 24 часов.
            </p>
            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/tickets/new"
                className="inline-flex h-12 items-center rounded-full bg-primary px-8 text-sm font-semibold text-white shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.30)] transition-all hover:shadow-[0_6px_32px_rgba(var(--raw-violet-rgb),0.40)]"
              >
                Написать в поддержку
              </Link>
              <a
                href="mailto:hello@qleex.com"
                className="inline-flex h-12 items-center rounded-full border border-border-interactive bg-white px-8 text-sm font-semibold text-primary transition-colors hover:bg-surface-tinted"
              >
                hello@qleex.com
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

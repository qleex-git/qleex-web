'use client'

import { useState } from 'react'
import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'
import { FooterSection } from '@/features/home/sections/FooterSection'

interface FaqItem {
  q: string
  a: string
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
      { q: 'Как работает оплата?', a: 'Оплата производится онлайн банковской картой. Средства списываются после оказания услуги или удерживаются как депозит — зависит от настроек мастера.' },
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
      { q: 'Как стать мастером на Qleex?', a: 'Зарегистрируйтесь как мастер, заполните профиль, добавьте услуги и расписание. Всё бесплатно.' },
      { q: 'Как управлять расписанием?', a: 'В кабинете мастера перейдите в раздел «Расписание». Настройте рабочие часы, исключения и отпуск.' },
      { q: 'Как получить больше клиентов?', a: 'Заполните портфолио фотографиями работ, попросите клиентов оставить отзывы и поддерживайте актуальное расписание.' },
      { q: 'Какая комиссия?', a: 'Базовое размещение бесплатно. Подробности тарифов доступны в кабинете мастера в разделе «Подписка».' },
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

function Accordion({ item }: { item: FaqItem }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-border-rest last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-foreground transition-colors hover:text-primary"
      >
        {item.q}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <p className="pb-4 text-sm leading-relaxed text-text-secondary">{item.a}</p>
      )}
    </div>
  )
}

export function HelpCenterPage() {
  return (
    <div className="min-h-screen bg-surface-base text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden pb-12 pt-24 sm:pb-16 sm:pt-32">
        <div
          className="absolute inset-0 -z-10"
          style={{
            background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)',
          }}
        />
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Справочный{' '}
            <GradientText>центр</GradientText>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base text-text-secondary sm:text-lg">
            Ответы на частые вопросы для клиентов и мастеров.
          </p>
        </div>
      </section>

      {/* FAQ sections */}
      <section className="mx-auto max-w-3xl px-5 pb-16 sm:px-8 sm:pb-24">
        <div className="space-y-10">
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-footer text-primary">
                  {section.icon}
                </div>
                <h2 className="text-lg font-bold">{section.title}</h2>
              </div>
              <div className="rounded-2xl border border-border-rest bg-white px-5">
                {section.items.map((item) => (
                  <Accordion key={item.q} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-3xl px-5 pb-20 text-center sm:px-8">
        <div className="rounded-2xl border border-border-rest bg-white p-8">
          <h2 className="text-xl font-bold">Не нашли ответ?</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Напишите нам — мы ответим в течение 24 часов.
          </p>
          <Link
            href="/tickets/new"
            className="mt-5 inline-flex h-11 items-center rounded-full bg-primary px-7 text-sm font-medium text-white transition-colors hover:bg-primary/90"
          >
            Написать в поддержку
          </Link>
        </div>
      </section>

    </div>
  )
}

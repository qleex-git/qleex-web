'use client'

import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'

/* ── Featured Reviews (editorial, not live aggregation) ─────────────── */

const FEATURED_REVIEWS = [
  { rating: 5, text: 'Записалась за 30 секунд, без звонков. Мастер подтвердила моментально. Наконец-то удобный сервис!', client: 'Анна К.', master: 'Мария Иванова', service: 'Маникюр', date: 'Март 2026' },
  { rating: 5, text: 'Перенесла запись прямо из приложения, без лишних вопросов. Депозит автоматически перешёл на новую дату.', client: 'Елена С.', master: 'Ольга Петрова', service: 'Окрашивание', date: 'Февраль 2026' },
  { rating: 5, text: 'Нашла мастера рядом с домом, посмотрела портфолио и отзывы — всё прозрачно. Результат превзошёл ожидания.', client: 'Дарья М.', master: 'Алина Козлова', service: 'Стрижка', date: 'Март 2026' },
  { rating: 4, text: 'Удобно что напоминание приходит за час. Не забыла о записи, хотя день был загруженный.', client: 'Ирина В.', master: 'Светлана Новикова', service: 'Брови', date: 'Январь 2026' },
  { rating: 5, text: 'Подарила сертификат подруге через Qleex — она выбрала мастера сама. Очень удобный подарок!', client: 'Мария Т.', master: 'Екатерина Соколова', service: 'Подарочный сертификат', date: 'Февраль 2026' },
  { rating: 5, text: 'Как мастер — наконец перестала тратить время на переписки в WhatsApp. Клиенты записываются сами, расписание всегда актуальное.', client: 'Виктория Л.', master: 'Мастер на Qleex', service: 'Ногтевой сервис', date: 'Март 2026' },
  { rating: 5, text: 'Оплата картой, чаевые прямо в приложении — всё цивилизованно. Никакого кэша и неловких моментов.', client: 'Полина Д.', master: 'Наталья Белова', service: 'Укладка', date: 'Март 2026' },
  { rating: 4, text: 'Отменила запись за сутки — возврат пришёл на следующий день. Быстро и без вопросов.', client: 'Ксения Р.', master: 'Анастасия Морозова', service: 'Массаж лица', date: 'Январь 2026' },
]

const STATS = [
  { value: '4.9', label: 'Средняя оценка' },
  { value: '30 сек', label: 'Среднее время записи' },
  { value: '0', label: 'Звонков для записи' },
]

function Stars({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill={i < count ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.5"
          className={i < count ? 'text-amber-400' : 'text-border-rest'}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  )
}

/* ── Page ────────────────────────────────────────────────────────────── */

export function ReviewsPage() {
  return (
    <div className="min-h-screen bg-surface-base text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden pb-12 pt-24 sm:pb-16 sm:pt-32">
        <div
          className="absolute inset-0 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
        />
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Отзывы наших{' '}
            <GradientText>клиентов</GradientText>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base text-text-secondary sm:text-lg">
            Реальные истории людей, которые нашли своего мастера на Qleex.
          </p>
        </div>
      </section>

      {/* Mini-proof stats */}
      <section className="mx-auto max-w-3xl px-5 pb-12 sm:px-8">
        <div className="grid grid-cols-3 gap-4">
          {STATS.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border-rest bg-white p-5 text-center">
              <div className="text-2xl font-bold text-primary sm:text-3xl">{s.value}</div>
              <div className="mt-1 text-xs text-text-secondary sm:text-sm">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured label */}
      <section className="mx-auto max-w-4xl px-5 pb-4 sm:px-8">
        <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
          Избранные отзывы клиентов
        </p>
      </section>

      {/* Reviews grid */}
      <section className="mx-auto max-w-4xl px-5 pb-16 sm:px-8">
        <div className="columns-1 gap-4 space-y-4 sm:columns-2">
          {FEATURED_REVIEWS.map((review, i) => (
            <div
              key={i}
              className="break-inside-avoid rounded-2xl border border-border-rest bg-white p-6"
            >
              <Stars count={review.rating} />
              <p className="mt-3 text-sm leading-relaxed text-foreground">
                &laquo;{review.text}&raquo;
              </p>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{review.client}</p>
                  <p className="text-xs text-text-muted">{review.service} — {review.master}</p>
                </div>
                <span className="text-xs text-text-muted">{review.date}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-3xl px-5 pb-20 sm:px-8">
        <div className="rounded-2xl border border-border-rest bg-white p-8 text-center">
          <h2 className="text-xl font-bold">Найдите своего мастера</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Тысячи проверенных мастеров рядом с вами — запись за 30 секунд.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/masters"
              className="inline-flex h-11 items-center rounded-full bg-primary px-7 text-sm font-medium text-white transition-colors hover:bg-primary/90"
            >
              Найти мастера
            </Link>
            <Link
              href="/bookings"
              className="inline-flex h-11 items-center rounded-full border border-border-interactive bg-white px-7 text-sm font-medium text-primary transition-colors hover:bg-surface-footer"
            >
              Мои записи
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

import Link from 'next/link'
import {
  Calendar,
  Bell,
  Users,
  TrendingUp,
  Sparkles,
  Store,
  ChevronDown,
  CheckCircle2,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { BusinessCtaButton } from './BusinessCtaButton'
import { isTelegramAuthEnabled } from '@/lib/features'

/**
 * Public, indexable landing for prospective masters (qleex.com/business).
 * Ported from the old master.qleex.com/about (noindex host) so the page can
 * actually rank + be discovered from search. Server component — no client
 * interactivity (native <details>, links); the only client bit is the CTA
 * button (BusinessCtaButton) which fires the funnel event.
 *
 * Copy is intentionally payment-free: online payments are off in prod
 * (PAYMENTS_ENABLED=false), so we make no commission/fee claims. Headings are
 * aligned to the target query «онлайн-запись для мастеров / запись клиентов».
 *
 * FAQ_ITEMS is the single source for both the visible accordion AND the
 * FAQPage JSON-LD emitted by app/business/page.tsx — keep them in sync by
 * importing this array there.
 */

// Module-private: callers must go through `businessFaqItems()` so the Telegram
// gate is always applied (don't re-export — it would let a caller bypass it).
const BUSINESS_FAQ: { q: string; a: string; requiresTelegram?: boolean }[] = [
  {
    q: 'Сколько стоит?',
    a: 'Сейчас пользоваться Qleex бесплатно: регистрация, профиль, расписание, напоминания клиентам и каталог — без платы и подписок.',
  },
  {
    q: 'Нужно ли быть ИП или самозанятым?',
    a: 'Нет. Чтобы вести расписание и принимать записи, статус не нужен.',
  },
  {
    q: 'Как клиенты меня находят?',
    a: 'Ваш профиль отображается в общем каталоге Qleex — клиенты находят вас по услуге и городу. Высокий рейтинг и заполненное портфолио поднимают вас выше. Также можно давать прямую ссылку на профиль.',
  },
  {
    q: 'Что если клиент не пришёл?',
    a: 'В настройках вы задаёте политику отмены: за сколько часов можно отменить без штрафа. Поздняя отмена считается «no-show» — вы видите это в истории клиента.',
  },
  {
    q: 'Можно ли работать в салоне с командой?',
    a: 'Да, есть отдельный режим «Салон»: добавляете мастеров, общий календарь и командный чат.',
  },
  {
    q: 'Telegram Mini App есть?',
    a: 'Да. Открывайте @QleexProBot в Telegram — весь кабинет без установки приложения. Можно работать с телефона прямо из мессенджера.',
    // Hidden until the Telegram subsystem is enabled (NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED).
    requiresTelegram: true,
  },
  {
    q: 'Что с моими данными?',
    a: 'Все данные клиентов и записей принадлежат вам. Хранение в соответствии с 152-ФЗ, серверы в России. По запросу — выгрузка в CSV или удаление аккаунта.',
  },
]

/**
 * FAQ for both the visible accordion and the FAQPage JSON-LD — with
 * Telegram-gated items dropped when the Telegram subsystem is off, so we never
 * advertise the bot (in the page or to search engines) while it's disabled.
 *
 * NB: `isTelegramAuthEnabled()` reads a build-time-inlined `NEXT_PUBLIC_*` flag.
 * On the statically-rendered /business RSC the gate is fixed at build time —
 * flipping the flag needs a redeploy to change the FAQ accordion AND its
 * FAQPage JSON-LD (same as every other NEXT_PUBLIC flag in this app).
 */
export function businessFaqItems(): { q: string; a: string }[] {
  const telegramOn = isTelegramAuthEnabled()
  return BUSINESS_FAQ.filter((i) => telegramOn || !i.requiresTelegram).map((i) => ({ q: i.q, a: i.a }))
}

export function BusinessLanding() {
  return (
    <div className="min-h-dvh bg-surface-base">
      {/* ─── Hero ────────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden px-5 py-16 sm:px-8 sm:py-24"
        style={{
          background: `
            radial-gradient(ellipse 70% 60% at 20% 30%, rgba(var(--q-primary-rgb), 0.16) 0%, transparent 60%),
            radial-gradient(ellipse 50% 50% at 85% 70%, rgba(var(--q-accent-rgb), 0.12) 0%, transparent 50%),
            linear-gradient(180deg, var(--q-surface-base) 0%, var(--wash-tint) 50%, var(--wash-3) 100%)
          `,
        }}
      >
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-text-muted">
            Для мастеров
          </p>
          <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl lg:text-5xl">
            Онлайн-запись клиентов — без хлопот
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:text-xl">
            Qleex — это онлайн-расписание, напоминания клиентам и аналитика загрузки. Клиенты записываются сами — никаких таблиц в блокноте и звонков «у вас занято?»
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <BusinessCtaButton
              place="hero"
              className="rounded-full bg-foreground px-9 py-3.5 text-sm font-bold text-background transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
            >
              Создать профиль
            </BusinessCtaButton>
            <a
              href="#how"
              className="rounded-full border border-border-interactive bg-card px-9 py-3.5 text-sm font-bold text-foreground transition-colors hover:border-border-focus hover:bg-surface-tinted"
            >
              Как это работает
            </a>
          </div>
          <p className="mx-auto mt-5 max-w-md text-xs text-text-muted">
            Создайте профиль за 5 минут — бесплатно.
          </p>
        </div>
      </section>

      {/* ─── Что получает мастер ─────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
        <h2 className="text-center font-display text-2xl font-semibold text-foreground sm:text-3xl">
          Что вы получаете
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            icon={<Calendar size={24} />}
            title="Онлайн-расписание"
            text="Клиент сам выбирает свободный слот — без переписки и согласований. Конфликты по времени невозможны."
          />
          <FeatureCard
            icon={<Bell size={24} />}
            title="Авто-напоминания"
            text="За 24 часа и за 1 час до записи. Клиенту приходит SMS или сообщение в Telegram. Меньше неявок."
            badge="скоро"
          />
          <FeatureCard
            icon={<Users size={24} />}
            title="Карточка клиента"
            text="История посещений, заметки, теги. Видите когда клиент приходил последний раз и что ему нравится."
          />
          <FeatureCard
            icon={<TrendingUp size={24} />}
            title="Аналитика"
            text="Загрузка по дням, средний чек, лояльные клиенты, источники трафика. Понятно, что улучшать."
          />
          <FeatureCard
            icon={<Store size={24} />}
            title="Профиль в каталоге"
            text="Вы в общем каталоге Qleex — клиенты находят вас по услуге и городу, плюс личная ссылка вида qleex.com/m/ваше-имя."
          />
          <FeatureCard
            icon={<Sparkles size={24} />}
            title="Отзывы и рейтинг"
            text="После каждой записи клиент может оставить отзыв. Высокий рейтинг поднимает вас в каталоге."
          />
        </div>
      </section>

      {/* ─── Как работает ────────────────────────────────────────────── */}
      <section
        id="how"
        className="px-5 py-16 sm:px-8 sm:py-20"
        style={{
          background: 'linear-gradient(180deg, var(--q-surface-base) 0%, var(--wash-tint) 100%)',
        }}
      >
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Как вести онлайн-запись клиентов
          </h2>
          <ol className="mt-10 space-y-5">
            <Step
              n={1}
              title="Создайте профиль за 5 минут"
              text="Имя, город, фото. Добавьте 2–3 услуги с ценами и продолжительностью."
            />
            <Step
              n={2}
              title="Настройте расписание"
              text="Укажите рабочие дни и часы. Можно отметить отпуск или конкретные перерывы."
            />
            <Step
              n={3}
              title="Поделитесь ссылкой"
              text="Каждый профиль получает короткий адрес вида qleex.com/m/ваше-имя. Добавьте в Instagram, Telegram, визитки."
            />
            <Step
              n={4}
              title="Принимайте записи"
              text="Клиент бронирует слот сам, вы получаете уведомление. Подтверждаете — и готово."
            />
          </ol>
        </div>
      </section>

      {/* ─── FAQ ─────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
        <h2 className="mb-10 text-center font-display text-2xl font-semibold text-foreground sm:mb-14 sm:text-3xl">
          Частые вопросы
        </h2>
        <div className="flex flex-col gap-3">
          {businessFaqItems().map((item) => (
            <FaqItem key={item.q} q={item.q} a={item.a} />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/help-center"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            Все вопросы — в справочном центре
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 7h8m0 0L8 4m3 3L8 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>
      </section>

      {/* ─── Final CTA ───────────────────────────────────────────────── */}
      <section className="px-5 pb-20 pt-4 sm:px-8">
        <div
          className="mx-auto max-w-2xl rounded-3xl px-6 py-10 text-center sm:px-12 sm:py-14"
          style={{
            background: 'linear-gradient(135deg, var(--q-primary) 0%, var(--q-accent) 100%)',
          }}
        >
          <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">
            Попробуйте — бесплатно
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm text-white/85 sm:text-base">
            Создайте профиль за 5 минут. Никаких договоров на старте.
          </p>
          <BusinessCtaButton
            place="final"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-card px-9 py-3.5 text-sm font-bold text-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <CheckCircle2 size={18} />
            Создать профиль
          </BusinessCtaButton>
        </div>
      </section>
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  text,
  badge,
}: {
  icon: React.ReactNode
  title: string
  text: string
  badge?: string
}) {
  return (
    <Card variant="flat" padding="lg" className="relative">
      {badge && (
        <span className="absolute right-4 top-4 rounded-full bg-surface-tinted px-2.5 py-1 text-xs font-semibold text-text-muted">
          {badge}
        </span>
      )}
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-raw-violet-light text-raw-violet">
        {icon}
      </div>
      <h3 className="mt-4 font-display text-xl font-semibold text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary">{text}</p>
    </Card>
  )
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <Card asChild variant="flat" padding="md" className="flex-row gap-5">
      <li>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground font-display text-base font-bold text-background">
        {n}
      </div>
      <div>
        <h3 className="font-display text-xl font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-text-secondary">{text}</p>
      </div>
      </li>
    </Card>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <details className="group overflow-hidden rounded-2xl border border-border-rest bg-card transition-colors open:border-border-interactive open:shadow-sm">
      <summary className="flex cursor-pointer items-center justify-between gap-4 px-7 py-5 text-base font-bold text-foreground [&::-webkit-details-marker]:hidden">
        <span>{q}</span>
        <ChevronDown
          size={18}
          className="shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-180"
        />
      </summary>
      <div className="px-7 pb-6 text-sm leading-relaxed text-text-deep">
        <p>{a}</p>
      </div>
    </details>
  )
}

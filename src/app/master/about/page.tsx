'use client'

import Link from 'next/link'
import {
  Calendar,
  Bell,
  Users,
  TrendingUp,
  Sparkles,
  Wallet,
  ChevronDown,
  CheckCircle2,
} from 'lucide-react'

/**
 * Public landing for prospective masters. Reachable via:
 * - master.qleex.com/about (resolved via MASTER_POLICY.rewrites)
 * - "Узнать больше" CTA on the client home page → CrossDomainLink
 *
 * Whitelisted in src/app/master/layout.tsx as a public page (no auth).
 *
 * Content is split into three blocks the user actually reads in this
 * order: what they get → how it works → FAQ. Final CTA mirrors the
 * "Войти как мастер" button so the conversion path lives at the bottom
 * AND in the header for fast-skimmers.
 */
export default function MasterAboutPage() {
  return (
    <div className="min-h-screen bg-surface-base">
      {/* ─── Hero ────────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden px-5 py-16 sm:px-8 sm:py-24"
        style={{
          background: `
            radial-gradient(ellipse 70% 60% at 20% 30%, rgba(var(--raw-violet-rgb), 0.16) 0%, transparent 60%),
            radial-gradient(ellipse 50% 50% at 85% 70%, rgba(var(--raw-gold-rgb), 0.12) 0%, transparent 50%),
            linear-gradient(180deg, var(--q-surface-base) 0%, var(--raw-violet-light) 50%, #FFF5FB 100%)
          `,
        }}
      >
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-text-muted">
            Для мастеров
          </p>
          <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl lg:text-5xl">
            Принимайте записи без&nbsp;хлопот
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
            Qleex — это онлайн-расписание, напоминания клиентам и аналитика загрузки. Никаких таблиц в&nbsp;блокноте и&nbsp;звонков «у&nbsp;вас занято?»
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/auth"
              className="rounded-full bg-foreground px-9 py-3.5 text-sm font-bold text-white transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
            >
              Создать профиль
            </Link>
            <a
              href="#how"
              className="rounded-full border border-[#D4D0E0] bg-white px-9 py-3.5 text-sm font-bold text-foreground transition-colors hover:border-border-focus hover:bg-surface-tinted"
            >
              Как это работает
            </a>
          </div>
          <p className="mx-auto mt-5 max-w-md text-xs text-text-muted">
            Регистрация бесплатная. Комиссия — 5% с&nbsp;каждой успешной записи.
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
            text="Клиент сам выбирает свободный слот — без переписки и согласований. Конфликты по&nbsp;времени невозможны."
          />
          <FeatureCard
            icon={<Bell size={24} />}
            title="Авто-напоминания"
            text="За&nbsp;24&nbsp;часа и за&nbsp;1&nbsp;час до&nbsp;записи. Клиенту приходит SMS или сообщение в&nbsp;Telegram. Меньше неявок."
          />
          <FeatureCard
            icon={<Users size={24} />}
            title="Карточка клиента"
            text="История посещений, заметки, теги. Видите когда клиент приходил последний раз и что ему нравится."
          />
          <FeatureCard
            icon={<TrendingUp size={24} />}
            title="Аналитика"
            text="Загрузка по&nbsp;дням, средний чек, лояльные клиенты, источники трафика. Понятно, что&nbsp;улучшать."
          />
          <FeatureCard
            icon={<Wallet size={24} />}
            title="Прозрачные выплаты"
            text="Видите комиссию платформы по&nbsp;каждой записи и&nbsp;итоговую выплату до&nbsp;копейки. Все цифры — в&nbsp;кабинете в&nbsp;реальном времени, без&nbsp;ручных пересчётов."
          />
          <FeatureCard
            icon={<Sparkles size={24} />}
            title="Отзывы и&nbsp;рейтинг"
            text="После каждой записи клиент может оставить отзыв. Высокий рейтинг поднимает вас в&nbsp;каталоге."
          />
        </div>
      </section>

      {/* ─── Как работает ────────────────────────────────────────────── */}
      <section
        id="how"
        className="px-5 py-16 sm:px-8 sm:py-20"
        style={{
          background: 'linear-gradient(180deg, var(--q-surface-base) 0%, var(--raw-violet-light) 100%)',
        }}
      >
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Как начать
          </h2>
          <ol className="mt-10 space-y-5">
            <Step
              n={1}
              title="Создайте профиль за&nbsp;5&nbsp;минут"
              text="Имя, город, фото. Добавьте 2–3 услуги с&nbsp;ценами и&nbsp;продолжительностью."
            />
            <Step
              n={2}
              title="Настройте расписание"
              text="Укажите рабочие дни и&nbsp;часы. Можно отметить отпуск или конкретные перерывы."
            />
            <Step
              n={3}
              title="Поделитесь ссылкой"
              text="Каждый профиль получает короткий адрес вида qleex.com/m/ваше-имя. Добавьте в&nbsp;Instagram, Telegram, визитки."
            />
            <Step
              n={4}
              title="Принимайте записи"
              text="Клиент бронирует слот сам, вы получаете уведомление. Подтверждаете — и&nbsp;готово."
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
          <FaqItem
            q="Сколько стоит?"
            a="Регистрация и&nbsp;ведение профиля — бесплатно. С&nbsp;каждой успешной записи мы удерживаем 5% от&nbsp;стоимости услуги — это покрывает онлайн-расписание, напоминания клиентам, аналитику, выплаты и&nbsp;поддержку. Никаких подписок, скрытых платежей или платы за&nbsp;неуспешные брони."
          />
          <FaqItem
            q="Нужно ли быть ИП или самозанятым?"
            a="Для приёма платежей через&nbsp;платформу — да, любой статус подойдёт (самозанятый, ИП). Для бесплатного режима «без онлайн-оплаты» статус не&nbsp;нужен."
          />
          <FaqItem
            q="Как клиенты меня находят?"
            a="Профили мастеров отображаются в&nbsp;общем каталоге Qleex. Высокий рейтинг и&nbsp;заполненный портфолио поднимают вас выше. Также вы можете давать прямую ссылку на&nbsp;свой профиль."
          />
          <FaqItem
            q="Что если клиент не пришёл?"
            a="В&nbsp;настройках вы&nbsp;задаёте политику отмены: за&nbsp;сколько часов можно отменить без&nbsp;штрафа. Поздняя отмена считается «no-show», вы&nbsp;видите это в&nbsp;истории клиента."
          />
          <FaqItem
            q="Можно ли работать в&nbsp;салоне с&nbsp;командой?"
            a="Да, есть отдельный режим «Салон»: добавляете мастеров, общий календарь, выплаты по&nbsp;каждому отдельно, командный чат."
          />
          <FaqItem
            q="Telegram Mini App есть?"
            a="Да. Открывайте @QleexProBot в&nbsp;Telegram — весь кабинет без&nbsp;установки приложения. Можно работать с&nbsp;телефона прямо из&nbsp;мессенджера."
          />
          <FaqItem
            q="Что с&nbsp;моими данными?"
            a="Все данные клиентов и&nbsp;записей принадлежат вам. Хранение в&nbsp;соответствии с&nbsp;152-ФЗ, серверы в&nbsp;России. По&nbsp;запросу — выгрузка в&nbsp;CSV или удаление аккаунта."
          />
        </div>
        {/* Secondary nudge — contextual «more questions?» link. Tertiary
            visual weight on purpose: the primary CTA below is registration,
            and a same-prominence side-by-side button would split attention
            (Hick's law). Quiet text-link sits where readers naturally land
            after the last FAQ item. */}
        <div className="mt-8 text-center">
          {/* Cross-subdomain link — /help-center lives on the client subdomain
              only. Use a plain <a> so the browser does a full navigation:
              middleware sees the master-subdomain hit, matches the
              MASTER_POLICY denyRule for /help-center, and 302s to the
              client subdomain. <Link> would attempt a same-domain SPA nav
              first, falling through to the /dashboard fallback before the
              middleware can intervene. */}
          <a
            href="/help-center"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            Все вопросы — в&nbsp;справочном центре
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 7h8m0 0L8 4m3 3L8 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </section>

      {/* ─── Final CTA ───────────────────────────────────────────────── */}
      <section className="px-5 pb-20 pt-4 sm:px-8">
        <div
          className="mx-auto max-w-2xl rounded-3xl px-6 py-10 text-center sm:px-12 sm:py-14"
          style={{
            background: 'linear-gradient(135deg, var(--raw-violet) 0%, var(--raw-gold) 100%)',
          }}
        >
          <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">
            Попробуйте — бесплатно
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm text-white/85 sm:text-base">
            Создайте профиль за&nbsp;5&nbsp;минут. Никаких карт и&nbsp;договоров на&nbsp;старте.
          </p>
          <Link
            href="/auth"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-9 py-3.5 text-sm font-bold text-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <CheckCircle2 size={18} />
            Создать профиль
          </Link>
        </div>
      </section>
    </div>
  )
}

/**
 * Audit-2026-05-09 Phase 8: marketing copy on this page uses `&nbsp;` to glue
 * tight word pairs ("5&nbsp;минут", "за&nbsp;1&nbsp;час") so they don't
 * line-wrap awkwardly. Previously each text prop went through
 * `dangerouslySetInnerHTML` to make the entity render — at the cost of an
 * always-on XSS surface in case the prop source ever switches from a literal
 * to an API response. Replacing the entity with the literal U+00A0 NO-BREAK
 * SPACE produces the same visual output through a plain `{text}` render.
 */
function nbsp(text: string): string {
  return text.replace(/&nbsp;/g, ' ')
}

function FeatureCard({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode
  title: string
  text: string
}) {
  return (
    <div className="rounded-2xl border border-border-default bg-white p-6">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-raw-violet-light text-raw-violet">
        {icon}
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-foreground">{nbsp(title)}</h3>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary">{nbsp(text)}</p>
    </div>
  )
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <li className="flex gap-5 rounded-2xl border border-border-default bg-white p-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground font-display text-base font-bold text-white">
        {n}
      </div>
      <div>
        <h3 className="font-display text-lg font-semibold text-foreground">{nbsp(title)}</h3>
        <p className="mt-1 text-sm leading-relaxed text-text-secondary">{nbsp(text)}</p>
      </div>
    </li>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  // Native <details>/<summary> matches the FaqSection on the home page —
  // wider chrome (px-7 py-5), bolder typography (font-bold text-base), and a
  // border-color-only hover instead of a full row tint that bleeds across
  // adjacent rows. Open state lifts the card with a soft shadow.
  return (
    <details
      className="group overflow-hidden rounded-2xl border border-border-rest bg-white transition-colors open:border-border-interactive open:shadow-sm"
    >
      <summary className="flex cursor-pointer items-center justify-between gap-4 px-7 py-5 text-base font-bold text-foreground [&::-webkit-details-marker]:hidden">
        <span>{nbsp(q)}</span>
        <ChevronDown
          size={18}
          className="shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-180"
        />
      </summary>
      <div className="px-7 pb-6 text-sm leading-relaxed text-text-deep">
        <p>{nbsp(a)}</p>
      </div>
    </details>
  )
}

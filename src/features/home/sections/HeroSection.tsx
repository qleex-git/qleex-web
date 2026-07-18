'use client'

import { useState, useRef, useEffect, useMemo, type CSSProperties } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useToday } from '@/hooks/useToday'
import { GradientText } from '@/components/shared/GradientText'
import { CityPicker } from '@/components/shared/CitySheet'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { useCities } from '@/hooks/useCities'
import { useConnectTelegramIdentity, useIdentities } from '@/hooks/useIdentityManagement'
import { useStepUp } from '@/hooks/useStepUp'
import { StepUpModal } from '@/components/auth/StepUpModal'
import { isIdentityManagementEnabled, isTelegramAuthEnabled } from '@/lib/features'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { searchServices } from '@/features/home/service-aliases'

/* ── Mini calendar helpers ────────────────────────────────────────── */

const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']

function calendarDays(year: number, month: number) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const total = new Date(year, month + 1, 0).getDate()
  const days: (number | null)[] = Array.from({ length: offset }, () => null)
  for (let d = 1; d <= total; d++) days.push(d)
  return days
}

function fmtDate(d: Date) {
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

/* ── Quick date chips ─────────────────────────────────────────────── */

function getQuickDates(now: Date) {
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1)
  const dayAfter = new Date(now); dayAfter.setDate(now.getDate() + 2)
  const weekday = (d: Date) => d.toLocaleDateString('ru-RU', { weekday: 'short' })
  return [
    { label: 'Сегодня', date: now },
    { label: `Завтра, ${weekday(tomorrow)}`, date: tomorrow },
    { label: weekday(dayAfter), date: dayAfter },
  ]
}

/* ── Types ────────────────────────────────────────────────────────── */

interface HeroSectionProps {
  readonly isAuthenticated: boolean
  readonly searchService: string
  readonly searchCity: string
  readonly onSearchServiceChange: (value: string) => void
  readonly onSearchCityChange: (value: string) => void
  readonly onSearch: () => void
  readonly fadeIn: (delay: number) => CSSProperties
}

/* ── Component ────────────────────────────────────────────────────── */

export function HeroSection({
  isAuthenticated,
  searchService,
  onSearchServiceChange,
  onSearchCityChange,
  onSearch,
  fadeIn,
}: HeroSectionProps) {
  const { selectedCity, setCity } = useCityStore()
  const { data: cities = FALLBACK_CITIES } = useCities()

  // Telegram-bot CTA — magic-link flow:
  //  1. If user already has a TELEGRAM identity (useIdentities), skip the
  //     connect flow and open the plain bot URL — the bot's auto-link path
  //     binds the chat. This avoids:
  //       (a) a wasted API roundtrip + step-up OTP prompt for users who
  //           are already linked,
  //       (b) the IDENTITY_ALREADY_CONNECTED error-toast bleed that the
  //           shared useConnectTelegramIdentity onError hook produces.
  //  2. If NOT yet linked, run step-up modal (OTP from email/SMS) →
  //     POST /me/identities/connect/telegram → open `intent.deepLink`
  //     (https://t.me/QleexBot?start=link_<token>); the bot's /start
  //     handler binds the chat on its side.
  //
  // Pre-fix the CTA used a plain `<a href="https://t.me/QleexBot">`
  // (no `?start=link_<...>`), so the bot's handleStart fell through to
  // the generic welcome path — no chat-id bind, "magic link didn't work".
  const idMgmtOn = isIdentityManagementEnabled()
  const tgAuthOn = isTelegramAuthEnabled()
  // The identities query only fires when authenticated AND the Telegram CTA
  // can actually render (idMgmtOn + tgAuthOn) — otherwise `alreadyLinked` is
  // never read, so we skip the GET /me/identities round-trip entirely. The
  // parent's hydrated && isAuthenticated gate keeps this branch unmounted
  // pre-hydration.
  const identities = useIdentities(isAuthenticated && idMgmtOn && tgAuthOn)
  const connectTelegram = useConnectTelegramIdentity()
  const stepUp = useStepUp()
  const alreadyLinked = identities.data?.identities.some((i) => i.provider === 'TELEGRAM') ?? false
  // Disable while the connect mutation is in-flight. No popup-orphan
  // concern since the magic-link flow uses same-tab redirect now (not
  // window.open) — see the comment on handleOpenTelegramBot.
  const tgBusy = connectTelegram.isPending

  async function handleOpenTelegramBot() {
    // Already-linked + flag-off paths: real `<a>`-equivalent — direct
    // window.open in the click stack works fine because there's no async
    // between click and open. The bot's auto-link path handles the
    // chat-id bind for returning Telegram users.
    if (!idMgmtOn || alreadyLinked) {
      window.open('https://t.me/QleexBot', '_blank', 'noopener,noreferrer')
      return
    }
    // Same-tab redirect pattern for the magic-link flow (top-company
    // convention — GitHub OAuth / Slack OAuth / Discord Connect all do
    // this for "connect external service" flows). Browser does NOT
    // popup-block window.location.href assignments, regardless of how
    // deep we are in async/await chains.
    //
    // Previous iterations tried preOpenPopup (sync new-tab + redirect
    // after await) to preserve the "new tab" UX — but browsers show a
    // popup-blocker permission prompt even for synchronous opens in
    // some configs, which is worse UX than a silent same-tab redirect.
    // Reverted to redirect.
    stepUp.runWithStepUp(async () => {
      try {
        const res = await connectTelegram.mutateAsync()
        const intent = res.data.data
        if (!intent) {
          toast.error('Не удалось получить ссылку Telegram')
          return
        }
        // Open-redirect guard — defence-in-depth even though the BE
        // constructs the URL server-side from operator-controlled
        // TelegramBotProperties (not user input). Mirrors the same
        // check in useAuthFlow.startTelegramLogin. Iter-7 review HIGH-1.
        if (typeof intent.deepLink !== 'string' || !intent.deepLink.startsWith('https://t.me/')) {
          toast.error('Не удалось получить ссылку Telegram')
          return
        }
        // Same-tab redirect. User navigates AWAY from qleex.com → to
        // t.me intermediate → Telegram desktop/mobile takes over via
        // tg:// protocol. After /start in the bot, link token consumed
        // + chat bound. Back-button or fresh visit returns the user
        // here, still logged in.
        window.location.href = intent.deepLink
      } catch {
        // Hook's onError already toasted via handleMutationError. Nothing
        // to clean up (no popup opened).
      }
    })
  }

  const [svcOpen, setSvcOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
  const [selDate, setSelDate] = useState<Date | null>(null)

  // SSR-safe "now": server emits null, client populates after mount. Calendar grid and
  // quick-date chips below are guarded on `today` so they render only after hydration.
  const today = useToday()
  const [calM, setCalM] = useState<number | null>(null)
  const [calY, setCalY] = useState<number | null>(null)
  useEffect(() => {
    if (today != null && calM == null) {
      // Initialise calendar to current month exactly once after hydration —
      // the cascading-render warning here is the intended SSR-safety pattern.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCalM(today.getMonth())
      setCalY(today.getFullYear())
    }
  }, [today, calM])
  const days = calM != null && calY != null ? calendarDays(calY, calM) : []
  const isCur = today != null && calM != null && calY === today.getFullYear() && calM === today.getMonth()
  const inputRef = useRef<HTMLInputElement>(null)

  const prevMonth = () => {
    if (calM == null || calY == null) return
    if (calM === 0) { setCalM(11); setCalY(calY - 1) } else setCalM(calM - 1)
  }
  const nextMonth = () => {
    if (calM == null || calY == null) return
    if (calM === 11) { setCalM(0); setCalY(calY + 1) } else setCalM(calM + 1)
  }

  const pickDate = (day: number) => {
    if (calM == null || calY == null) return
    setSelDate(new Date(calY, calM, day))
    setDateOpen(false)
  }
  const pickService = (label: string) => { onSearchServiceChange(label); setSvcOpen(false) }

  const quickDates = useMemo(() => (today ? getQuickDates(today) : []), [today])
  const filtered = searchServices(searchService)

  return (
    <section className="relative overflow-hidden pb-16 pt-24 sm:pb-24 sm:pt-32 lg:pt-40">
      {/* Gradient bg */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.12) 0%, transparent 60%), radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.08) 0%, transparent 50%), radial-gradient(ellipse 140% 60% at 50% 0%, rgba(192, 132, 252, 0.15) 0%, transparent 50%), linear-gradient(180deg, var(--wash-1) 0%, var(--wash-2) 30%, var(--wash-3) 55%, var(--q-surface-base) 100%)' }} />
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-20 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-violet) 0%, transparent 70%)' }} />
      <div className="absolute -right-24 top-16 h-80 w-80 rounded-full opacity-15 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-gold) 0%, transparent 70%)' }} />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        {/* Headline */}
        <div className="mx-auto max-w-3xl text-center" style={fadeIn(0)}>
          <h1 className="font-display text-3xl font-semibold leading-[1.15] tracking-[-0.02em] sm:text-5xl lg:text-[64px]">
            Мгновенная запись<br />к <GradientText>мастерам красоты</GradientText>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-secondary sm:mt-6 sm:text-lg">
            Откройте для себя проверенных мастеров рядом с вами за 30 секунд
          </p>
          <div className="mt-8">
            <Link href="/masters" className="inline-block rounded-full bg-primary px-10 py-4 text-sm font-bold text-white shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.35)] transition-all hover:scale-[1.03] hover:shadow-[0_6px_32px_rgba(var(--raw-violet-rgb),0.45)] active:scale-[0.98]">
              Найти мастера
            </Link>
          </div>
        </div>

        {/* ═══ SEARCH BAR ═══ */}
        <div className="mx-auto mt-10 max-w-[1100px] sm:mt-12" style={fadeIn(0.15)}>
          <div className="rounded-3xl border border-white/40 p-2 shadow-2xl backdrop-blur-xl" style={{ background: 'var(--glass)' }}>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-0">

              {/* ── SERVICE ── */}
              <Popover open={svcOpen} onOpenChange={setSvcOpen}>
                <PopoverTrigger asChild>
                  <button className="flex flex-1 items-center gap-3 rounded-2xl px-6 py-3.5 text-left transition-colors hover:bg-surface-tinted/50 sm:rounded-none sm:rounded-l-2xl">
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="shrink-0 text-text-muted">
                      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M12 12L16 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    <span className={cn('text-sm font-medium', searchService ? 'text-foreground' : 'text-text-placeholder')}>
                      {searchService || 'Услуга'}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={8} className="w-[min(20rem,calc(100vw-1rem))] rounded-2xl border border-border-rest p-0 shadow-2xl overflow-hidden">
                  <div className="p-3 pb-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={searchService}
                      onChange={e => onSearchServiceChange(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') { setSvcOpen(false); onSearch() } }}
                      aria-label="Поиск мастеров"
                      placeholder="Что ищете?"
                      className="h-10 w-full rounded-xl border-none bg-surface-tinted px-4 text-sm font-medium text-foreground placeholder:text-text-muted/60 focus:bg-border-rest focus:outline-none"
                      autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto px-2 pb-2">
                    <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                      {searchService ? `Найдено: ${filtered.length}` : 'Популярные услуги'}
                    </p>
                    {filtered.length === 0 && (
                      <p className="px-3 py-4 text-center text-[13px] text-text-muted">Ничего не найдено</p>
                    )}
                    {filtered.map(s => (
                      <button
                        key={s.label}
                        onClick={() => pickService(s.label)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium text-foreground transition-colors hover:bg-surface-tinted active:scale-[0.98]"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-tinted text-base">{s.emoji}</span>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              <div className="hidden h-10 w-px self-center bg-border-interactive sm:block" />

              {/* ── CITY ── */}
              <CityPicker
                open={cityOpen}
                onOpenChange={setCityOpen}
                selected={selectedCity}
                onSelect={c => { setCity(c); onSearchCityChange(c.name) }}
                cities={cities}
              >
                <button className="flex flex-1 items-center gap-3 rounded-2xl px-6 py-3.5 text-left transition-colors hover:bg-surface-tinted/50 sm:rounded-none">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 text-text-muted">
                    <path d="M8 1.5C5.79 1.5 4 3.29 4 5.5C4 8.5 8 14 8 14S12 8.5 12 5.5C12 3.29 10.21 1.5 8 1.5Z" stroke="currentColor" strokeWidth="1.4" />
                    <circle cx="8" cy="5.5" r="1.5" fill="currentColor" />
                  </svg>
                  <span className="text-sm font-medium text-foreground">{selectedCity.name}</span>
                </button>
              </CityPicker>

              <div className="hidden h-10 w-px self-center bg-border-interactive sm:block" />

              {/* ── DATE ── */}
              <Popover open={dateOpen} onOpenChange={setDateOpen}>
                <PopoverTrigger asChild>
                  <button className="flex flex-1 items-center gap-3 rounded-2xl px-6 py-3.5 text-left transition-colors hover:bg-surface-tinted/50 sm:rounded-none">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 text-text-muted">
                      <rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.4" />
                      <path d="M2 7h12" stroke="currentColor" strokeWidth="1.4" />
                      <path d="M5.5 1v3M10.5 1v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                    <span className={cn('text-sm font-medium', selDate ? 'text-foreground' : 'text-text-placeholder')}>
                      {selDate ? fmtDate(selDate) : 'Когда'}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" sideOffset={8} className="w-[min(18.5rem,calc(100vw-1rem))] rounded-2xl border border-border-rest p-0 shadow-2xl overflow-hidden">
                  {/* Quick picks */}
                  <div className="flex gap-2 border-b border-border-rest p-3">
                    {quickDates.map(q => {
                      const active = selDate?.toDateString() === q.date.toDateString()
                      return (
                        <button
                          key={q.label}
                          onClick={() => { setSelDate(q.date); setDateOpen(false) }}
                          className={cn(
                            'flex-1 rounded-xl py-2 text-[12px] font-semibold transition-colors',
                            active ? 'bg-primary text-white' : 'bg-surface-tinted text-foreground hover:bg-border-rest',
                          )}
                        >
                          {q.label}
                        </button>
                      )
                    })}
                  </div>
                  {/* Calendar */}
                  <div className="p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <button onClick={prevMonth} className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-tinted text-sm">‹</button>
                      <span className="text-[13px] font-semibold text-foreground">{calM != null ? MONTHS[calM] : ''} {calY ?? ''}</span>
                      <button onClick={nextMonth} className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-tinted text-sm">›</button>
                    </div>
                    <div className="grid grid-cols-7 text-center">
                      {DAY_NAMES.map(d => (
                        <span key={d} className="py-1 text-[10px] font-semibold text-text-muted">{d}</span>
                      ))}
                      {days.map((day, i) => {
                        if (day === null) return <span key={`e${i}`} />
                        const past = isCur && today != null && day < today.getDate()
                        const isToday = isCur && today != null && day === today.getDate()
                        const sel = selDate && selDate.getDate() === day && selDate.getMonth() === calM && selDate.getFullYear() === calY
                        return (
                          <button
                            key={i}
                            disabled={past}
                            onClick={() => pickDate(day)}
                            className={cn(
                              'mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[12px] transition-colors',
                              past && 'text-text-placeholder/40 cursor-not-allowed',
                              sel && 'bg-primary text-white font-bold',
                              isToday && !sel && 'bg-primary/10 text-primary font-semibold',
                              !past && !sel && !isToday && 'text-foreground hover:bg-surface-tinted',
                            )}
                          >
                            {day}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  {selDate && (
                    <div className="border-t border-border-rest px-3 py-2">
                      <button onClick={() => { setSelDate(null) }} className="w-full text-center text-[12px] font-medium text-text-muted hover:text-primary">
                        Сбросить
                      </button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>

              {/* Search button */}
              <button
                className="m-1 shrink-0 rounded-2xl bg-primary px-10 py-3.5 text-sm font-bold text-white shadow-md transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98]"
                onClick={onSearch}
              >
                Поиск
              </button>
            </div>
          </div>
        </div>

        {/* Telegram bot CTA — gated by isTelegramAuthEnabled() (single FE
            switch that also hides the auth-modal login button + settings row). */}
        <div className="mt-10 flex flex-col items-center gap-4 sm:mt-12" style={fadeIn(0.3)}>
          {isAuthenticated && tgAuthOn ? (
            <>
              <p className="text-sm text-text-secondary">Записывайтесь, получайте напоминания и управляйте визитами — прямо в Telegram</p>
              <button
                type="button"
                onClick={handleOpenTelegramBot}
                disabled={tgBusy}
                data-testid="hero-open-telegram-bot"
                className="relative inline-flex max-w-full items-center rounded-full border border-border-interactive bg-card py-3 pl-14 pr-7 text-sm font-bold text-foreground transition-colors hover:border-border-focus hover:bg-surface-tinted disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg width="44" height="44" viewBox="0 0 240 240" fill="none" className="absolute left-0 top-1/2 -translate-y-1/2 shrink-0">
                  <circle cx="120" cy="120" r="120" fill="url(#tgGrad)" />
                  <path d="M98 175c-3.9 0-3.2-1.5-4.6-5.2L82 131.8l94-56" fill="#C8DAEA" />
                  <path d="M98 175c3 0 4.3-1.4 6-3l16-15.6-20-12" fill="#A9C9DD" />
                  <path d="M100 156.4l48.4 35.7c5.5 3 9.5 1.5 10.9-5.1l19.7-92.8c2-8.1-3.1-11.7-8.4-9.3L67 127.6c-7.9 3.2-7.8 7.6-1.4 9.6l29.7 9.3 68.7-43.3c3.2-2 6.2-.9 3.8 1.3" fill="#fff" />
                  <defs>
                    <linearGradient id="tgGrad" x1="120" y1="0" x2="120" y2="240">
                      <stop stopColor="#37AEE2" />
                      <stop offset="1" stopColor="#1E96C8" />
                    </linearGradient>
                  </defs>
                </svg>
                {tgBusy ? 'Готовим ссылку…' : 'Открыть Telegram-бот'}
              </button>
            </>
          ) : null}
        </div>

        {/* StepUpModal lives OUTSIDE the isAuthenticated branch so it
            survives a session-expiry edge case mid-flow: if the access
            token refresh fails while the OTP modal is open and the user
            flips to isAuthenticated=false, an inside-the-branch modal
            would unmount with stepUp.modalOpen still true, stranding
            the state machine. Mirrors ConnectedAccountsSection:280
            pattern. */}
        <StepUpModal
          open={stepUp.modalOpen}
          onOpenChange={stepUp.setModalOpen}
          onPassed={stepUp.handlePassed}
          actionLabel="Привязать Telegram"
        />
      </div>
    </section>
  )
}

'use client'

import { Suspense, useMemo, useState } from 'react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useBookings } from '@/hooks/useBookings'
import { useDeferredCancel } from '@/hooks/useDeferredCancel'
import { useBookingLock } from '@/hooks/useBookingLock'
import { useAuthStore } from '@/stores/auth'
import { BookingCard, BookingCardSkeleton } from '@/components/shared/BookingCard'
import { SwipeableBookingCard } from '@/components/shared/SwipeableBookingCard'
import { BookingDetailSheet } from '@/components/shared/BookingDetailSheet'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { CalendarDays, Search, X } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { Booking } from '@/types/api'
import { ACTIVE_STATUSES } from '@/features/bookings/statusMeta'
import { useOpenBookingFromQuery } from '@/hooks/useOpenBookingFromQuery'

const ACTIVE = ACTIVE_STATUSES
const DONE: Booking['status'][] = ['COMPLETED', 'CANCELLED', 'NO_SHOW']

// Shared overrides so all three empty branches keep the page's original
// 64px-circle + display-heading treatment rather than EmptyState's default scale.
const EMPTY_ICON_CLASS = 'mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted'
const EMPTY_TITLE_CLASS = 'font-display text-lg font-semibold text-foreground'
const EMPTY_DESCRIPTION_CLASS = 'mt-2 max-w-xs text-sm text-text-muted'

// F98: provide a fallback that matches the inner page's first-paint skeleton.
// `BookingsPageInner` reads `useSearchParams`, which forces this Suspense to
// hold rendering until the URL is known on the client. Without a fallback the
// route paints blank between hydration and search-param resolution.
function BookingsPageFallback() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 sm:px-8 lg:max-w-4xl">
      <div className="h-8 w-44 rounded-lg motion-shimmer" />
      <div className="mt-6 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
        {Array.from({ length: 4 }).map((_, i) => <BookingCardSkeleton key={i} />)}
      </div>
    </div>
  )
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<BookingsPageFallback />}>
      <BookingsPageInner />
    </Suspense>
  )
}

function BookingsPageInner() {
  const hydrated = useAuthStore((s) => s.hydrated)
  const auth = useRequireAuth()
  const { data: bookings, isLoading, refetch } = useBookings(auth)
  const { enqueueCancel } = useDeferredCancel()
  const { isLocked } = useBookingLock()
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [autoOpenReview, setAutoOpenReview] = useState(false)
  const [activeTab, setActiveTab] = useState('upcoming')
  const [masterQuery, setMasterQuery] = useState('')
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null)

  const upcoming = useMemo(
    () =>
      (bookings ?? [])
        .filter((b) => ACTIVE.includes(b.status))
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [bookings],
  )

  const history = useMemo(
    () =>
      (bookings ?? [])
        .filter((b) => DONE.includes(b.status))
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    [bookings],
  )

  const currentList = activeTab === 'upcoming' ? upcoming : history

  const filtered = useMemo(() => {
    if (!masterQuery.trim()) return currentList
    const q = masterQuery.trim().toLowerCase()
    return currentList.filter((b) => b.masterName.toLowerCase().includes(q))
  }, [currentList, masterQuery])

  // Reset filter on tab switch (wrapped in tab setter, not useEffect)
  const handleTabChange = (tab: string) => { setActiveTab(tab); setMasterQuery('') }

  // HIGH-fix: swipe/tap "cancel" opens a confirmation dialog instead of firing
  // the irreversible mutation directly. The dialog surfaces the cancellation
  // policy (free-until / deposit-forfeit) at the decision point.
  // Deferred cancel: enqueue applies optimistically + shows a 5s "Отменить" undo
  // toast (owned by the hook) and commits the DELETE only after the window. Close
  // the dialog immediately — there's no network to await.
  const confirmCancel = () => {
    if (!cancelTarget) return
    enqueueCancel(cancelTarget.id)
    setCancelTarget(null)
  }

  useOpenBookingFromQuery({
    bookings,
    isLoading,
    setSelectedBooking,
    setActiveTab,
    activeStatuses: ACTIVE,
    setAutoOpenReview,
  })

  const tabs = [
    { value: 'upcoming' as const, label: 'Предстоящие', count: upcoming.length },
    { value: 'history' as const, label: 'История', count: history.length },
  ]

  /* ── Skeleton / auth guard ──────────────────────────────────────── */

  if (!hydrated || !auth) {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-8 sm:px-8 lg:max-w-4xl">
        {/* Ambient gradient */}
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
        />
        <div className="h-8 w-44 rounded-lg motion-shimmer" />
        <div className="mt-6 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {Array.from({ length: 4 }).map((_, i) => <BookingCardSkeleton key={i} />)}
        </div>
      </div>
    )
  }

  /* ── Render ──────────────────────────────────────────────────────── */

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="bookings">
      <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8 lg:max-w-4xl">

        {/* Ambient gradient */}
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
        />

        {/* ═══ HEADING ═══ */}
        <h1 data-testid="bookings-heading" className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
          Мои записи
        </h1>

        {/* ═══ EDITORIAL TABS ═══ */}
        <div className="mt-6 flex gap-1 overflow-x-auto scrollbar-none lg:gap-0 lg:border-b lg:border-border-rest">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              data-testid={tab.value === 'upcoming' ? 'bookings-upcoming-tab' : 'bookings-history-tab'}
              onClick={() => handleTabChange(tab.value)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-all',
                'min-h-[var(--tap)] rounded-full px-5 py-2.5 lg:min-h-0 lg:rounded-none lg:px-6 lg:py-3',
                activeTab === tab.value
                  ? 'bg-primary text-white lg:bg-transparent lg:text-primary lg:border-b-2 lg:border-primary lg:-mb-px'
                  : 'text-text-secondary hover:bg-surface-tinted lg:hover:bg-transparent lg:hover:text-foreground',
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className={cn(
                  'rounded-full px-1.5 py-0.5 text-xs font-semibold',
                  activeTab === tab.value
                    ? 'bg-white/20 text-white lg:bg-primary/10 lg:text-primary'
                    : 'bg-primary/10 text-primary',
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ═══ FILTER BAR ═══ */}
        {!isLoading && currentList.length > 3 && (
          <div className="relative mt-5">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              aria-label="Поиск по мастеру"
              value={masterQuery}
              onChange={(e) => setMasterQuery(e.target.value)}
              placeholder="Поиск по мастеру"
              className="w-full rounded-xl border border-border-rest bg-card py-2.5 pl-9 pr-9 text-sm text-foreground placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
            {masterQuery && (
              <button
                onClick={() => setMasterQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted transition-colors hover:text-foreground"
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}

        {/* ═══ CONTENT ═══ */}
        <div className="mt-5">
          {/* Loading */}
          {isLoading && (
            <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
              {Array.from({ length: 4 }).map((_, i) => <BookingCardSkeleton key={i} />)}
            </div>
          )}

          {/* Empty — the FILTERED-empty case is deliberately kept separate from the
              genuinely-empty one: they need different copy AND different exits.
              A filtered empty with no way to clear the filter is a dead end. */}
          {!isLoading && filtered.length === 0 && (
            masterQuery ? (
              <EmptyState
                data-testid={activeTab === 'upcoming' ? 'bookings-upcoming-empty' : 'bookings-history-empty'}
                className="justify-center py-20"
                page="bookings_filtered"
                icon={<Search size={24} className="text-primary" />}
                iconClassName={EMPTY_ICON_CLASS}
                title="Ничего не найдено"
                titleClassName={EMPTY_TITLE_CLASS}
                description={`По запросу «${masterQuery.trim()}» записей нет. Проверьте имя мастера или сбросьте фильтр.`}
                descriptionClassName={EMPTY_DESCRIPTION_CLASS}
                primaryAction={{ label: 'Сбросить фильтры', onClick: () => setMasterQuery('') }}
              />
            ) : activeTab === 'upcoming' ? (
              <EmptyState
                data-testid="bookings-upcoming-empty"
                className="justify-center py-20"
                page="bookings_upcoming"
                icon={<CalendarDays size={24} className="text-primary" />}
                iconClassName={EMPTY_ICON_CLASS}
                title="Нет предстоящих записей"
                titleClassName={EMPTY_TITLE_CLASS}
                description="Найдите мастера и запишитесь на удобное время"
                descriptionClassName={EMPTY_DESCRIPTION_CLASS}
                actions={
                  <Link
                    href="/masters"
                    className="mt-6 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-[var(--shadow-brand-sm)] transition-all duration-200 hover:bg-primary/90 hover:scale-[1.03] active:scale-[0.98]"
                  >
                    Найти мастера
                  </Link>
                }
              />
            ) : (
              <EmptyState
                data-testid="bookings-history-empty"
                className="justify-center py-20"
                page="bookings_history"
                icon={<CalendarDays size={24} className="text-primary" />}
                iconClassName={EMPTY_ICON_CLASS}
                title="История пуста"
                titleClassName={EMPTY_TITLE_CLASS}
                description={
                  upcoming.length > 0
                    ? 'Здесь будут завершённые и отменённые записи. Пока все ваши записи впереди.'
                    : 'Здесь будут завершённые и отменённые записи'
                }
                descriptionClassName={EMPTY_DESCRIPTION_CLASS}
                primaryAction={
                  upcoming.length > 0
                    ? { label: 'Посмотреть предстоящие', onClick: () => handleTabChange('upcoming') }
                    : { label: 'Найти мастера', href: '/masters' }
                }
              />
            )
          )}

          {/* Cards */}
          {!isLoading && filtered.length > 0 && (
            <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
              {activeTab === 'upcoming' && filtered.map((b, i) => (
                <SwipeableBookingCard
                  key={b.id}
                  booking={b}
                  userRole="CLIENT"
                  index={i}
                  onCancel={() => setCancelTarget(b)}
                  cancelPending={isLocked(b.id)}
                  onTap={() => setSelectedBooking(b)}
                />
              ))}

              {activeTab === 'history' && filtered.map((b, i) => (
                <BookingCard key={b.id} booking={b} userRole="CLIENT" index={i} onTap={() => setSelectedBooking(b)} />
              ))}
            </div>
          )}
        </div>
      </div>

      <BookingDetailSheet
        booking={selectedBooking}
        open={!!selectedBooking}
        autoOpenReview={autoOpenReview}
        onOpenChange={(v) => { if (!v) { setSelectedBooking(null); setAutoOpenReview(false) } }}
      />

      <ConfirmDestructiveDialog
        open={!!cancelTarget}
        onOpenChange={(v) => { if (!v) setCancelTarget(null) }}
        title="Отменить запись?"
        description={cancelTarget?.cancellation?.message ?? 'Это действие нельзя отменить.'}
        confirmLabel="Да, отменить"
        cancelLabel="Назад"
        onConfirm={confirmCancel}
        testId="booking-cancel"
      />
    </PullToRefreshWrapper>
  )
}

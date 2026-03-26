'use client'

import { Suspense, useMemo, useState } from 'react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useBookings, useCancelBooking } from '@/hooks/useBookings'
import { useAuthStore } from '@/stores/auth'
import { BookingCard, BookingCardSkeleton } from '@/components/shared/BookingCard'
import { SwipeableBookingCard } from '@/components/shared/SwipeableBookingCard'
import { BookingDetailSheet } from '@/components/shared/BookingDetailSheet'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import type { Booking } from '@/types/api'
import { ACTIVE_STATUSES } from '@/features/bookings/statusMeta'
import { useOpenBookingFromQuery } from '@/hooks/useOpenBookingFromQuery'

const ACTIVE = ACTIVE_STATUSES
const DONE: Booking['status'][] = ['COMPLETED', 'CANCELLED', 'NO_SHOW']

export default function BookingsPage() {
  return (
    <Suspense>
      <BookingsPageInner />
    </Suspense>
  )
}

function BookingsPageInner() {
  const hydrated = useAuthStore((s) => s.hydrated)
  const auth = useRequireAuth()
  const { data: bookings, isLoading, refetch } = useBookings(auth)
  const cancelMutation = useCancelBooking()
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [activeTab, setActiveTab] = useState('upcoming')

  const upcoming = useMemo(
    () =>
      (bookings ?? [])
        .filter((b) => ACTIVE.includes(b.status))
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [bookings]
  )

  const history = useMemo(
    () =>
      (bookings ?? [])
        .filter((b) => DONE.includes(b.status))
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    [bookings]
  )

  useOpenBookingFromQuery({
    bookings,
    isLoading,
    setSelectedBooking,
    setActiveTab,
    activeStatuses: ACTIVE,
  })

  if (!hydrated || !auth) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-4">
        <h1 className="text-xl font-bold font-display mb-4">Мои записи</h1>
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <BookingCardSkeleton key={i} />)}
        </div>
      </div>
    )
  }

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="bookings">
    <div className="mx-auto max-w-lg px-4 pt-4">
      <h1 data-testid="bookings-heading" className="text-xl font-bold font-display mb-4">Мои записи</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full rounded-2xl mb-4">
          <TabsTrigger data-testid="bookings-upcoming-tab" value="upcoming" className="flex-1 rounded-xl">
            Предстоящие
            {upcoming.length > 0 && (
              <span className="ml-1.5 rounded-full bg-primary/15 text-primary px-1.5 py-0.5 text-[11px] font-semibold">
                {upcoming.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger data-testid="bookings-history-tab" value="history" className="flex-1 rounded-xl">
            История
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-3 pb-4 motion-safe:data-[state=active]:animate-in motion-safe:data-[state=active]:fade-in motion-safe:data-[state=active]:duration-150">
          {isLoading && Array.from({ length: 3 }).map((_, i) => <BookingCardSkeleton key={i} />)}
          {!isLoading && upcoming.length === 0 && (
            <div data-testid="bookings-upcoming-empty" className="text-center py-12 text-muted-foreground">
              <p className="font-medium">Нет предстоящих записей</p>
              <p className="text-sm mt-1">Найдите мастера и запишитесь</p>
              <Button asChild className="mt-4 rounded-xl">
                <Link href="/masters">Найти мастера</Link>
              </Button>
            </div>
          )}
          {upcoming.map((b, i) => (
            <SwipeableBookingCard
              key={b.id}
              booking={b}
              role="CLIENT"
              index={i}
              onCancel={(id) => cancelMutation.mutate({ id })}
              cancelPending={cancelMutation.isPending}
              onTap={() => setSelectedBooking(b)}
            />
          ))}
        </TabsContent>

        <TabsContent value="history" className="space-y-3 pb-4 motion-safe:data-[state=active]:animate-in motion-safe:data-[state=active]:fade-in motion-safe:data-[state=active]:duration-150">
          {isLoading && Array.from({ length: 3 }).map((_, i) => <BookingCardSkeleton key={i} />)}
          {!isLoading && history.length === 0 && (
            <div data-testid="bookings-history-empty" className="text-center py-12 text-muted-foreground">
              <p className="font-medium">История пуста</p>
            </div>
          )}
          {history.map((b, i) => (
            <BookingCard key={b.id} booking={b} role="CLIENT" index={i} onTap={() => setSelectedBooking(b)} />
          ))}
        </TabsContent>
      </Tabs>
    </div>

    <BookingDetailSheet
      booking={selectedBooking}
      open={!!selectedBooking}
      onOpenChange={(v) => { if (!v) setSelectedBooking(null) }}
    />
    </PullToRefreshWrapper>
  )
}

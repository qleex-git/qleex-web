'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { addDays, startOfWeek, format } from 'date-fns'
import { mastersApi } from '@/lib/api'
import { isWaitlistEnabled } from '@/lib/features'
import { useMasterWaitlist } from '@/hooks/useMasterWaitlist'
import { MasterWaitlistSheet } from '@/components/master/calendar/MasterWaitlistSheet'
import { useCalendarBookings } from '@/hooks/useCalendarBookings'
import { useSalonCalendarBookings } from '@/hooks/useSalonCalendarBookings'
import { useSalonResources } from '@/hooks/useSalonResources'
import { regroupColumnsByResource } from '@/components/master/calendar/salon-resource-grouping'
import { SalonGroupingToggle, type SalonGrouping } from '@/components/master/calendar/SalonGroupingToggle'
import { CalendarDateNav } from '@/components/master/calendar/CalendarDateNav'
import { CalendarViewToggle, type CalendarView } from '@/components/master/calendar/CalendarViewToggle'
import { CalendarDayView } from '@/components/master/calendar/CalendarDayView'
import { Calendar3DayView } from '@/components/master/calendar/Calendar3DayView'
import { CalendarWeekView } from '@/components/master/calendar/CalendarWeekView'
import { CalendarSalonDayView } from '@/components/master/calendar/CalendarSalonDayView'
import { CalendarSalonWeekView } from '@/components/master/calendar/CalendarSalonWeekView'
import { CalendarDaySummary } from '@/components/master/calendar/CalendarDaySummary'
import { CalendarDayInsights } from '@/components/master/calendar/CalendarDayInsights'
import { CalendarStatusLegend } from '@/components/master/calendar/CalendarStatusLegend'
import { CalendarToolbarOverflow } from '@/components/master/calendar/CalendarToolbarOverflow'
import { CalendarMoveNotifyToggle } from '@/components/master/calendar/CalendarMoveNotifyToggle'
import { CalendarDensityToggle } from '@/components/master/calendar/CalendarDensityToggle'
import { useMoveNotifyPref } from '@/hooks/useMoveNotifyPref'
import { useCalendarDensity } from '@/hooks/useCalendarDensity'
import { SalonMasterFilterBar } from '@/components/master/calendar/SalonMasterFilterBar'
import { BookingDetailSheet } from '@/components/shared/BookingDetailSheet'
import { QuickAddBookingSheet } from '@/components/master/calendar/QuickAddBookingSheet'
import { WalkInBookingSheet } from '@/components/master/calendar/WalkInBookingSheet'
import { CalendarDays, AlertCircle, Loader2, Users, ListOrdered, Plus } from 'lucide-react'
import Link from 'next/link'
import type { Booking } from '@/types/api'

export default function MasterCalendarPage() {
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [view, setView] = useState<CalendarView>('day')
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [filteredMasterIds, setFilteredMasterIds] = useState<Set<string> | null>(null)
  // Salon calendar column grouping — by staff (default) or by room/equipment.
  const [grouping, setGrouping] = useState<SalonGrouping>('master')
  // Notify-the-client-on-drag-move preference (default ON, persisted). Read in an
  // effect after mount inside the hook → no SSR hydration mismatch.
  const [notifyOnMove, setNotifyOnMove] = useMoveNotifyPref()
  // Vertical density (B4): drives px-per-hour for the solo day view (+ pinch gesture).
  const { density, hourHeight, setDensity, step: stepDensity } = useCalendarDensity()

  const navigateDay = useCallback((dir: 1 | -1) => {
    setSelectedDate((d) => {
      const next = new Date(d)
      next.setDate(next.getDate() + dir)
      return next
    })
  }, [])

  // Quick-add state (salon QuickAdd)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [quickAddTime, setQuickAddTime] = useState<Date | null>(null)
  const [quickAddMasterId, setQuickAddMasterId] = useState<string | null>(null)
  const [quickAddResourceId, setQuickAddResourceId] = useState<string | null>(null)

  // Solo walk-in state (B6)
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [walkInTime, setWalkInTime] = useState<Date | null>(null)
  // T0.6 — when set, the walk-in opens pre-filled with this client + their last service. Cleared on
  // the empty-slot path so a normal walk-in is never accidentally pre-filled.
  const [walkInPresetClient, setWalkInPresetClient] =
    useState<{ clientId: string; name?: string; lastServiceId?: string } | null>(null)
  const openWalkIn = useCallback((time: Date) => {
    setWalkInPresetClient(null)
    setWalkInTime(time)
    setWalkInOpen(true)
  }, [])
  // T0.6 «Дублировать запись» — rebook the open booking's client + service at a new time.
  const handleDuplicate = useCallback(() => {
    if (!selectedBooking?.clientId) return
    setWalkInPresetClient({
      clientId: selectedBooking.clientId,
      name: selectedBooking.client?.name ?? undefined,
      lastServiceId: selectedBooking.service?.id,
    })
    setWalkInTime(new Date())
    setSheetOpen(false)
    setWalkInOpen(true)
  }, [selectedBooking])

  // T2.1 — waitlist queue (solo masters). selectedDateStr drives both the «Очередь (N)» badge and the
  // sheet (shared React Query key). The hook self-gates on isWaitlistEnabled(); salon owners pass null.
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const selectedDateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate])

  // Master profile → schedule + timezone + profileType
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  const isSalonOwner = profile?.profileType === 'SALON_OWNER'

  // T2.1 — waitlist count for the «Очередь (N)» badge (solo masters; salon → null → no fetch). Wait for
  // the profile to resolve before deciding, else a salon owner fires one wasted request mid-load (while
  // profile is undefined, isSalonOwner is false). The hook also gates on isWaitlistEnabled(), so this is
  // a no-op when the surface is dark-launched.
  const { data: waitlistEntries } = useMasterWaitlist(
    !isSalonOwner && !profileLoading ? selectedDateStr : null,
  )
  // Count only live queue entries (ACTIVE/OFFERED), mirroring hasActiveWaiters in the sheet — the
  // backend returns only those today, but keep the badge correct if that ever widens.
  const waitlistCount =
    waitlistEntries?.filter((e) => e.status === 'ACTIVE' || e.status === 'OFFERED').length ?? 0

  // Individual calendar bookings (only for INDIVIDUAL)
  const { data: bookings = [], isLoading: bookingsLoading, error } = useCalendarBookings(
    selectedDate,
    !isSalonOwner && !profileLoading,
  )

  // 3-day view: fetch next week's bookings if the range crosses a week boundary
  const threeDayCrossesWeek = useMemo(() => {
    if (view !== '3day') return false
    const day3 = addDays(selectedDate, 2)
    const thisMonday = startOfWeek(selectedDate, { weekStartsOn: 1 })
    const day3Monday = startOfWeek(day3, { weekStartsOn: 1 })
    return thisMonday.getTime() !== day3Monday.getTime()
  }, [view, selectedDate])

  // Secondary cross-boundary helper for the 3-day view. keepPrevious=false so a
  // disabled query (threeDayCrossesWeek=false) does not retain stale week data.
  const { data: nextWeekBookings = [] } = useCalendarBookings(
    addDays(selectedDate, 7),
    !isSalonOwner && !profileLoading && threeDayCrossesWeek,
    false,
  )

  // Salon calendar (only for SALON_OWNER)
  const { data: salonCalendar, isLoading: salonLoading, error: salonError } = useSalonCalendarBookings(
    selectedDate,
    isSalonOwner && !profileLoading,
  )

  // Salon resources — only fetched for the owner, and only consumed while the
  // «Ресурсы» grouping is active. Kept enabled whenever the owner is on the
  // calendar so the toggle flips instantly without a fetch flash.
  const { data: resources = [] } = useSalonResources(isSalonOwner && !profileLoading)

  // Columns actually rendered: the master-grouped API columns, or the same
  // bookings re-pivoted by resource. Regrouping is client-side from identical
  // data, so switching grouping never refetches.
  const displayColumns = useMemo(() => {
    if (!salonCalendar) return []
    if (grouping === 'resource') {
      return regroupColumnsByResource(salonCalendar.columns, resources).columns
    }
    return salonCalendar.columns
  }, [salonCalendar, grouping, resources])

  const schedule = profile?.schedule ?? []
  // Stable ref so the WalkInBookingSheet reset effect isn't re-fired by a fresh `[]`.
  const walkInServices = useMemo(() => profile?.services ?? [], [profile?.services])
  const isLoading = profileLoading || (isSalonOwner ? salonLoading : bookingsLoading)
  const calendarError = isSalonOwner ? salonError : error

  const handleSelectBooking = useCallback((booking: Booking) => {
    setSelectedBooking(booking)
    setSheetOpen(true)
  }, [])

  // The clicked column's id means a salon master in staff grouping, a resource
  // in resource grouping — seed whichever axis it is and clear the other.
  const handleSlotClick = useCallback((time: Date, columnId: string | null) => {
    setQuickAddTime(time)
    if (grouping === 'resource') {
      setQuickAddMasterId(null)
      setQuickAddResourceId(columnId)
    } else {
      setQuickAddMasterId(columnId)
      setQuickAddResourceId(null)
    }
    setQuickAddOpen(true)
  }, [grouping])

  // «Новая запись» header button — opens the same quick-add the master gets by tapping a slot,
  // pre-seeded at the current time (the date/time stay editable inside the sheet). Salon owners
  // get the salon quick-add (unassigned column); solo masters get the walk-in sheet.
  const openNewBooking = useCallback(() => {
    if (isSalonOwner) handleSlotClick(new Date(), null)
    else openWalkIn(new Date())
  }, [isSalonOwner, handleSlotClick, openWalkIn])

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) return
      // Don't act behind an open sheet/drawer — focus trap doesn't stop the
      // window listener, so shortcuts would change the calendar behind the sheet.
      if (sheetOpen || quickAddOpen || walkInOpen) return
      // Don't hijack browser/OS shortcuts.
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const step = view === 'week' ? 7 : view === '3day' ? 3 : 1
      // Letter/digit shortcuts match on e.code (physical key) so they work on a
      // Russian layout too — e.key would return Cyrillic chars (е/в/ц). Arrow
      // keys use e.key (layout-independent for named keys).
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setSelectedDate(d => {
          const next = new Date(d)
          next.setDate(next.getDate() - (e.shiftKey ? 7 : step))
          return next
        })
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setSelectedDate(d => {
          const next = new Date(d)
          next.setDate(next.getDate() + (e.shiftKey ? 7 : step))
          return next
        })
      } else if (e.code === 'KeyT') {
        e.preventDefault()
        setSelectedDate(new Date())
      } else if (e.code === 'KeyD') {
        e.preventDefault()
        setView('day')
      } else if (e.code === 'Digit3' && !isSalonOwner) {
        // 3-day view is hidden for salon owners (and renders empty for them).
        e.preventDefault()
        setView('3day')
      } else if (e.code === 'KeyW') {
        e.preventDefault()
        setView('week')
      } else if (e.code === 'KeyN' && !isSalonOwner) {
        // N = new walk-in (solo) at the current time (B6).
        e.preventDefault()
        openWalkIn(new Date())
      }
      // Esc is intentionally left to the Radix sheet's own handler (review M1).
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view, sheetOpen, quickAddOpen, walkInOpen, isSalonOwner, openWalkIn])

  if (isLoading) return <CalendarSkeleton />

  if (calendarError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle size={32} className="text-state-error mb-3" />
        <p className="text-sm text-foreground font-semibold">Не удалось загрузить записи</p>
        <p className="mt-1 text-sm text-text-muted">Попробуйте обновить страницу</p>
      </div>
    )
  }

  // Salon owner with no masters
  if (isSalonOwner && salonCalendar && salonCalendar.columns.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Users size={32} className="text-text-muted mb-3" />
        <p className="text-sm text-foreground font-semibold">Добавьте мастеров в салон</p>
        <p className="mt-1 text-sm text-text-muted">Календарь салона станет доступен после добавления мастеров</p>
        <Link
          href="/master/salon"
          className="mt-4 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
        >
          Управление салоном
        </Link>
      </div>
    )
  }

  // Individual with no schedule
  if (!isSalonOwner && !schedule.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <CalendarDays size={32} className="text-text-muted mb-3" />
        <p className="text-sm text-foreground font-semibold">Расписание не настроено</p>
        <p className="mt-1 text-sm text-text-muted">Укажите рабочие дни и часы</p>
        <Link
          href="/master/schedule"
          className="mt-4 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
        >
          Настроить расписание
        </Link>
      </div>
    )
  }

  const dateLabel = selectedDate.toLocaleDateString('ru-RU', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  return (
    <div className="flex h-[calc(100dvh-var(--header-h,56px)-var(--nav-h,64px))] flex-col">

      {/* Screen-reader announcement of date changes */}
      <div aria-live="polite" className="sr-only">{dateLabel}</div>

      {/*
        ── Toolbar ──
        M8: the master layout's <main> is the scroll container and this box is taller
        than it (back-bar + page padding + moderation banners all push it down), so a
        statically positioned toolbar scrolled out of reach and took «Новая запись»,
        the view toggle and the date nav with it — the literal "кнопки спрятались".
        Pinned with the same recipe the repo already uses for pinned bars
        (MasterBackBar / the sticky save bar): sticky + bleed to the page gutters +
        translucent backdrop + safe-area inset so it stays readable under a notch.
        `/calendar` is a bottom-nav root, so MasterBackBar renders null here and there
        is no second `sticky top-0` to collide with.
      */}
      <div
        data-testid="calendar-toolbar"
        className="sticky top-0 z-20 -mx-5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-rest/40 bg-surface-base/95 px-5 pt-[calc(0.5rem+var(--sai-top))] pb-2 backdrop-blur sm:-mx-8 sm:px-8 md:mx-0 md:px-1"
      >
        <CalendarDateNav date={selectedDate} view={view} onDateChange={setSelectedDate} />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openNewBooking}
            data-testid="new-booking-btn"
            aria-label="Новая запись"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
          >
            <Plus size={15} /> Новая запись
          </button>
          {/* Secondary controls — settings and reference. Inline from `sm:` up,
              collapsed into one «Ещё» button below it so the bar stays a single
              row on a 360px screen instead of wrapping into two or three and
              eating the grid it is pinned above. */}
          <CalendarToolbarOverflow>
            {!isSalonOwner && view === 'day' && (
              <CalendarDensityToggle value={density} onChange={setDensity} />
            )}
            {!isSalonOwner && view === 'day' && (
              <CalendarMoveNotifyToggle checked={notifyOnMove} onChange={setNotifyOnMove} />
            )}
            {!isSalonOwner && isWaitlistEnabled() && (
              <button
                onClick={() => setWaitlistOpen(true)}
                data-testid="waitlist-btn"
                aria-label="Очередь ожидания"
                className="inline-flex items-center gap-1.5 rounded-full border border-border-rest px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted"
              >
                <ListOrdered size={14} /> Очередь
                {waitlistCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-primary px-1.5 text-xs font-semibold text-white" data-testid="waitlist-count">
                    {waitlistCount}
                  </span>
                )}
              </button>
            )}
            <CalendarStatusLegend />
          </CalendarToolbarOverflow>
          <CalendarViewToggle view={view} onViewChange={setView} hide3Day={isSalonOwner} />
        </div>
      </div>

      {/* ── Day summary stats + live insights (individual only, day view) ── */}
      {!isSalonOwner && view === 'day' && (
        <div className="border-b border-border-rest/40 px-1">
          <CalendarDaySummary date={selectedDate} bookings={bookings} schedule={schedule} />
          <CalendarDayInsights date={selectedDate} bookings={bookings} schedule={schedule} onFillGap={openWalkIn} />
        </div>
      )}

      {/* ── Grouping toggle + filter bar — salon only ── */}
      {isSalonOwner && salonCalendar && (
        <div className="flex flex-col gap-1 px-1 pt-1">
          <SalonGroupingToggle value={grouping} onChange={setGrouping} />
          {/* The staff filter chips only make sense while grouping by staff. */}
          {grouping === 'master' && (
            <SalonMasterFilterBar
              masters={salonCalendar.columns
                .filter(c => !c.isUnassigned)
                .map(c => ({
                  id: c.salonMasterId!,
                  displayName: c.displayName,
                  avatarUrl: c.avatarUrl,
                  bookingCount: c.bookingCount,
                }))}
              hasUnassigned={salonCalendar.unassignedCount > 0}
              unassignedCount={salonCalendar.unassignedCount}
              selectedIds={filteredMasterIds}
              onSelectionChange={setFilteredMasterIds}
            />
          )}
        </div>
      )}

      {/* ── Calendar body ── */}
      {view === 'day' ? (
        isSalonOwner && salonCalendar ? (
          <CalendarSalonDayView
            date={selectedDate}
            columns={displayColumns}
            filteredMasterIds={grouping === 'resource' ? null : filteredMasterIds}
            onSelectBooking={handleSelectBooking}
            onSlotClick={handleSlotClick}
            groupBy={grouping}
          />
        ) : (
          <CalendarDayView
            date={selectedDate}
            bookings={bookings}
            schedule={schedule}
            onSelectBooking={handleSelectBooking}
            onSlotClick={openWalkIn}
            notifyClientOnMove={notifyOnMove}
            hourHeight={hourHeight}
            onNavigateDay={navigateDay}
            onPinchStep={stepDensity}
            timeZone={profile?.timezone}
          />
        )
      ) : view === '3day' ? (
        <Calendar3DayView
          date={selectedDate}
          bookings={bookings}
          nextWeekBookings={threeDayCrossesWeek ? nextWeekBookings : undefined}
          schedule={schedule}
          onSelectBooking={handleSelectBooking}
        />
      ) : (
        isSalonOwner && salonCalendar ? (
          <CalendarSalonWeekView
            date={selectedDate}
            columns={displayColumns}
            filteredMasterIds={grouping === 'resource' ? null : filteredMasterIds}
            onSelectBooking={handleSelectBooking}
          />
        ) : (
          <CalendarWeekView
            date={selectedDate}
            bookings={bookings}
            schedule={schedule}
            onSelectBooking={handleSelectBooking}
          />
        )
      )}

      {/* Booking detail sheet */}
      <BookingDetailSheet
        booking={selectedBooking}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        userRole="MASTER"
        isSalonOwner={isSalonOwner}
        // Solo masters only — «Дублировать» opens the solo walk-in sheet (salon uses QuickAdd).
        onDuplicate={!isSalonOwner ? handleDuplicate : undefined}
      />

      {/* Quick-add booking sheet — salon owner only */}
      {isSalonOwner && profile?.id && (
        <QuickAddBookingSheet
          open={quickAddOpen}
          onOpenChange={setQuickAddOpen}
          startsAt={quickAddTime}
          salonMasterId={quickAddMasterId}
          salonResourceId={quickAddResourceId}
          masterId={profile.id}
        />
      )}

      {/* Walk-in sheet — solo master only (B6) */}
      {!isSalonOwner && (
        <WalkInBookingSheet
          open={walkInOpen}
          onOpenChange={(o) => { setWalkInOpen(o); if (!o) setWalkInPresetClient(null) }}
          startsAt={walkInTime}
          services={walkInServices}
          presetClient={walkInPresetClient}
        />
      )}

      {/* T2.1 — waitlist queue for the selected day (solo master, flag-gated). */}
      {!isSalonOwner && isWaitlistEnabled() && (
        <MasterWaitlistSheet
          open={waitlistOpen}
          onOpenChange={setWaitlistOpen}
          date={selectedDateStr}
          dateLabel={dateLabel}
        />
      )}
    </div>
  )
}

function CalendarSkeleton() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 size={24} className="animate-spin text-text-muted" />
      <p className="mt-2 text-sm text-text-muted">Загружаем календарь...</p>
    </div>
  )
}

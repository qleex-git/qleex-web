'use client'

import { FavoritePrompt } from '@/components/shared/FavoritePrompt'
import { Card } from '@/components/ui/card'
import { Check, CalendarPlus, CalendarClock, Gift } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Appointment summary rendered on the success screen + source for the .ics export. */
interface BookingDoneAppointment {
  /** Service (with variant, if any) — «Стрижка — Длинные». */
  serviceTitle: string
  /** Master display name — used in the calendar event description. */
  masterName: string
  /** Localised date («15 июня, воскресенье») for display. */
  slotDate: string
  /** Localised time range («10:00 – 11:00») for display. */
  slotTime: string
  /** Raw ISO start — for the calendar event. */
  startsAt: string
  /** Raw ISO end — for the calendar event. */
  endsAt: string
  /** Canonical «г. {city}, {address}» when the master exposes one. */
  address?: string
}

interface BookingStepDoneProps {
  masterId: string
  className?: string
  onClose: () => void
  onGoToBookings: () => void
  /** When present, renders the appointment summary + «Добавить в календарь». */
  appointment?: BookingDoneAppointment
  /**
   * The «сохранить в избранное» prompt favourites a PLATFORM master by id.
   * The salon flow's id is a salonMasterId (a different entity), so it opts out
   * with `showFavoritePrompt={false}` to avoid favouriting the wrong master.
   * Defaults to `true` — the master flow is unchanged.
   */
  showFavoritePrompt?: boolean
  /**
   * Pre-book the next visit while intent is at its peak. Optional on purpose: a flow that
   * cannot restart a booking (the salon flow) omits it rather than render a dead button.
   * No cadence is suggested — the model has no per-service repeat interval, and guessing
   * one from a single visit would be fiction. The visitor picks the date.
   */
  onBookAgain?: () => void
  /**
   * Invite-a-friend CTA. Same opt-in contract as [onBookAgain]: the flow passes it only
   * when the referral surface is actually reachable (NEXT_PUBLIC_REFERRAL_ENABLED), so the
   * success screen never renders a button that leads to a 404.
   */
  onInviteFriend?: () => void
}

// RFC 5545 date-time in UTC: 20250615T100000Z.
function toIcsUtc(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

// Escape a TEXT value per RFC 5545 §3.3.11 (backslash first, then comma/semicolon, then newline).
function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n')
}

// Build a minimal, universally-importable (Yandex / Apple / Google) .ics and download it.
// Mirrors the blob → object-URL → <a download> mechanism used by BookingDetailSheet's
// server-ICS button; here the ICS body is built client-side because the freshly-created
// booking id is not exposed to this step.
function downloadCalendar(appt: BookingDoneAppointment) {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Qleex//Booking//RU',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:qleex-${toIcsUtc(appt.startsAt)}@qleex.com`,
    `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
    `DTSTART:${toIcsUtc(appt.startsAt)}`,
    `DTEND:${toIcsUtc(appt.endsAt)}`,
    `SUMMARY:${escapeIcs(appt.serviceTitle)}`,
    ...(appt.address ? [`LOCATION:${escapeIcs(appt.address)}`] : []),
    `DESCRIPTION:${escapeIcs(`Запись к мастеру ${appt.masterName}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'qleex-zapis.ics'
  a.click()
  URL.revokeObjectURL(url)
}

export function BookingStepDone({ masterId, className, onClose, onGoToBookings, appointment, showFavoritePrompt = true, onBookAgain, onInviteFriend }: BookingStepDoneProps) {
  return (
    <div key="done" data-testid="booking-done" className={cn('flex flex-col items-center py-8', className)}>
      {/* Celebration zone — gradient checkmark with decorative blobs */}
      <div className="relative mb-6">
        {/* Decorative ambient glow behind checkmark */}
        <div
          className="absolute -inset-6 rounded-full opacity-20 blur-2xl"
          style={{ background: 'var(--gradient-brand)' }}
        />

        {/* Outer ring — subtle pulsing glow */}
        <div
          className="absolute -inset-3 rounded-full opacity-10"
          style={{
            background: 'var(--gradient-brand)',
            animation: 'pulse 2s ease-in-out infinite',
          }}
        />

        {/* Main checkmark circle */}
        <div
          className="relative flex h-20 w-20 items-center justify-center rounded-full motion-scale-in"
          style={{
            background: 'var(--gradient-brand)',
            boxShadow: '0 8px 32px rgba(var(--q-primary-rgb), 0.25), 0 4px 12px rgba(var(--q-accent-rgb), 0.15)',
          }}
        >
          <Check size={36} className="text-white" strokeWidth={3} />
        </div>
      </div>

      {/* Message — a status live-region so screen readers announce the success when the flow
          lands on this step (the confirmation was otherwise silent on step change). */}
      <div role="status" className="mb-6 text-center">
        <p className="font-display text-2xl font-semibold text-foreground">
          Запись подтверждена!
        </p>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-text-secondary">
          Мастер получит уведомление. Напоминание придёт автоматически.
        </p>
      </div>

      {/* Appointment summary + add-to-calendar (only when the flow threads the data) */}
      {appointment && (
        <div className="mb-6 w-full space-y-3">
          <Card asChild variant="flat" padding="sm" className="space-y-2.5 text-left">
          <dl>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-sm text-text-secondary">Услуга</dt>
              <dd className="text-right text-sm font-medium text-foreground">{appointment.serviceTitle}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-sm text-text-secondary">Дата</dt>
              <dd className="text-right text-sm font-medium text-foreground">{appointment.slotDate}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-sm text-text-secondary">Время</dt>
              <dd className="text-right text-sm font-medium text-foreground">{appointment.slotTime}</dd>
            </div>
            {appointment.address && (
              <div className="flex items-start justify-between gap-3">
                <dt className="text-sm text-text-secondary">Адрес</dt>
                <dd className="text-right text-sm font-medium text-foreground">{appointment.address}</dd>
              </div>
            )}
          </dl>
          </Card>
          <button
            type="button"
            data-testid="booking-done-calendar-btn"
            onClick={() => { if (appointment) downloadCalendar(appointment) }}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-border-interactive py-3 text-sm font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
          >
            <CalendarPlus size={16} />
            Добавить в календарь
          </button>
        </div>
      )}

      {/* Favorite prompt — master flow only (salonMasterId is not a favouritable master). */}
      {showFavoritePrompt && (
        <div className="mb-6 w-full">
          <FavoritePrompt masterId={masterId} />
        </div>
      )}

      {/* Buttons */}
      <div className="flex w-full flex-col gap-3">
        {onBookAgain && (
          <button
            type="button"
            data-testid="booking-done-again-btn"
            onClick={onBookAgain}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-border-interactive py-3.5 text-base font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
          >
            <CalendarClock size={16} />
            Записаться ещё раз
          </button>
        )}
        {/* Peak-goodwill moment for an invite. No discount is promised here on purpose —
            the referral page is where the reward's real (currently dormant) state is
            explained, and a success screen is the wrong place for a caveat paragraph. */}
        {onInviteFriend && (
          <button
            type="button"
            data-testid="booking-done-referral-btn"
            onClick={onInviteFriend}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-border-interactive py-3.5 text-base font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
          >
            <Gift size={16} />
            Пригласить друга
          </button>
        )}
        <button
          data-testid="booking-done-bookings-btn"
          className="w-full rounded-full bg-foreground py-3.5 text-base font-bold text-background transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
          onClick={onGoToBookings}
        >
          Мои записи
        </button>
        <button
          className="w-full rounded-full border border-border-interactive py-3.5 text-base font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
          onClick={onClose}
        >
          Закрыть
        </button>
      </div>
    </div>
  )
}

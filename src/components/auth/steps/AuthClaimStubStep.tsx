'use client'

import { Sparkles } from 'lucide-react'

interface AuthClaimStubStepProps {
  /** First name the master recorded (may be null for a phone-only walk-in). */
  name: string | null
  /** Non-cancelled bookings that will surface on confirm. */
  bookingCount: number
  onConfirm: (claim: boolean) => void
}

/** Russian plural for «запись»: 1 → запись, 2–4 → записи, else → записей. */
function pluralBookings(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'запись'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи'
  return 'записей'
}

/**
 * T2.4 — the «Вы [имя]?» plate. Shown during phone-OTP signup when the number matches an
 * off-platform record a master logged. The copy is deliberately written to read as a warm welcome
 * that EXPLAINS where the data came from (the master entered it when booking), never as surveillance:
 * the person is recognised because their master left this number, not because we tracked them.
 *
 * Privacy: only the first name + booking count are shown (the backend withholds the master / services
 * until the user confirms). «Да» records the claim intent (executed atomically on consent-complete);
 * «Нет» proceeds to normal registration and transfers nothing.
 */
export function AuthClaimStubStep({ name, bookingCount, onConfirm }: AuthClaimStubStepProps) {
  return (
    <>
      <div className="space-y-3 pt-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <Sparkles size={26} className="text-primary" />
        </div>
        <p className="font-display text-2xl font-semibold text-foreground break-words">
          {name ? (
            <>Вы <span className="text-primary">{name}</span>?</>
          ) : (
            <>Узнали вас 👋</>
          )}
        </p>
      </div>

      {/* Provenance + benefit — warm, explains the source of the data */}
      <div className="rounded-2xl border border-border-rest bg-surface-tinted/60 p-4 text-center text-sm leading-relaxed text-text-secondary">
        Ваш мастер оформил для вас запись в Qleex и оставил этот номер для связи — поэтому мы вас
        узнали.
        {bookingCount > 0 && (
          <>
            {' '}Подтвердите, что это вы, — и{' '}
            <span className="font-semibold text-foreground">
              {bookingCount}&nbsp;{pluralBookings(bookingCount)}
            </span>{' '}
            сразу появятся в приложении.
          </>
        )}
      </div>

      <div className="space-y-3">
        <button
          type="button"
          data-testid="auth-claim-yes-btn"
          onClick={() => onConfirm(true)}
          className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98]"
        >
          Да, это я
        </button>
        <button
          type="button"
          data-testid="auth-claim-no-btn"
          onClick={() => onConfirm(false)}
          className="w-full rounded-full border border-border-interactive bg-surface-base py-3.5 text-base font-semibold text-text-secondary transition-colors hover:bg-surface-tinted hover:text-foreground"
        >
          Нет, это не я
        </button>
      </div>

      {/* Anti-surveillance reassurance — the key non-creepy framing */}
      <p className="text-center text-xs leading-relaxed text-text-muted">
        Мы не собирали ваши данные заранее — этот номер оставил ваш мастер, когда записывал вас.
      </p>
    </>
  )
}

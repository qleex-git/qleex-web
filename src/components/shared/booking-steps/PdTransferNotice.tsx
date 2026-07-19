import { ShieldCheck } from 'lucide-react'

/**
 * 152-ФЗ ст.6 ч.1 п.5 — PD-transfer notice (contract performance).
 *
 * The client's PD-processing consent is captured once at registration (PD_CONSENT
 * click-wrap). Passing their name + phone to the master to render the booked service is
 * processing necessary for the performance of the contract, which needs no separate
 * consent — so we inform inline rather than gate the booking behind a checkbox.
 *
 * Extracted so the master (BookingStepConfirm) and salon (SalonBookingSheet) confirm steps
 * share ONE copy of this legally-sensitive string — it previously lived inline in both and
 * would drift silently if only one were edited.
 */
export function PdTransferNotice({ testId }: { testId?: string }) {
  return (
    <p
      data-testid={testId}
      className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-text-muted"
    >
      <ShieldCheck size={12} className="mt-0.5 shrink-0 text-primary" />
      <span>Подтверждая запись, вы соглашаетесь передать имя и телефон мастеру для оказания услуги.</span>
    </p>
  )
}

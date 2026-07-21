'use client'

import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ChevronLeft } from 'lucide-react'
import { track } from '@/lib/analytics'
import {
  BookingStepVariant,
  BookingStepDate,
  BookingStepSlot,
  BookingStepConfirm,
  BookingStepDone,
  StepProgressBar,
} from '@/components/shared/booking-steps'
import { useBookingFlow } from '@/components/shared/booking-steps/useBookingFlow'
import { EmailAddDialog } from '@/components/email/EmailAddDialog'
import { WaitlistSheet } from '@/components/shared/WaitlistSheet'
import { isWaitlistEnabled, isReferralEnabled } from '@/lib/features'
import { masterFullAddress } from '@/lib/location/master-address'
import { useWaitlistLateAuth } from '@/hooks/useWaitlistLateAuth'
import type { MasterProfile } from '@/types/api'
import type { Step } from '@/components/shared/booking-steps/types'
import { useState, useRef, useEffect, type RefObject } from 'react'
import { useRouter } from 'next/navigation'

export function BookingSheet({
  master,
  open,
  onOpenChange,
  triggerRef,
  initialServiceId,
}: {
  master: MasterProfile
  open: boolean
  onOpenChange: (v: boolean) => void
  triggerRef?: RefObject<HTMLElement | null>
  initialServiceId?: string
}) {
  const router = useRouter()
  const {
    currentStep,
    stepMotion,
    titles,
    contentRef,
    variantStep,
    dateStep,
    slotStep,
    waitlistContext,
    confirmStep,
    doneStep,
    showCloseAlert,
    onCloseAlertChange,
    confirmClose,
    handleOpenChange,
    handleBack,
    emailDialog,
  } = useBookingFlow({ master, open, onOpenChange, initialServiceId })

  // T2.1 — offer «встать в очередь» from the no-slots state.
  //
  // The auth term was REMOVED from this gate: hiding the CTA from anonymous visitors meant the
  // people most likely to be discovering this master had no way to signal demand at all. The
  // endpoint does require a user (WaitlistEntry.client is nullable=false; WaitlistController takes
  // a non-null @AuthenticationPrincipal), so instead of dangling a button that 401s we defer the
  // sign-in to the tap — the same C1 late-auth pattern as the slot-pick commit point.
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const { withAuth } = useWaitlistLateAuth()
  const canJoinWaitlist = isWaitlistEnabled() && !!waitlistContext

  // Merged date+time step: bring the inline slot list into view once a date is chosen.
  const slotSectionRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (currentStep === 'date' && dateStep.date) {
      slotSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [currentStep, dateStep.date])

  // The steps THIS booking will actually traverse — drives the progress bar's
  // denominator so it can't over- or under-report (see StepProgressBar docs):
  //  - 'service' only when the flow didn't open with a preselected service.
  //  - 'variant' only when the chosen service has variants (or we're on it).
  const stepOrder: Step[] = [
    ...(initialServiceId ? [] : ['service' as Step]),
    ...(variantStep.hasVariants || currentStep === 'variant' ? ['variant' as Step] : []),
    'date',
    'confirm',
    'done',
  ]

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={handleOpenChange}
        title={titles[currentStep]}
        context="booking"
        triggerRef={triggerRef}
        headerLeft={currentStep !== 'done' && currentStep !== 'service' ? (
          <button onClick={handleBack} aria-label="Назад" className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft size={18} />
          </button>
        ) : undefined}
      >
        <div ref={contentRef}>
          <StepProgressBar steps={stepOrder} currentStep={currentStep} />

          {currentStep === 'variant' && variantStep.hasVariants && (
            <BookingStepVariant
              variants={variantStep.variants}
              selected={variantStep.selected}
              onSelectVariant={variantStep.onSelectVariant}
              className={stepMotion.className}
            />
          )}

          {/* Merged date+time: calendar + the chosen day's slots on one screen (auth happens at slot-pick). */}
          {currentStep === 'date' && (
            <div className={stepMotion.className}>
              <BookingStepDate {...dateStep} />
              {dateStep.date && (
                <div ref={slotSectionRef} className="mt-6 border-t border-rest pt-5">
                  <h3 className="mb-3 font-display text-base font-semibold text-foreground">Выберите время</h3>
                  <BookingStepSlot
                    {...slotStep}
                    onJoinWaitlist={canJoinWaitlist ? () => withAuth(() => setWaitlistOpen(true)) : undefined}
                  />
                </div>
              )}
            </div>
          )}

          {currentStep === 'confirm' && confirmStep.viewModel && (
            <BookingStepConfirm
              viewModel={confirmStep.viewModel}
              payment={confirmStep.payment}
              paymentActions={confirmStep.paymentActions}
              clientRequest={confirmStep.clientRequest}
              isSubmitting={confirmStep.isSubmitting}
              isRedirecting={confirmStep.isRedirecting}
              serviceId={confirmStep.serviceId}
              masterId={confirmStep.masterId}
              onClientRequestChange={confirmStep.onClientRequestChange}
              onConfirm={confirmStep.onConfirm}
              className={stepMotion.className}
            />
          )}

          {currentStep === 'done' && (
            <BookingStepDone
              {...doneStep}
              // At the done step the selection is still in state, so confirmStep.viewModel
              // (localised copy) + slotStep.selectedSlot (raw ISO) + master (address) give
              // us everything the summary + .ics export need without a new flow contract.
              appointment={confirmStep.viewModel && slotStep.selectedSlot ? {
                serviceTitle: confirmStep.viewModel.variantName
                  ? `${confirmStep.viewModel.serviceTitle} — ${confirmStep.viewModel.variantName}`
                  : confirmStep.viewModel.serviceTitle,
                masterName: confirmStep.viewModel.masterName,
                slotDate: confirmStep.viewModel.slotDate,
                slotTime: confirmStep.viewModel.slotTime,
                startsAt: slotStep.selectedSlot.startsAt,
                endsAt: slotStep.selectedSlot.endsAt,
                address: masterFullAddress(master) ?? undefined,
              } : undefined}
              // Opt-in: only wired when the referral surface exists, so the button can
              // never lead to a notFound() page.
              onInviteFriend={isReferralEnabled() ? () => { onOpenChange(false); router.push('/profile/referrals') } : undefined}
              className={stepMotion.className}
            />
          )}
        </div>
      </ResponsiveSheet>

      <AlertDialog open={showCloseAlert} onOpenChange={onCloseAlertChange}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold">Закрыть запись?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-text-secondary">Выбранные данные будут сброшены.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              variant="ghost"
              onClick={() => track('close_confirmation_stayed', { step: currentStep })}
              className="rounded-xl font-semibold"
            >
              Остаться
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmClose}
              className="rounded-xl bg-primary font-semibold text-white hover:bg-primary/90"
            >
              Закрыть
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* PR-7 — opens when backend returns EMAIL_REQUIRED_FOR_BOOKING from createBooking. */}
      <EmailAddDialog
        open={emailDialog.open}
        onOpenChange={emailDialog.onOpenChange}
        onVerified={emailDialog.onVerified}
        reason={emailDialog.reason}
      />

      {/* T2.1 — join-the-queue sheet, opened from the no-slots state (flag + auth gated above). */}
      {canJoinWaitlist && waitlistContext && (
        <WaitlistSheet
          open={waitlistOpen}
          onOpenChange={setWaitlistOpen}
          masterId={waitlistContext.masterId}
          masterDisplayName={waitlistContext.masterDisplayName}
          serviceId={waitlistContext.serviceId}
          serviceName={waitlistContext.serviceName}
          desiredDate={waitlistContext.desiredDate}
        />
      )}
    </>
  )
}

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
} from '@/components/shared/booking-steps'
import { useBookingFlow } from '@/components/shared/booking-steps/useBookingFlow'
import { EmailAddDialog } from '@/components/email/EmailAddDialog'
import type { MasterProfile } from '@/types/api'
import type { Step } from '@/components/shared/booking-steps/types'
import type { RefObject } from 'react'

const STEP_ORDER: Step[] = ['variant', 'date', 'slot', 'confirm', 'done']

function StepProgressBar({ currentStep }: { currentStep: Step }) {
  const idx = STEP_ORDER.indexOf(currentStep)
  const progress = idx >= 0 ? ((idx + 1) / STEP_ORDER.length) * 100 : 0
  return (
    <div className="h-1 w-full rounded-full bg-surface-tinted overflow-hidden mb-3">
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{ width: `${progress}%`, background: 'var(--gradient-brand)' }}
      />
    </div>
  )
}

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
  const {
    currentStep,
    stepMotion,
    titles,
    contentRef,
    variantStep,
    dateStep,
    slotStep,
    confirmStep,
    doneStep,
    showCloseAlert,
    onCloseAlertChange,
    confirmClose,
    handleOpenChange,
    handleBack,
    emailDialog,
  } = useBookingFlow({ master, open, onOpenChange, initialServiceId })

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
          <StepProgressBar currentStep={currentStep} />

          {currentStep === 'variant' && variantStep.hasVariants && (
            <BookingStepVariant
              variants={variantStep.variants}
              selected={variantStep.selected}
              onSelectVariant={variantStep.onSelectVariant}
              className={stepMotion.className}
            />
          )}

          {currentStep === 'date' && (
            <BookingStepDate
              {...dateStep}
              className={stepMotion.className}
            />
          )}

          {currentStep === 'slot' && (
            <BookingStepSlot
              {...slotStep}
              className={stepMotion.className}
            />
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
    </>
  )
}

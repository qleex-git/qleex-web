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
  BookingStepServices,
  BookingStepVariant,
  BookingStepDate,
  BookingStepSlot,
  BookingStepConfirm,
  BookingStepDone,
} from '@/components/shared/booking-steps'
import { useBookingFlow } from '@/components/shared/booking-steps/useBookingFlow'
import type { MasterProfile } from '@/types/api'
import type { RefObject } from 'react'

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
    servicesStep,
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
  } = useBookingFlow({ master, open, onOpenChange, initialServiceId })

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={handleOpenChange}
        title={titles[currentStep]}
        context="booking"
        triggerRef={triggerRef}
      >
        <div ref={contentRef}>
          {currentStep !== 'done' && currentStep !== 'service' && (
            <div className="pb-2">
              <button onClick={handleBack} aria-label="Назад" className="flex size-11 items-center justify-center rounded-lg hover:bg-muted transition-colors duration-[--duration-micro]">
                <ChevronLeft size={18} />
              </button>
            </div>
          )}

          {currentStep === 'service' && (
            <BookingStepServices
              {...servicesStep}
              className={stepMotion.className}
            />
          )}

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
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Закрыть запись?</AlertDialogTitle>
            <AlertDialogDescription>Выбранные данные будут сброшены.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => track('close_confirmation_stayed', { step: currentStep })}>
              Остаться
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmClose}>
              Закрыть
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

'use client'

import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { BottomSheet } from '@/components/shared/BottomSheet'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import { VisuallyHidden } from 'radix-ui'
import { useAuthFlow } from '@/hooks/useAuthFlow'
import { useHostContext } from '@/hooks/useHostContext'
import { useTMA } from '@/hooks/useTelegramApp'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { isTelegramAuthEnabled } from '@/lib/features'
import type { AccountContext } from '@/lib/account-context'
import {
  AuthIdentifierStep,
  AuthOtpStep,
  AuthClaimStubStep,
  AuthConsentStep,
  AuthNameStep,
  AuthMagicLinkStep,
  AuthMagicLinkSentStep,
} from '@/components/auth/steps'

interface AuthSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  registrationContext: AccountContext
  onComplete: (() => void) | null
}

/* ── Step progress dots ───────────────────────────────────────────── */

const DOT_STEPS = ['identifier', 'otp', 'consent', 'name'] as const // visual dots (telegram-otp shares the OTP dot)

function StepDots({ step }: { step: string }) {
  // telegram-otp shares the OTP dot; claim-stub (T2.4) is an interstitial before consent so it shares
  // the consent dot; magic-link / magic-link-sent are an alternative branch off identifier (the user
  // finishes via the email link), so they map to the identifier dot rather than leaving every dot unlit.
  const currentIdx = step === 'telegram-otp'
    ? 1
    : step === 'claim-stub'
      ? 2
      : step === 'magic-link' || step === 'magic-link-sent'
        ? 0
        : DOT_STEPS.indexOf(step as typeof DOT_STEPS[number])

  return (
    <div className="flex items-center justify-center gap-2 py-3">
      {DOT_STEPS.map((s, i) => (
        <div
          key={s}
          className={cn(
            'h-1.5 rounded-full transition-all duration-500',
            i <= currentIdx
              ? 'w-6 bg-primary'
              : 'w-1.5 bg-border-rest',
          )}
        />
      ))}
    </div>
  )
}

/* ── Mobile shell (bottom sheet) ──────────────────────────────────── */

/**
 * The Yandex SmartCaptcha challenge overlay is appended to <body>, OUTSIDE the
 * Radix dialog. So clicking it counts as an "interact outside" and would dismiss
 * the dialog. Guard against that: prevent the default close when the interaction
 * target lives inside `.SmartCaptcha-Overlay`. The dialog stays MODAL (keeps its
 * dim backdrop + nice UX); `pointer-events:auto` on the overlay (globals.css)
 * defeats the modal body lock so the challenge is still clickable/typeable, and
 * Radix's focus-trap ignores cross-origin iframe focus (null relatedTarget), so
 * typing into the challenge works.
 */
function keepOpenForCaptcha(e: { detail?: { originalEvent?: Event }; preventDefault: () => void }) {
  const t = e.detail?.originalEvent?.target as HTMLElement | null | undefined
  if (t?.closest?.('.SmartCaptcha-Overlay')) e.preventDefault()
}

function AuthShellMobile({ open, onOpenChange, step, children }: { open: boolean; onOpenChange: (open: boolean) => void; step: string; children: ReactNode }) {
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Авторизация"
      titleHidden
      // The old Radix sheet drew a decorative bar that LOOKED like a grab
      // handle and did nothing. Now the sheet really is draggable, so the
      // affordance is the drawer's own grabber and this one goes away rather
      // than sitting next to it promising a second gesture.
      // The brand hairline is drawn as a pseudo-element on the panel itself so
      // it stays welded to the rounded top EDGE. As a normal child it would
      // render below vaul's grab handle — the handle is the first thing
      // DrawerContent puts in the box — which reads as a stray rule across the
      // sheet rather than as the sheet's own edge.
      className={cn(
        'data-[vaul-drawer-direction=bottom]:max-h-[85svh]',
        "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:rounded-t-3xl before:bg-[image:var(--gradient-brand)] before:content-['']",
      )}
      bodyClassName="px-0 pb-0"
      // The body of this sheet is a FORM — phone field, OTP boxes, consent
      // checkboxes, a date picker — not a list. A drag that begins on it is
      // overwhelmingly a mis-swipe while typing, and the cost of reading it as
      // "dismiss" is a discarded auth funnel (and, upstream, a discarded
      // booking). Dragging therefore lives on vaul's grabber ALONE: the
      // step-dots strip goes through BottomSheet's `stickyTop`, which is
      // unconditionally `data-vaul-no-drag`, so the sheet does not follow a
      // thumb started on the dots either. That is the safer of the two — the
      // dots sit right under the grabber, where a mis-swipe is likeliest — so
      // it is the comment that was wrong, not the behaviour. The close button,
      // Escape and the overlay are untouched.
      dragFromHandleOnly
      onInteractOutside={keepOpenForCaptcha}
      // Pinned above the scroller, so the progress dots stay visible on the
      // tall steps (consent, name + demographics) instead of scrolling away.
      stickyTop={<StepDots step={step} />}
    >
      <div className="min-h-[420px] px-7 pb-[calc(1.75rem+var(--sai-bottom))] space-y-5">
        {children}
      </div>
    </BottomSheet>
  )
}

/* ── Desktop shell (centered dialog) ──────────────────────────────── */

function AuthShellDesktop({ open, onOpenChange, step, children }: { open: boolean; onOpenChange: (open: boolean) => void; step: string; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={keepOpenForCaptcha}
        className="sm:max-w-md p-0 overflow-hidden rounded-2xl border border-border-rest"
      >
        {/* Gradient accent line */}
        <div
          className="h-[2px]"
          style={{ background: 'var(--gradient-brand)' }}
        />

        {/* Close — mirror of the step's back button: same row, same size, same
            hover/press darkening, so the two controls don't look different. top-16
            (64px) matches where the back button lands under the gradient line +
            StepDots + the DialogContent `grid gap-4` spacing (measured on prod). */}
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Закрыть"
          className="absolute right-7 top-16 flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted hover:text-foreground"
        >
          <X size={20} />
        </button>

        <StepDots step={step} />

        <VisuallyHidden.Root>
          <DialogTitle>Авторизация</DialogTitle>
        </VisuallyHidden.Root>

        <div className="min-h-[420px] px-7 pb-7 space-y-5">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ── Main AuthSheet ───────────────────────────────────────────────── */

export function AuthSheet({
  open,
  onOpenChange,
  registrationContext,
  onComplete,
}: AuthSheetProps) {
  const ctx = useHostContext()
  const { isTMA } = useTMA()
  const isDesktop = useMediaQuery('(min-width: 768px)')

  const flow = useAuthFlow({
    registrationContext,
    onComplete: () => {
      onOpenChange(false)
      onComplete?.()
    },
  })

  useEffect(() => {
    if (open) {
      flow.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const authContent = (
    <>
      {flow.step === 'identifier' && (
        <AuthIdentifierStep
          viewModel={{
            mode: flow.mode,
            ctx,
            loading: flow.loading,
            canSubmitOtp: flow.canSubmitOtp,
            phone: flow.phone,
            phoneReady: flow.phoneReady,
            emailForm: flow.emailForm,
          }}
          telegram={{ available: !isTMA && isTelegramAuthEnabled(), loading: flow.telegramLoading }}
          turnstile={{
            token: flow.turnstileToken,
            onSuccess: flow.setTurnstileToken,
            onExpire: () => flow.setTurnstileToken(null),
            registerExecute: flow.registerCaptchaExecute,
          }}
          onModeSwitch={flow.switchMode}
          onSubmitPhone={flow.submitPhone}
          onSubmitEmail={flow.submitEmail}
          onStartTelegram={flow.startTelegramLogin}
          onPhoneChange={flow.setPhone}
          onPhoneReady={flow.setPhoneReady}
          onBack={() => onOpenChange(false)}
          onGoMagicLink={flow.goToMagicLink}
        />
      )}

      {flow.step === 'magic-link' && (
        <AuthMagicLinkStep
          emailForm={flow.emailForm}
          loading={flow.loading}
          canSubmit={flow.canSubmitOtp}
          turnstile={{
            token: flow.turnstileToken,
            onSuccess: flow.setTurnstileToken,
            onExpire: () => flow.setTurnstileToken(null),
            registerExecute: flow.registerCaptchaExecute,
          }}
          onSubmit={flow.submitMagicLink}
          onBack={flow.handleMagicLinkBack}
        />
      )}

      {flow.step === 'magic-link-sent' && (
        <AuthMagicLinkSentStep
          email={flow.identifier}
          onBack={flow.handleMagicLinkBack}
          onResend={flow.resendMagicLink}
        />
      )}

      {flow.step === 'otp' && (
        <AuthOtpStep
          channel={{ kind: flow.mode === 'phone' ? 'phone' : 'email', identifier: flow.identifier }}
          otpForm={flow.otpForm}
          loading={flow.loading}
          onSubmit={flow.submitOtp}
          onBack={flow.handleOtpBack}
          onResend={flow.resendOtp}
        />
      )}

      {/* Same component, telegram channel. The identifier here is the opaque
          sessionToken, so the channel union deliberately carries none — see
          AuthOtpStep's OtpChannel doc. Step name stays 'telegram-otp' because
          StepDots (above) maps it onto the shared OTP dot. */}
      {flow.step === 'telegram-otp' && (
        <AuthOtpStep
          channel={{ kind: 'telegram' }}
          otpForm={flow.otpForm}
          loading={flow.loading}
          onSubmit={flow.submitTelegramOtp}
          onBack={flow.handleOtpBack}
          onResend={flow.startTelegramLogin}
        />
      )}

      {flow.step === 'claim-stub' && flow.claimableStub && (
        <AuthClaimStubStep
          name={flow.claimableStub.name ?? null}
          bookingCount={flow.claimableStub.bookingCount}
          onConfirm={flow.confirmClaim}
        />
      )}

      {flow.step === 'consent' && (
        <AuthConsentStep
          legalAcceptance={flow.legalAcceptance}
          birthDate={flow.demographics.birthDate}
          loading={flow.loading}
          onLegalAcceptanceChange={flow.setLegalAcceptance}
          onBirthDateChange={flow.setBirthDate}
          onSubmit={flow.submitConsent}
          onBack={flow.handleConsentBack}
        />
      )}

      {flow.step === 'name' && (
        <AuthNameStep
          name={flow.nameValue}
          loading={flow.loading}
          demographics={flow.demographics}
          onNameChange={flow.setNameValue}
          onDemographicsChange={flow.setDemographics}
          onSubmit={flow.submitName}
        />
      )}
    </>
  )

  const Shell = isDesktop ? AuthShellDesktop : AuthShellMobile

  return (
    <Shell open={open} onOpenChange={onOpenChange} step={flow.step}>
      {authContent}
    </Shell>
  )
}

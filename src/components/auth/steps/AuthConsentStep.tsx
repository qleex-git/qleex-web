'use client'

import { useEffect, useRef } from 'react'
import {
  LegalAcceptanceCheckboxes,
  type LegalAcceptanceState,
} from '@/components/auth/LegalAcceptanceCheckboxes'

interface AuthConsentStepProps {
  legalAcceptance: LegalAcceptanceState
  loading: boolean
  onLegalAcceptanceChange: (next: LegalAcceptanceState) => void
  onSubmit: () => void
  onBack: () => void
}

/**
 * Stage 2 of the two-stage registration flow — rendered ONLY for new users
 * after a successful OTP verify returns `result: "registration_pending"`.
 *
 * Returning users never see this screen: their tokens come back from verify
 * directly and they go straight to home.
 *
 * 152-ФЗ ст.9 affirmative-act consent collected here:
 *  - TERMS, PRIVACY, PD_CONSENT, AGE_DECLARATION (mandatory)
 *  - MARKETING (optional, default false per 38-ФЗ ст.18)
 *
 * Marketing opt-in is bundled into the `/auth/registration/complete` POST
 * body (NOT a separate fire-and-forget call) — server commits the marketing
 * decision in the same transaction as user creation, so no drift between
 * auth state and consent state.
 *
 * Focus management on mount per WCAG 2.1 § 3.2.1 — the heading receives
 * focus when the step appears so screen readers announce the context shift.
 */
export function AuthConsentStep({
  legalAcceptance,
  loading,
  onLegalAcceptanceChange,
  onSubmit,
  onBack,
}: AuthConsentStepProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const submitDisabled = loading || !legalAcceptance.ready

  return (
    <>
      <div className="space-y-2 pt-2 text-center">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-2xl font-semibold text-foreground outline-none"
        >
          Создание аккаунта
        </h2>
        <p className="text-sm text-text-secondary">
          Ещё один шаг — подтвердите согласия.
        </p>
      </div>

      <div className="space-y-5">
        <LegalAcceptanceCheckboxes
          value={legalAcceptance}
          onChange={onLegalAcceptanceChange}
        />

        <button
          data-testid="auth-consent-submit-btn"
          disabled={submitDisabled}
          onClick={onSubmit}
          className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Создаём...' : 'Создать аккаунт'}
        </button>

        <button
          data-testid="auth-consent-back-btn"
          onClick={onBack}
          className="w-full text-center text-sm text-text-muted hover:text-foreground transition-colors"
        >
          Назад
        </button>
      </div>
    </>
  )
}

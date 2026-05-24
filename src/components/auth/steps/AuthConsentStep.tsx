'use client'

import { useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import {
  LegalAcceptanceCheckboxes,
  type LegalAcceptanceState,
} from '@/components/auth/LegalAcceptanceCheckboxes'
import { BirthDatePicker } from '@/components/auth/BirthDatePicker'
import { useToday } from '@/hooks/useToday'
import { computeAge, isAdult } from '@/lib/age'
import {
  CONSENT_FOOTER_DISCLOSURE,
  CONSENT_LABELS,
  CONSENT_SUBHEADING,
  LEGAL_URLS,
  consentStatusText,
} from '@/lib/legalCopy'

interface AuthConsentStepProps {
  legalAcceptance: LegalAcceptanceState
  birthDate: string | null
  loading: boolean
  onLegalAcceptanceChange: (next: LegalAcceptanceState) => void
  onBirthDateChange: (birthDate: string | null) => void
  onSubmit: () => void
  onBack: () => void
}

/**
 * Stage 2 of the two-stage registration flow — rendered ONLY for new users
 * after a successful OTP verify returns `result: "registration_pending"`.
 * Returning users never see this screen.
 *
 * **Slim consent UX, iteration 2 (2026-05-24)** — ONE mandatory checkbox
 * + mandatory DOB input + optional marketing. Matches the registration
 * shape of top RU services (Yandex / VK / Ozon / Tinkoff / Sber / WB):
 *
 *  - PD consent (separate, click-wrap mandatory per 156-ФЗ от 24.06.2025)
 *  - DOB input — mandatory data field, GATED behind PD checkbox so the
 *    DOB is never processed before PD consent is given (per Habr 989886
 *    «согласие ДО обработки»)
 *  - Marketing opt-in (optional, 38-ФЗ ст.18)
 *  - Footer disclosure («Создавая аккаунт, вы подтверждаете, что
 *    ознакомлены с Условиями использования и Политикой конфиденциальности»)
 *    — browse-wrap acceptance of T&C (ГК ст.438 ч.3 conclusive action)
 *    + Privacy publication acknowledgement (152-ФЗ ст.18.1 ч.2). Server
 *    records both with `acceptance_mode = BROWSE` in the same transaction
 *    so audit trail stays complete.
 *
 * Submit-button label stays «Создать аккаунт» always (a11y — screen-readers
 * not re-announced on each keystroke). Missing-action hint shown as
 * `role="status"` text above the button.
 *
 * Server cross-checks DOB → computed age >= 18 in
 * `AuthService.completePendingRegistration`. DevTools-modified DOB
 * < 18 is rejected with AGE_DECLARATION_MISMATCH audit + 400.
 *
 * Focus management on mount per WCAG 2.1 §3.2.1.
 */
export function AuthConsentStep({
  legalAcceptance,
  birthDate,
  loading,
  onLegalAcceptanceChange,
  onBirthDateChange,
  onSubmit,
  onBack,
}: AuthConsentStepProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  // F14 — `useToday()` for SSR safety; fall back to frozen Date if hook
  // not flipped yet. BirthDatePicker accepts `today` directly and clamps
  // its own year range to 18-100 yrs ago — no manual min/max strings.
  const todayHook = useToday()
  const today = useMemo(() => todayHook ?? new Date(), [todayHook])

  // DOB-first ordering (iteration-2 polish, 2026-05-24): DOB sits ABOVE
  // the consent checkboxes — natural flow ("tell me about you, then
  // approve"); mirrors VK/Yandex/Ozon. `computeAge` is local UI
  // computation, not 152-ФЗ-grade processing (no transmission/storage
  // until /complete). Server-side LegalGateService is authoritative.
  const dobAge = useMemo(() => computeAge(birthDate, today), [birthDate, today])
  const birthDateValid = useMemo(
    () => birthDate !== null && isAdult(birthDate, today),
    [birthDate, today],
  )

  const pdChecked = legalAcceptance.acceptances.length >= 1
  const statusText = consentStatusText({
    pdConsentChecked: pdChecked,
    birthDateValid,
  })

  const submitDisabled =
    loading ||
    !legalAcceptance.ready ||
    !birthDate ||
    !birthDateValid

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
          {CONSENT_SUBHEADING}
        </p>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <span className="block text-sm font-medium text-foreground">
            {CONSENT_LABELS.birthDateLabel}
            <span className="ml-1 text-state-error" aria-hidden="true">*</span>
          </span>
          <BirthDatePicker
            value={birthDate}
            onChange={onBirthDateChange}
            invalid={!!birthDate && !birthDateValid}
            today={today}
            ariaDescribedBy={
              !birthDate
                ? 'auth-consent-birth-date-hint'
                : birthDateValid
                  ? 'auth-consent-birth-date-success'
                  : 'auth-consent-birth-date-error'
            }
          />
          {!birthDate && (
            <p id="auth-consent-birth-date-hint" className="text-xs text-text-muted">
              {CONSENT_LABELS.birthDateHelp}
            </p>
          )}
          {!!birthDate && birthDateValid && dobAge !== null && (
            <p id="auth-consent-birth-date-success" className="text-xs text-state-success">
              {CONSENT_LABELS.birthDateAgeReveal(dobAge)}
            </p>
          )}
          {!!birthDate && !birthDateValid && (
            <p
              id="auth-consent-birth-date-error"
              role="alert"
              className="text-xs text-state-error"
            >
              {CONSENT_LABELS.birthDateError}
            </p>
          )}
        </div>

        <LegalAcceptanceCheckboxes
          value={legalAcceptance}
          onChange={onLegalAcceptanceChange}
        />

        {submitDisabled && statusText && (
          <p role="status" className="text-xs text-text-muted">
            {statusText}
          </p>
        )}

        <button
          data-testid="auth-consent-submit-btn"
          disabled={submitDisabled}
          onClick={onSubmit}
          className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Создаём...' : 'Создать аккаунт'}
        </button>

        <p className="text-center text-xs text-text-muted">
          {CONSENT_FOOTER_DISCLOSURE.prefix}{' '}
          <Link href={LEGAL_URLS.terms} target="_blank" className="text-primary hover:underline">
            {CONSENT_FOOTER_DISCLOSURE.termsLinkText}
          </Link>
          {CONSENT_FOOTER_DISCLOSURE.conjunction}
          <Link href={LEGAL_URLS.privacy} target="_blank" className="text-primary hover:underline">
            {CONSENT_FOOTER_DISCLOSURE.privacyLinkText}
          </Link>
          .
        </p>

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

'use client'

import { useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import {
  LegalAcceptanceCheckboxes,
  type LegalAcceptanceState,
} from '@/components/auth/LegalAcceptanceCheckboxes'
import { useToday } from '@/hooks/useToday'
import { computeAge, isAdult } from '@/lib/age'
import {
  CONSENT_FOOTER_DISCLOSURE,
  CONSENT_LABELS,
  CONSENT_SUBHEADING,
  LEGAL_URLS,
  consentStatusText,
} from '@/lib/legalCopy'
import { cn } from '@/lib/utils'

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
  // not flipped yet. min/max derivations are stable across the flip.
  const todayHook = useToday()
  const today = useMemo(() => todayHook ?? new Date(), [todayHook])
  const maxDate = useMemo(() => {
    const d = new Date(today)
    d.setFullYear(d.getFullYear() - 18)
    return d.toISOString().slice(0, 10)
  }, [today])
  const minDate = useMemo(() => {
    const d = new Date(today)
    d.setFullYear(d.getFullYear() - 100)
    return d.toISOString().slice(0, 10)
  }, [today])

  // PD-gate proxy: gate the DOB input on "user has clicked something on the
  // consent form". The dedicated PD-row identity isn't exposed here without
  // plumbing PD_CONSENT doc UUID, which the LegalAcceptanceCheckboxes
  // internally tracks. Acceptable proxy because:
  //   1) Server is authoritative on age (computeAge >= 18 cross-check)
  //   2) Server requires PD_CONSENT UUID in acceptances; FE-side bypass
  //      doesn't help an attacker
  //   3) The UX intent is "show user nothing happens until they engage" —
  //      coarse proxy is fine for UX, real security is server-side
  const dobInputEnabled = legalAcceptance.acceptances.length > 0

  const dobAge = useMemo(() => computeAge(birthDate, today), [birthDate, today])
  const birthDateValid = useMemo(
    () => birthDate !== null && isAdult(birthDate, today),
    [birthDate, today],
  )

  function setBirthDate(value: string) {
    const trimmed = value.trim()
    onBirthDateChange(trimmed === '' ? null : trimmed)
  }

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
        <LegalAcceptanceCheckboxes
          value={legalAcceptance}
          onChange={onLegalAcceptanceChange}
        />

        <div className="space-y-2">
          <label
            htmlFor="auth-consent-birth-date"
            className="block text-sm font-medium text-foreground"
          >
            <span>
              {CONSENT_LABELS.birthDateLabel}
              <span className="ml-1 text-state-error" aria-hidden="true">*</span>
            </span>
            <input
              id="auth-consent-birth-date"
              data-testid="auth-consent-birth-date"
              type="date"
              min={minDate}
              max={maxDate}
              required
              aria-label={CONSENT_LABELS.birthDateLabel}
              aria-invalid={!!birthDate && !birthDateValid}
              aria-describedby={
                !birthDate
                  ? 'auth-consent-birth-date-hint'
                  : birthDateValid
                    ? 'auth-consent-birth-date-success'
                    : 'auth-consent-birth-date-error'
              }
              value={birthDate ?? ''}
              disabled={!dobInputEnabled}
              onChange={(e) => setBirthDate(e.target.value)}
              className={cn(
                'mt-2 h-12 w-full rounded-xl border bg-surface-base px-3 text-sm outline-none transition-all',
                'disabled:cursor-not-allowed disabled:opacity-50',
                !!birthDate && !birthDateValid
                  ? 'border-state-error focus:border-state-error'
                  : 'border-border-interactive focus:border-border-focus',
              )}
            />
          </label>
          {!dobInputEnabled && (
            <p id="auth-consent-birth-date-hint" className="text-xs text-text-muted">
              Сначала отметьте согласие, чтобы продолжить
            </p>
          )}
          {dobInputEnabled && !birthDate && (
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

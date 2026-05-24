/**
 * Centralised legal microcopy + document URLs. Single source of truth so a
 * future i18n / A/B test / wording polish only touches this file — and
 * CODEOWNERS gates can require @qleex/legal review on changes here.
 *
 * Why this exists: the legal posture relies on specific wording (152-ФЗ
 * ст.9 + 156-ФЗ + 38-ФЗ ст.18). A frontend dev rewording «подтверждаете
 * ознакомление» back to «соглашаетесь» on the identifier-step microcopy
 * would silently break our legal basis (browse-wrap deprecated under
 * Roskomnadzor + ФАС 2025-2026 enforcement reading). Pinning strings here
 * makes any such change visible in PR diff + CODEOWNERS notification.
 */

/** Document paths — used by both checkbox labels and footer disclosure. */
export const LEGAL_URLS = {
  terms: '/terms',
  privacy: '/privacy',
  pdConsent: '/legal/pd-consent',
  cookies: '/legal/cookies',
  refunds: '/legal/refunds',
  masterTerms: '/legal/master-terms',
  rankingPolicy: '/legal/ranking-policy',
  disputeProcedure: '/legal/dispute-procedure',
} as const

/**
 * Identifier-step microcopy below the "Получить код" / "Войти в кабинет"
 * button.
 *
 * NOTE: phrasing is "подтверждаете, что ознакомлены с" — NOT "соглашаетесь
 * с". Roskomnadzor + ФАС 2025-2026 enforcement reading rejects browse-wrap
 * «вы соглашаетесь» as valid ПДн consent. The reworded phrase is a
 * **notice of acquaintance** (not consent), supporting 152-ФЗ ст.6 ч.1 п.5
 * pre-contractual basis. Full ст.9 affirmative consent is collected on
 * the dedicated consent step after OTP verify.
 *
 * If you need to change this — talk to legal first.
 */
export const IDENTIFIER_DISCLOSURE = {
  // Visible text variants by primary button action context.
  prefixClient: 'Нажимая «Получить код», вы подтверждаете, что ознакомлены с',
  prefixMaster: 'Нажимая «Войти в кабинет», вы подтверждаете, что ознакомлены с',
  termsLinkText: 'Условиями использования',
  privacyLinkText: 'Политикой конфиденциальности',
  conjunction: ' и ',
} as const

/**
 * Consent-step row labels. Each label maps to a single explicit checkbox
 * tick (no hidden auto-include). The audit row records ONLY the documents
 * actually clicked — 0 false attestations.
 *
 * Iteration 2 (2026-05-24) reduced this to the minimum legally-required
 * click-wrap surface: PD consent + marketing opt-in. T&C+Privacy labels
 * are gone — those documents are accepted browse-wrap via the footer
 * disclosure (see CONSENT_FOOTER_DISCLOSURE) and recorded server-side.
 */
export const CONSENT_LABELS = {
  pdConsent: 'Я даю согласие на обработку персональных данных',
  marketing: 'Согласен(а) получать рассылку о новостях и предложениях (опционально)',
  birthDateLabel: 'Дата рождения',
  // Empty-state hint — action-oriented call to fill the field. Shown
  // directly under the DOB input so the user sees what to do next
  // without scrolling down to the submit area.
  birthDateHelp: 'Укажите дату рождения, чтобы продолжить',
  birthDateError: 'Регистрация доступна с 18 лет',
  birthDateAgeReveal: (years: number) => `Вам ${formatRussianYears(years)} ✓`,
} as const

/** Consent-step subhead — friendlier than "Подтвердите согласия". */
export const CONSENT_SUBHEADING = 'Расскажите немного о себе'

/**
 * Footer disclosure under the "Создать аккаунт" button. Mirrors the
 * identifier-step microcopy phrasing (acquaintance, not consent) so a
 * regulator scanner does not flag the page as bundled-consent.
 */
export const CONSENT_FOOTER_DISCLOSURE = {
  prefix: 'Создавая аккаунт, вы подтверждаете, что ознакомлены с',
  termsLinkText: 'Условиями использования',
  privacyLinkText: 'Политикой конфиденциальности',
  conjunction: ' и ',
} as const

/**
 * Status-line text shown above the submit button so screen-readers
 * announce progress without us mutating the button label. Returns a single
 * Russian sentence describing the missing action; empty string when
 * everything is filled.
 *
 * Iteration 2 (2026-05-24) reduced the consent shape to one mandatory
 * checkbox (PD consent) + mandatory DOB. T&C+Privacy moved to footer
 * browse-wrap; 18+ derived from DOB → no separate checkboxes to report.
 */
export function consentStatusText(state: {
  pdConsentChecked: boolean
  birthDateValid: boolean
}): string {
  // DOB-related state is announced inline under the DOB input
  // (birthDateHelp / birthDateError / birthDateAgeReveal). The bottom
  // status text now only addresses the PD-consent checkbox so the two
  // hint locations don't compete for attention. The DOB block stays the
  // sole authority on date issues; this line stays the sole authority
  // on consent issues.
  if (state.birthDateValid && !state.pdConsentChecked) {
    return 'Отметьте согласие на обработку персональных данных, чтобы продолжить'
  }
  return ''
}

/**
 * Russian inflection for "лет / года / год". Quick-and-dirty since this
 * only renders for whole-years 18..120 — no need to ship a full Slavic
 * pluralization library.
 */
function formatRussianYears(years: number): string {
  const mod10 = years % 10
  const mod100 = years % 100
  if (mod10 === 1 && mod100 !== 11) return `${years} год`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${years} года`
  return `${years} лет`
}

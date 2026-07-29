import type React from 'react'

/**
 * Phase C4.5 — extracted from MasterAuthPage 615-LoC monolith.
 *
 * Pure factory for the 3 event handlers a 6-digit OTP-fields component
 * needs: `onChange` (per-input digit + auto-advance), `onKeyDown`
 * (Backspace → focus previous), `onPaste` (full-code paste → split + fill +
 * complete callback).
 *
 * Stateless / closure-only — no React state of its own. Takes the parent
 * component's values + setter + refs + completion callback so it can be
 * reused across `MasterAuthPage`, `AdminAuthPage`, `SupportAuthPage`,
 * and any future OTP-bearing surface without duplicating the
 * single-input arithmetic.
 *
 * Contract:
 *  - Single-digit input only (`/^\d?$/` regex) — rejects non-digits.
 *  - Auto-advance fires only on a non-empty input (so backspace clears
 *    without jumping forward).
 *  - Completion callback fires when the 6th input becomes non-empty
 *    AND the joined string is 6 chars.
 *  - Paste handler strips non-digits before splitting; only fires
 *    completion when 6 digits land.
 */
export function makeOtpHandlers(
  values: string[],
  setValues: (v: string[]) => void,
  refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
  onComplete: (code: string) => void,
) {
  return {
    onChange(index: number, value: string) {
      if (!/^\d?$/.test(value)) return
      const next = [...values]
      next[index] = value
      setValues(next)
      if (value && index < 5) refs.current[index + 1]?.focus()
      if (value && index === 5) {
        const code = next.join('')
        if (code.length === 6) onComplete(code)
      }
    },
    onKeyDown(index: number, e: React.KeyboardEvent) {
      if (e.key === 'Backspace' && !values[index] && index > 0) refs.current[index - 1]?.focus()
    },
    onPaste(e: React.ClipboardEvent) {
      e.preventDefault()
      const paste = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
      if (paste.length === 6) {
        setValues(paste.split(''))
        refs.current[5]?.focus()
        onComplete(paste)
      }
    },
  }
}

// Re-exported for the surfaces that already import it from here. The
// implementation moved to lib/email so the client sheet + admin/support pages
// share ONE normalising validator (a raw trailing space from a mobile keyboard
// suggestion used to silently dead-lock the "Получить код" button).
export { isValidEmail } from '@/lib/email'

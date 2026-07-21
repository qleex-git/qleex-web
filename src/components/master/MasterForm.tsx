'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'
import { Textarea } from '@/components/ui/textarea'
import { ChevronDown } from 'lucide-react'

/* ── Field ↔ control error wiring ──
 *
 * `Field` owns the message, the controls (`FormInput` / `FormTextarea` /
 * `FormSelect`) own `aria-invalid` / `aria-describedby`. They are sibling-ish
 * (control is a child of Field), so the id travels via context instead of every
 * call-site having to invent and thread one. Net effect: a `<Field error=...>`
 * that already renders a message now automatically makes its control
 * programmatically invalid and pointed at that message — no consumer changes.
 */
interface FieldErrorContextValue {
  errorId: string
  hasError: boolean
}

const FieldErrorContext = React.createContext<FieldErrorContextValue | null>(null)

/**
 * Returns the aria props a Field-hosted control should carry. `localError` is
 * the control's own boolean `error` prop — it still flips `aria-invalid` even
 * when the surrounding Field has no message to describe it with.
 */
function useFieldAria(localError?: boolean, callerDescribedBy?: string) {
  const ctx = React.useContext(FieldErrorContext)
  const wired = ctx?.hasError ? fieldErrorProps(true, ctx.errorId) : null
  // Merge rather than replace — a control can legitimately have both a hint and
  // an error description.
  const describedBy =
    [wired?.['aria-describedby'], callerDescribedBy].filter(Boolean).join(' ') || undefined
  return {
    'aria-invalid': wired?.['aria-invalid'] ?? (localError || undefined),
    'aria-describedby': describedBy,
  }
}

/* ── Section Card — wraps a group of fields ── */

interface SectionProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

export function Section({ title, description, children, className }: SectionProps) {
  return (
    <div className={cn('rounded-2xl border border-border-rest bg-card p-4 sm:p-6', className)}>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </div>
  )
}

/* ── Field wrapper — label + input + hint ── */

interface FieldProps {
  label: string
  htmlFor?: string
  hint?: string
  error?: string
  required?: boolean
  children: React.ReactNode
  className?: string
  /**
   * Announce the error the moment it appears (default). Pass `false` for fields
   * that re-validate on EVERY keystroke — an assertive live region there
   * interrupts the user on every character typed. The message stays reachable
   * via `aria-describedby` either way.
   */
  announce?: boolean
}

export function Field({ label, htmlFor, hint, error, required, children, className, announce = true }: FieldProps) {
  const autoId = React.useId()
  const errorId = `${htmlFor ?? autoId}-error`
  const hasError = Boolean(error)
  const ctx = React.useMemo(() => ({ errorId, hasError }), [errorId, hasError])
  return (
    <div className={className}>
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-foreground">
        {label}
        {required && <span className="text-primary">*</span>}
      </label>
      <FieldErrorContext.Provider value={ctx}>{children}</FieldErrorContext.Provider>
      <FormError id={errorId} announce={announce} className="mt-1 text-xs">
        {error}
      </FormError>
      {hint && !error && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/* ── Text Input ── */

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
  /**
   * Restrict input to digits 0-9 only. Blocks the characters a native
   * `type="number"` still accepts (e, E, +, -, ., ,) on keydown, sanitises
   * pasted text, and keeps the field RHF-compatible (the paste path dispatches
   * a native `input` event so react-hook-form's onChange fires). Use for
   * integer-only fields (hours / minutes / days / year / ₽).
   */
  digitsOnly?: boolean
}

export function FormInput({ error, className, digitsOnly, onKeyDown, onPaste, ...props }: InputProps) {
  const handleKeyDown = digitsOnly
    ? (e: React.KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(e)
        if (e.defaultPrevented) return
        // Block a single printable non-digit (e/E/+/-/.,). Leave navigation,
        // editing and any ctrl/meta shortcut (copy/paste/select-all) alone.
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !/[0-9]/.test(e.key)) {
          e.preventDefault()
        }
      }
    : onKeyDown
  const handlePaste = digitsOnly
    ? (e: React.ClipboardEvent<HTMLInputElement>) => {
        onPaste?.(e)
        if (e.defaultPrevented) return
        const text = e.clipboardData.getData('text')
        if (/^\d*$/.test(text)) return // already clean → native path
        e.preventDefault()
        const digits = text.replace(/\D/g, '')
        const input = e.currentTarget
        // Set via the native setter + dispatch 'input' so react-hook-form's
        // change handler picks up the sanitised value (a type="number" input
        // doesn't support setRangeText).
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
        // Prefer the prototype setter (defeats React's value-tracker dedup); fall
        // back to direct assignment so the digits are never silently dropped if
        // the descriptor is unavailable.
        if (setter) setter.call(input, digits)
        else input.value = digits
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    : onPaste
  const aria = useFieldAria(error, props['aria-describedby'])
  return (
    <input
      {...props}
      aria-invalid={props['aria-invalid'] ?? aria['aria-invalid']}
      aria-describedby={aria['aria-describedby']}
      inputMode={digitsOnly ? 'numeric' : props.inputMode}
      pattern={digitsOnly ? '[0-9]*' : props.pattern}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      className={cn(
        'h-11 w-full rounded-xl border bg-surface-base px-4 text-sm text-foreground outline-none transition-colors',
        'placeholder:text-muted-foreground/50',
        'focus:border-primary focus:ring-2 focus:ring-primary/10',
        error ? 'border-state-error' : 'border-border-rest',
        className,
      )}
    />
  )
}

/* ── Textarea ── */

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean
}

/**
 * Thin adapter over the `ui/textarea` primitive. It exists only to keep the
 * MasterForm field API (`error?: boolean`, options-free) and the form's roomier
 * 96px/px-4 rhythm; every colour, focus and aria-invalid rule now comes from
 * one place. Kept as a named export because ~10 master screens import it.
 */
export function FormTextarea({ error, className, ...props }: TextareaProps) {
  const aria = useFieldAria(error, props['aria-describedby'])
  return (
    <Textarea
      {...props}
      resize="vertical"
      aria-invalid={props['aria-invalid'] ?? aria['aria-invalid']}
      aria-describedby={aria['aria-describedby']}
      className={cn('min-h-24 px-4 py-3', className)}
    />
  )
}

/* ── Select ── */

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean
  options: { value: string; label: string }[]
  placeholder?: string
}

export function FormSelect({ error, options, placeholder, className, ...props }: SelectProps) {
  const aria = useFieldAria(error, props['aria-describedby'])
  return (
    <div className="relative">
      <select
        {...props}
        aria-invalid={props['aria-invalid'] ?? aria['aria-invalid']}
        aria-describedby={aria['aria-describedby']}
        className={cn(
          'h-11 w-full appearance-none rounded-xl border bg-surface-base pl-4 pr-10 text-sm text-foreground outline-none transition-colors',
          'focus:border-primary focus:ring-2 focus:ring-primary/10',
          error ? 'border-state-error' : 'border-border-rest',
          !props.value && 'text-muted-foreground/50',
          className,
        )}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
    </div>
  )
}

/* ── Toggle row ── */

interface ToggleRowProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-xl px-1 py-2 text-left transition-colors hover:bg-surface-tinted/50"
    >
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className={cn(
        'flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors',
        checked ? 'bg-primary' : 'bg-border-rest',
      )}>
        <div className={cn(
          'h-5 w-5 rounded-full bg-card shadow-sm transition-transform',
          checked && 'translate-x-5',
        )} />
      </div>
    </button>
  )
}

'use client'

import { cn } from '@/lib/utils'
import { ChevronDown } from 'lucide-react'

/* ── Section Card — wraps a group of fields ── */

interface SectionProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

export function Section({ title, description, children, className }: SectionProps) {
  return (
    <div className={cn('rounded-2xl border border-border-rest bg-white p-4 sm:p-6', className)}>
      <h2 className="text-[16px] font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>}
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
}

export function Field({ label, htmlFor, hint, error, required, children, className }: FieldProps) {
  return (
    <div className={className}>
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-foreground">
        {label}
        {required && <span className="text-primary">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-[12px] text-state-error">{error}</p>}
      {hint && !error && <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>}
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
  return (
    <input
      {...props}
      inputMode={digitsOnly ? 'numeric' : props.inputMode}
      pattern={digitsOnly ? '[0-9]*' : props.pattern}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      className={cn(
        'h-11 w-full rounded-xl border bg-surface-base px-4 text-[14px] text-foreground outline-none transition-colors',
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

export function FormTextarea({ error, className, ...props }: TextareaProps) {
  return (
    <textarea
      {...props}
      className={cn(
        'min-h-[96px] w-full resize-y rounded-xl border bg-surface-base px-4 py-3 text-[14px] text-foreground outline-none transition-colors',
        'placeholder:text-muted-foreground/50',
        'focus:border-primary focus:ring-2 focus:ring-primary/10',
        error ? 'border-state-error' : 'border-border-rest',
        className,
      )}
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
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          'h-11 w-full appearance-none rounded-xl border bg-surface-base pl-4 pr-10 text-[14px] text-foreground outline-none transition-colors',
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
        <p className="text-[14px] font-medium text-foreground">{label}</p>
        {description && <p className="text-[12px] text-muted-foreground">{description}</p>}
      </div>
      <div className={cn(
        'flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors',
        checked ? 'bg-primary' : 'bg-border-rest',
      )}>
        <div className={cn(
          'h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
          checked && 'translate-x-5',
        )} />
      </div>
    </button>
  )
}

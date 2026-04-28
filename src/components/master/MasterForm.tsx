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
}

export function FormInput({ error, className, ...props }: InputProps) {
  return (
    <input
      {...props}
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

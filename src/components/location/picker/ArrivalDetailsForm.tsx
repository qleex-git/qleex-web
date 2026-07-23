'use client'

import { useState, useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import type { AccessNotes } from '@/lib/location/types'

interface ArrivalDetailsFormProps {
  value: AccessNotes
  onChange: (notes: AccessNotes) => void
  /** Start expanded on first render (e.g., when editing existing notes). */
  defaultOpen?: boolean
  /** Compact labels for at-home booking scenarios. */
  intent?: 'at_home' | 'studio'
}

/**
 * Collapsible arrival details form. Used by AddressPicker
 * and in booking at-home flows. Mirror of DaData-style copy so users
 * recognize the pattern from taxi/food delivery apps.
 */
export function ArrivalDetailsForm({
  value,
  onChange,
  defaultOpen = false,
  intent = 'studio',
}: ArrivalDetailsFormProps) {
  const [open, setOpen] = useState(defaultOpen)

  const set = (patch: Partial<AccessNotes>) => onChange({ ...value, ...patch })

  const hasAny =
    !!(value.entrance || value.floor || value.apartment || value.intercom || value.parkingHint || value.comment)

  return (
    <Card variant="flat" padding="none" className="rounded-xl">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
      >
        <span className="text-sm font-medium text-foreground">
          {hasAny ? 'Детали прибытия' : 'Добавить детали прибытия'}
        </span>
        <ChevronDown size={14} className={cn('text-text-muted transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="space-y-2 border-t border-border-rest p-3">
          <div className="grid grid-cols-2 gap-2">
            <LabeledInput
              label={intent === 'at_home' ? 'Подъезд' : 'Подъезд / корпус'}
              value={value.entrance ?? ''}
              onChange={(v) => set({ entrance: v || undefined })}
              placeholder="2"
            />
            <LabeledInput
              label="Этаж"
              value={value.floor ?? ''}
              onChange={(v) => set({ floor: v || undefined })}
              placeholder="3"
              inputMode="numeric"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <LabeledInput
              label={intent === 'at_home' ? 'Квартира' : 'Кабинет / офис'}
              value={value.apartment ?? ''}
              onChange={(v) => set({ apartment: v || undefined })}
              placeholder="47"
            />
            <LabeledInput
              label="Домофон"
              value={value.intercom ?? ''}
              onChange={(v) => set({ intercom: v || undefined })}
              placeholder="#47"
            />
          </div>
          <LabeledInput
            label="Парковка"
            value={value.parkingHint ?? ''}
            onChange={(v) => set({ parkingHint: v || undefined })}
            placeholder="Во дворе у 3-го подъезда"
          />
          <LabeledTextarea
            label="Комментарий"
            value={value.comment ?? ''}
            onChange={(v) => set({ comment: v || undefined })}
            placeholder={intent === 'at_home' ? 'Позвонить в домофон дважды, собака не кусается' : 'Как найти кабинет'}
            maxLength={200}
          />
        </div>
      )}
    </Card>
  )
}

function LabeledInput({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  inputMode?: 'numeric' | 'text'
}) {
  const id = useId()
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1 block text-xs font-medium text-text-muted">{label}</span>
      <input
        id={id}
        aria-label={label}
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-border-rest bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
      />
    </label>
  )
}

function LabeledTextarea({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  maxLength?: number
}) {
  const id = useId()
  return (
    // jsx-a11y only recognises lowercase intrinsic controls; <Textarea> is
    // nested here and matched by htmlFor, so the rule is a false positive.
    // eslint-disable-next-line jsx-a11y/label-has-for
    <label htmlFor={id} className="block">
      <span className="mb-1 block text-xs font-medium text-text-muted">{label}</span>
      <Textarea
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={2}
      />
      {maxLength != null && (
        <span className="mt-0.5 block text-right text-2xs text-text-muted">
          {value.length} / {maxLength}
        </span>
      )}
    </label>
  )
}

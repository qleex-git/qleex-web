'use client'

import { useState, useRef, useEffect } from 'react'
import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TimeInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
  'aria-label'?: string
  step?: number
  id?: string
}

function generatePresets(step: number): string[] {
  const result: string[] = []
  for (let m = 0; m < 24 * 60; m += step) {
    const h = Math.floor(m / 60)
    const min = m % 60
    result.push(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`)
  }
  return result
}

/**
 * Two-field time input (HH : MM) with dropdown presets.
 * Hours: type 1-2 digits, auto-advance to minutes.
 * Minutes: type 1-2 digits, commit on blur/Enter.
 */
export function TimeInput({ value, onChange, disabled, className, step = 30, id, 'aria-label': ariaLabel }: TimeInputProps) {
  const parts = (value || '00:00').split(':')
  const valH = parts[0] ?? '00'
  const valM = parts[1] ?? '00'

  const [hText, setHText] = useState(valH)
  const [mText, setMText] = useState(valM)
  const [open, setOpen] = useState(false)

  const hRef = useRef<HTMLInputElement>(null)
  const mRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const editingRef = useRef(false)
  const committedRef = useRef(false)

  const presets = generatePresets(step)

  // Sync from parent when value changes externally (but not during active editing).
  // Controlled/uncontrolled hybrid: `value` is the source of truth, local h/m are
  // the editable buffers between commits — needs to re-sync on external changes.
  useEffect(() => {
    if (editingRef.current) return
    const p = (value || '00:00').split(':')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external prop → local buffer sync
    setHText(p[0] ?? '00')
     
    setMText(p[1] ?? '00')
  }, [value])

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Scroll to active preset
  useEffect(() => {
    if (open && listRef.current) {
      const active = listRef.current.querySelector('[data-active="true"]')
      if (active) active.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [open])

  function emit(h: string, m: string) {
    onChange(`${h}:${m}`)
  }

  function commitH(raw: string): string {
    const digits = raw.replace(/\D/g, '')
    if (!digits) return '00'
    let n = parseInt(digits)
    if (n > 23) n = 23
    return String(n).padStart(2, '0')
  }

  function commitM(raw: string): string {
    const digits = raw.replace(/\D/g, '')
    if (!digits) return '00'
    let n = parseInt(digits)
    if (n > 59) n = 59
    return String(n).padStart(2, '0')
  }

  // ── Hours input ──
  function handleHChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 2)
    setHText(raw)

    // Auto-advance: if first digit > 2 → only 1 digit needed (3→03)
    if (raw.length === 1 && parseInt(raw) > 2) {
      const h = commitH(raw)
      setHText(h)
      emit(h, valM)
      committedRef.current = true
      editingRef.current = false
      mRef.current?.focus()
      mRef.current?.select()
      return
    }

    // 2 digits entered → commit and advance
    if (raw.length === 2) {
      const h = commitH(raw)
      setHText(h)
      emit(h, valM)
      committedRef.current = true
      editingRef.current = false
      mRef.current?.focus()
      mRef.current?.select()
    }
  }

  function handleHBlur() {
    editingRef.current = false
    // Skip if already committed in handleHChange (avoids stale closure overwrite)
    if (committedRef.current) {
      committedRef.current = false
      return
    }
    const h = commitH(hText)
    setHText(h)
    emit(h, valM)
  }

  function handleHKeyDown(e: React.KeyboardEvent) {
    if (e.key === ':' || e.key === 'ArrowRight') {
      e.preventDefault()
      handleHBlur()
      mRef.current?.focus()
      mRef.current?.select()
    }
    if (e.key === 'Enter') { e.preventDefault(); handleHBlur(); setOpen(false); hRef.current?.blur() }
    if (e.key === 'ArrowUp') { e.preventDefault(); const n = (parseInt(valH) + 1) % 24; const h = String(n).padStart(2, '0'); setHText(h); emit(h, valM) }
    if (e.key === 'ArrowDown') { e.preventDefault(); const n = (parseInt(valH) + 23) % 24; const h = String(n).padStart(2, '0'); setHText(h); emit(h, valM) }
  }

  // ── Minutes input ──
  function handleMChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 2)
    setMText(raw)

    // Auto-commit: first digit > 5 → single digit (6→06)
    if (raw.length === 1 && parseInt(raw) > 5) {
      const m = commitM(raw)
      setMText(m)
      emit(valH, m)
      editingRef.current = false
      mRef.current?.blur()
      setOpen(false)
      return
    }

    if (raw.length === 2) {
      const m = commitM(raw)
      setMText(m)
      emit(valH, m)
      editingRef.current = false
    }
  }

  function handleMBlur() {
    editingRef.current = false
    const m = commitM(mText)
    setMText(m)
    emit(valH, m)
    setTimeout(() => setOpen(false), 150)
  }

  function handleMKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowLeft' || (e.key === 'Backspace' && mText === '')) {
      e.preventDefault()
      handleMBlur()
      hRef.current?.focus()
      hRef.current?.select()
    }
    if (e.key === 'Enter') { e.preventDefault(); handleMBlur(); setOpen(false); mRef.current?.blur() }
    if (e.key === 'ArrowUp') { e.preventDefault(); const n = (parseInt(valM) + 5) % 60; const m = String(n).padStart(2, '0'); setMText(m); emit(valH, m) }
    if (e.key === 'ArrowDown') { e.preventDefault(); const n = (parseInt(valM) + 55) % 60; const m = String(n).padStart(2, '0'); setMText(m); emit(valH, m) }
  }

  // ── Preset select ──
  function selectPreset(time: string) {
    // Wave 11a — presets are hard-coded `HH:MM` strings; split shape is
    // guaranteed by the constant set above. `!`-assert past
    // `noUncheckedIndexedAccess` rather than re-validate.
    const [h, m] = time.split(':')
    setHText(h!)
    setMText(m!)
    onChange(time)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className={cn(
        'flex h-11 items-center rounded-xl border bg-surface-base overflow-hidden transition-colors',
        'focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10',
        disabled ? 'opacity-50' : '',
        'border-border-rest',
      )}>
        {/* Hours */}
        <input
          ref={hRef}
          id={id}
          type="text"
          inputMode="numeric"
          aria-label={ariaLabel ? `${ariaLabel} — часы` : 'Часы'}
          value={hText}
          onChange={handleHChange}
          onBlur={handleHBlur}
          onFocus={() => { editingRef.current = true; setOpen(true); hRef.current?.select() }}
          onKeyDown={handleHKeyDown}
          disabled={disabled}
          maxLength={2}
          placeholder="00"
          autoComplete="off"
          className="h-full w-7 bg-transparent text-right text-[15px] font-semibold text-foreground outline-none placeholder:text-foreground/20 ml-2"
        />
        <span className="text-[15px] font-semibold text-foreground/25 select-none px-px">:</span>
        {/* Minutes */}
        <input
          ref={mRef}
          type="text"
          inputMode="numeric"
          aria-label={ariaLabel ? `${ariaLabel} — минуты` : 'Минуты'}
          value={mText}
          onChange={handleMChange}
          onBlur={handleMBlur}
          onFocus={() => { editingRef.current = true; setOpen(true); mRef.current?.select() }}
          onKeyDown={handleMKeyDown}
          disabled={disabled}
          maxLength={2}
          placeholder="00"
          autoComplete="off"
          className="h-full w-7 bg-transparent text-left text-[15px] font-semibold text-foreground outline-none placeholder:text-foreground/20"
        />
        {/* Clock icon — full-height hit area so touch users get the full 44 px
            vertical reach of the containing chip. `px-3` extends the tappable
            region horizontally; the visual icon stays small. */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Открыть список времени"
          onMouseDown={(e) => { e.preventDefault(); setOpen(!open) }}
          className="ml-auto flex h-full shrink-0 items-center px-3 text-foreground/30 hover:text-foreground/60"
        >
          <Clock size={13} />
        </button>
      </div>

      {/* Dropdown presets */}
      {open && (
        <div ref={listRef} className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-48 overflow-y-auto rounded-xl border border-border-rest bg-white py-1 shadow-lg">
          {presets.map(time => (
            <button
              key={time}
              type="button"
              data-active={time === value}
              onMouseDown={(e) => { e.preventDefault(); selectPreset(time) }}
              className={cn(
                'flex w-full items-center px-3 py-1.5 text-[14px] transition-colors',
                time === value
                  ? 'bg-primary/10 font-semibold text-primary'
                  : 'text-foreground hover:bg-surface-tinted',
              )}
            >
              {time}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

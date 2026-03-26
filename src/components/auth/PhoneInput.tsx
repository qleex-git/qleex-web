'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { ChevronDown, Globe, X, Search } from 'lucide-react'
import { getAllCountries, buildPhoneMask, detectCountryFromDigits } from '@/lib/phone-countries'
import type { PhoneCountry } from '@/lib/phone-countries'
import { cn } from '@/lib/utils'

interface PhoneInputProps {
  onChange: (fullPhone: string | null) => void
  onReady: (ready: boolean) => void
  onSubmit: () => void
  disabled?: boolean
  autoFocus?: boolean
}

export function PhoneInput({ onChange, onReady, onSubmit, disabled, autoFocus }: PhoneInputProps) {
  const [country, setCountry] = useState<PhoneCountry | null>(null)
  const [digits, setDigits] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const pickerSearchRef = useRef<HTMLInputElement>(null)

  const countries = useMemo(() => getAllCountries(), [])
  const filteredCountries = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    if (!q) return countries
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.iso.toLowerCase().includes(q)
    )
  }, [countries, pickerQuery])

  const mask = country?.mask ?? '000000000000000'
  const maxDigits = country?.digits ?? 15
  const { filled, ghost } = useMemo(() => buildPhoneMask(digits, mask), [digits, mask])
  const phoneReady = !!country && digits.length >= maxDigits

  // Emit onChange/onReady when state changes
  useEffect(() => {
    if (country && digits.length > 0) {
      onChange(`${country.dialCode}${digits}`)
    } else {
      onChange(null)
    }
  }, [country, digits, onChange])

  useEffect(() => {
    onReady(phoneReady)
  }, [phoneReady, onReady])

  // Focus search when picker opens
  useEffect(() => {
    if (pickerOpen) requestAnimationFrame(() => pickerSearchRef.current?.focus())
  }, [pickerOpen])

  function handlePhoneInput(e: React.ChangeEvent<HTMLInputElement>) {
    setPickerOpen(false)
    const raw = e.target.value.replace(/\D/g, '').slice(0, maxDigits)

    if (!country) {
      if (raw.startsWith('8')) {
        const russia = countries.find((c) => c.iso === 'RU')
        if (russia) {
          setCountry(russia)
          setDigits(raw.slice(1).slice(0, russia.digits))
          return
        }
      }
      if (raw.startsWith('9')) {
        const russia = countries.find((c) => c.iso === 'RU')
        if (russia) {
          setCountry(russia)
          setDigits(raw.slice(0, russia.digits))
          return
        }
      }
      if (raw.length >= 1) {
        const detected = detectCountryFromDigits(raw)
        if (detected) {
          const code = detected.dialCode.slice(1)
          const local = raw.startsWith(code) ? raw.slice(code.length) : raw
          setCountry(detected)
          setDigits(local.slice(0, detected.digits))
          return
        }
      }
    }

    if (country?.dialCode === '+7' && digits === '' && raw.length >= 1) {
      if (raw[0] === '7' || raw[0] === '6') {
        const kz = countries.find((c) => c.iso === 'KZ')
        if (kz) { setCountry(kz); setDigits(raw.slice(0, kz.digits)); return }
      } else {
        const ru = countries.find((c) => c.iso === 'RU')
        if (ru) { setCountry(ru); setDigits(raw.slice(0, ru.digits)); return }
      }
    }

    setDigits(raw.slice(0, maxDigits))
  }

  function handlePhoneKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (phoneReady) onSubmit()
      return
    }
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits.length > 0) {
        setDigits((d) => d.slice(0, -1))
      } else if (country) {
        setCountry(null)
      }
      return
    }
    if (/^\d$/.test(e.key)) {
      setPickerOpen(false)
      if (!country && (e.key === '8' || e.key === '9')) {
        e.preventDefault()
        const russia = countries.find((c) => c.iso === 'RU')
        if (russia) {
          setCountry(russia)
          setDigits(e.key === '9' ? '9' : '')
        }
      }
    }
  }

  function clearPhone() {
    setDigits('')
    setCountry(null)
  }

  return (
    <div className="relative">
      <div
        className={cn(
          'flex items-center h-14 rounded-2xl bg-muted/40 border-2 border-transparent transition-colors duration-[--duration-micro] cursor-text',
          'focus-within:border-ring focus-within:bg-background hover:border-ring/30'
        )}
      >
        {/* Country button */}
        <button
          type="button"
          data-testid="auth-country-picker-btn"
          onClick={() => setPickerOpen(true)}
          disabled={disabled}
          className="flex items-center gap-1.5 pl-4 pr-3 h-full border-r border-border/60 shrink-0 hover:opacity-70 transition-opacity duration-[--duration-micro]"
        >
          {country ? (
            <span className="text-xl leading-none">{country.flag}</span>
          ) : (
            <Globe size={20} className="text-muted-foreground" />
          )}
          <ChevronDown
            size={14}
            className={cn(
              'text-muted-foreground transition-transform duration-[--duration-micro]',
              pickerOpen && 'rotate-180'
            )}
          />
        </button>

        {/* Dial code */}
        {country && (
          <span className="pl-3 text-base font-semibold text-foreground shrink-0">
            {country.dialCode}
          </span>
        )}

        {/* Masked input */}
        <div className="relative flex-1 h-full flex items-center px-3">
          <div className="absolute inset-0 flex items-center overflow-hidden pointer-events-none select-none px-3">
            {!country && !digits ? (
              <span className="whitespace-nowrap text-lg font-medium tracking-wider text-muted-foreground/35">
                +000 000 000 000
              </span>
            ) : (
              <>
                <span className="whitespace-nowrap text-lg font-medium tracking-wider text-foreground">{filled}</span>
                <span className="whitespace-nowrap text-lg font-medium tracking-wider text-muted-foreground/35">{ghost}</span>
              </>
            )}
          </div>
          <input
            type="tel"
            inputMode="numeric"
            autoFocus={autoFocus}
            data-testid="auth-phone-input"
            aria-label="Номер телефона"
            value={filled}
            onChange={handlePhoneInput}
            onKeyDown={handlePhoneKeyDown}
            disabled={disabled}
            className="relative w-full h-full bg-transparent outline-none text-lg font-medium tracking-wider"
            style={{ color: 'transparent', caretColor: 'var(--foreground)' }}
          />
        </div>

        {/* Clear */}
        {(digits.length > 0 || country) && (
          <button
            type="button"
            onClick={clearPhone}
            aria-label="Очистить номер"
            disabled={disabled}
            className="mr-4 flex min-h-[var(--tap)] min-w-[var(--tap)] shrink-0 items-center justify-center rounded-full"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted-foreground/20 hover:bg-muted-foreground/30 transition-colors duration-[--duration-micro]">
              <X size={12} />
            </span>
          </button>
        )}
      </div>

      {/* Country picker Sheet */}
      <Sheet open={pickerOpen} onOpenChange={(open) => { setPickerOpen(open); if (!open) setPickerQuery('') }}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[70svh]" showCloseButton={false}>
          <SheetHeader>
            <SheetTitle>Выберите страну</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-2">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={pickerSearchRef}
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Поиск страны..."
                aria-label="Поиск страны"
                className="w-full h-11 rounded-xl bg-muted/50 pl-8 pr-3 text-sm outline-none focus:ring-[3px] focus:ring-ring/50"
              />
            </div>
          </div>
          <div className="overflow-y-auto flex-1 px-4 pb-[var(--sai-bottom)]">
            {filteredCountries.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">Не найдено</p>
            ) : (
              filteredCountries.map((c) => (
                <button
                  key={c.iso}
                  onClick={() => {
                    setCountry(c)
                    setDigits((prev) => prev.slice(0, c.digits))
                    setPickerOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-muted transition-colors duration-[--duration-micro] rounded-xl',
                    country?.iso === c.iso && 'bg-primary/10 text-primary'
                  )}
                >
                  <span className="text-base leading-none w-6 shrink-0">{c.flag}</span>
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{c.dialCode}</span>
                </button>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

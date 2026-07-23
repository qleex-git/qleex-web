'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import { BottomSheet } from '@/components/shared/BottomSheet'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ChevronDown, Globe, X, Search } from 'lucide-react'
import { getAllCountries, buildPhoneMask, detectCountryFromDigits } from '@/lib/phone-countries'
import type { PhoneCountry } from '@/lib/phone-countries'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import * as Flags from 'country-flag-icons/react/3x2'

function CountryFlag({ iso, className }: { iso: string; className?: string }) {
  const FlagComponent = (Flags as Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>>)[iso]
  if (!FlagComponent) return <span className={className}>{iso}</span>
  return <FlagComponent className={cn('inline-block rounded-sm', className)} />
}

interface PhoneInputProps {
  onChange: (fullPhone: string | null) => void
  onReady: (ready: boolean) => void
  onSubmit: () => void
  disabled?: boolean
  autoFocus?: boolean
  variant?: 'light' | 'dark'
}

export function PhoneInput({ onChange, onReady, onSubmit, disabled, autoFocus, variant = 'light' }: PhoneInputProps) {
  const dark = variant === 'dark'
  const [country, setCountry] = useState<PhoneCountry | null>(null)
  const [digits, setDigits] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const pickerSearchRef = useRef<HTMLInputElement>(null)
  const isDesktop = useMediaQuery('(min-width: 768px)')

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

  function selectCountry(c: PhoneCountry) {
    setCountry(c)
    setDigits((prev) => prev.slice(0, c.digits))
    setPickerOpen(false)
    setPickerQuery('')
  }

  /* ── Country picker pieces ────────────────────────────────────────
     Search field and rows are separate so the two containers can place them
     differently: the desktop Popover stacks them in one static box, while the
     mobile Drawer pins the field above its own scroller (a search field that
     scrolls away with the results is the reason people give up on long
     pickers). */
  const countrySearchField = (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
      <input
        ref={pickerSearchRef}
        value={pickerQuery}
        onChange={(e) => setPickerQuery(e.target.value)}
        placeholder="Поиск страны..."
        aria-label="Поиск страны"
        className="h-11 w-full rounded-xl border border-border-interactive bg-surface-base pl-9 pr-3 text-sm outline-none focus:border-border-focus"
      />
    </div>
  )

  const countryRows =
    filteredCountries.length === 0 ? (
      <p className="py-6 text-center text-xs text-text-muted">Не найдено</p>
    ) : (
      filteredCountries.map((c) => (
        <button
          key={c.iso}
          onClick={() => selectCountry(c)}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-tinted',
            country?.iso === c.iso && 'bg-surface-tinted text-primary'
          )}
        >
          <CountryFlag iso={c.iso} className="h-4 w-6 shrink-0" />
          <span className="flex-1 truncate text-foreground">{c.name}</span>
          <span className="shrink-0 text-xs text-text-muted">{c.dialCode}</span>
        </button>
      ))
    )

  const countryListContent = (
    <>
      <div className="px-4 pb-2">{countrySearchField}</div>
      <div
        className="max-h-[280px] overflow-y-auto overscroll-contain px-2 pb-2"
        onWheel={(e) => e.stopPropagation()}
      >
        {countryRows}
      </div>
    </>
  )

  return (
    <div className="relative">
      <div
        className={cn(
          'flex h-14 cursor-text items-center rounded-2xl border transition-all',
          dark
            ? 'border-white/10 bg-[#0f0f14] focus-within:border-white/20 focus-within:shadow-[var(--shadow-brand-ring-strong)]'
            : 'border-border-interactive bg-surface-base focus-within:border-border-focus focus-within:shadow-[var(--shadow-brand-ring)]',
        )}
      >
        {/* Country button */}
        {isDesktop ? (
          <Popover open={pickerOpen} onOpenChange={(open) => { setPickerOpen(open); if (!open) setPickerQuery('') }}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="auth-country-picker-btn"
                aria-label="Выбрать страну"
                disabled={disabled}
                className="flex h-full shrink-0 items-center gap-1.5 border-r border-border-rest pl-4 pr-3 transition-opacity hover:opacity-70"
              >
                {country ? (
                  <CountryFlag iso={country.iso} className="h-4 w-6" />
                ) : (
                  <Globe size={20} className="text-text-muted" />
                )}
                <ChevronDown
                  size={14}
                  className={cn('text-text-muted transition-transform', pickerOpen && 'rotate-180')}
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              sideOffset={8}
              onOpenAutoFocus={(e) => e.preventDefault()}
              className="w-[320px] rounded-2xl border border-border-rest p-0 shadow-lg"
            >
              <div className="pt-3">
                {countryListContent}
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          <button
            type="button"
            data-testid="auth-country-picker-btn"
            aria-label="Выбрать страну"
            onClick={() => setPickerOpen(true)}
            disabled={disabled}
            className="flex h-full shrink-0 items-center gap-1.5 border-r border-border-rest pl-4 pr-3 transition-opacity hover:opacity-70"
          >
            {country ? (
              <CountryFlag iso={country.iso} className="h-4 w-6" />
            ) : (
              <Globe size={20} className="text-text-muted" />
            )}
            <ChevronDown
              size={14}
              className={cn('text-text-muted transition-transform', pickerOpen && 'rotate-180')}
            />
          </button>
        )}

        {/* Dial code */}
        {country && (
          <span className={cn('shrink-0 pl-3 text-base font-semibold', dark ? 'text-white/60' : 'text-foreground')}>
            {country.dialCode}
          </span>
        )}

        {/* Masked input */}
        <div className="relative flex h-full flex-1 items-center px-3">
          <div className="pointer-events-none absolute inset-0 flex select-none items-center overflow-hidden px-3">
            {!country && !digits ? (
              <span className={cn('whitespace-nowrap text-xl font-medium tracking-wider', dark ? 'text-white/20' : 'text-text-placeholder/50')}>
                +000 000 000 000
              </span>
            ) : (
              <>
                <span className={cn('whitespace-nowrap text-xl font-medium tracking-wider', dark ? 'text-white' : 'text-foreground')}>{filled}</span>
                <span className={cn('whitespace-nowrap text-xl font-medium tracking-wider', dark ? 'text-white/20' : 'text-text-placeholder/50')}>{ghost}</span>
              </>
            )}
          </div>
          <input
            type="tel"
            inputMode="numeric"
            autoFocus={autoFocus} // eslint-disable-line jsx-a11y/no-autofocus
            data-testid="auth-phone-input"
            aria-label="Номер телефона"
            value={filled}
            onChange={handlePhoneInput}
            onKeyDown={handlePhoneKeyDown}
            disabled={disabled}
            className="relative h-full w-full bg-transparent text-xl font-medium tracking-wider outline-none"
            style={{ color: 'transparent', caretColor: dark ? '#fff' : 'var(--foreground)' }}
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
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-border-rest transition-colors hover:bg-border-interactive">
              <X size={12} className="text-text-muted" />
            </span>
          </button>
        )}
      </div>

      {/* Mobile: country picker as a bottom sheet.
          `nested` because this opens from inside the auth sheet: vaul's plain
          Root would let this drag propagate to the parent drawer and would tear
          both down on dismiss. NestedRoot keeps the two drag surfaces separate
          and scales the parent back instead. */}
      {!isDesktop && (
        <BottomSheet
          open={pickerOpen}
          onOpenChange={(open) => { setPickerOpen(open); if (!open) setPickerQuery('') }}
          nested
          title="Выберите страну"
          className="data-[vaul-drawer-direction=bottom]:max-h-[70svh]"
          bodyClassName="px-2"
          stickyTop={<div className="px-4 pb-2">{countrySearchField}</div>}
        >
          {countryRows}
        </BottomSheet>
      )}
    </div>
  )
}

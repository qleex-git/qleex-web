'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, MapPin, Star, ArrowLeft, Loader2, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCities } from '@/hooks/useCities'
import { FALLBACK_CITIES } from '@/stores/city'
import { searchAddress } from '@/lib/location/geocoding'

/**
 * Canonicalising key for city matching — mirrors the backend `CityNormalizer`
 * (trim, lowercase, ё→е, collapse whitespace) so a free-typed «москва» / «Ёбург»
 * matches the registry entry the server will resolve. Exported so the onboarding
 * save step can re-derive the `cityId` from the typed name with the same rules.
 */
export const normalizeCityName = (s: string): string =>
  s.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ')

export interface CitySelection {
  /** The chosen / typed city name. Empty while the master is mid-search in manual mode. */
  name: string
  /** Registry id when a SUPPORTED city is chosen; undefined for free text / pending. */
  cityId?: string
  /**
   * True when the master switched to "моего города нет в списке" — they're picking
   * a real (DaData-verified) city that isn't on the platform yet → the profile is
   * created as a hidden waitlist entry.
   */
  pending: boolean
  /** DaData FIAS id of the pending city (passed through for the admin city-requests view). */
  fiasId?: string
}

/** Structural subset shared by `CityDto` (from the API) and `City` (the SSR fallback). */
type CityOption = { id: string; name: string; region?: string | null; isPopular?: boolean }

interface CityAutocompleteProps {
  value: string
  /** Fired on every keystroke (supported mode) and on every select. */
  onChange: (selection: CitySelection) => void
  placeholder?: string
  error?: boolean
  /**
   * Id of the associated `<FormError>` message. Pass it together with `error`
   * so the inner `<input>` gets `aria-invalid` + `aria-describedby` — otherwise
   * the validation message is visible and announced but never tied to the
   * control. Mirrors `fieldErrorProps` (`@/components/ui/form-error`), which
   * cannot be spread here because this component owns its own `<input>`.
   */
  errorId?: string
  disabled?: boolean
  ariaLabel?: string
}

const MAX_SUGGESTIONS = 8
const DADATA_DEBOUNCE_MS = 200

/**
 * City picker with a single source of truth (the supported-city registry from
 * `GET /public/cities`) plus an escape hatch for masters whose city isn't on the
 * platform yet:
 *
 *  • Default mode — typeahead over SUPPORTED cities. Picking one guarantees a real
 *    `cityId`, so the profile-create call never dead-ends on «Город не поддерживается».
 *  • "Моего города нет в списке" — switches to a DaData city search; picking a
 *    DaData-verified city emits `{ pending: true }` so onboarding waitlists the
 *    master (no address, "ваш город скоро появится") instead of blocking them.
 *
 * Falls back to the bundled `FALLBACK_CITIES` while the registry query is in flight.
 * ARIA combobox semantics + keyboard nav, mirroring `AddressInput`.
 */
export function CityAutocomplete({
  value,
  onChange,
  placeholder = 'Начните вводить город',
  error,
  errorId,
  disabled,
  ariaLabel = 'Город',
}: CityAutocompleteProps) {
  const { data } = useCities()
  const cities: CityOption[] = data ?? FALLBACK_CITIES

  const uid = useId()
  const listboxId = `${uid}-listbox`
  const rootRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState(value)
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  // Mode B — "моего города нет в списке": DaData city search for off-platform cities.
  const [manualMode, setManualMode] = useState(false)
  const [daSuggestions, setDaSuggestions] = useState<{ name: string; label: string; fiasId?: string }[]>([])
  const [daLoading, setDaLoading] = useState(false)

  // `query` seeds from `value` at mount and is driven internally thereafter (typing /
  // select / mode-switch all update it). The parent's `value` only ever changes in
  // response to this component's own onChange, so there's no prop→state sync effect to
  // keep (which also keeps us clear of the set-state-in-effect lint).

  // ── Mode A: supported-city filter (prefix matches first, then substring) ──
  const suggestions = useMemo<CityOption[]>(() => {
    const q = normalizeCityName(query)
    if (!q) return cities.slice(0, MAX_SUGGESTIONS)
    const starts: CityOption[] = []
    const contains: CityOption[] = []
    for (const c of cities) {
      const n = normalizeCityName(c.name)
      if (n.startsWith(q)) starts.push(c)
      else if (n.includes(q)) contains.push(c)
    }
    return [...starts, ...contains].slice(0, MAX_SUGGESTIONS)
  }, [query, cities])

  // ── Mode B: debounced DaData city search (city→city granularity = no streets/houses) ──
  // All setState happens inside the debounced async callback (not synchronously in the
  // effect body) — avoids the set-state-in-effect cascade and the lint rule.
  useEffect(() => {
    if (!manualMode) return
    const q = query.trim()
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      if (q.length < 2) {
        setDaSuggestions([])
        setDaLoading(false)
        return
      }
      setDaLoading(true)
      const results = await searchAddress(q, {
        count: MAX_SUGGESTIONS,
        fromBound: 'city',
        toBound: 'city',
        signal: ctrl.signal,
      })
      if (ctrl.signal.aborted) return
      const mapped = results
        .map((s) => ({ name: s.data?.city ?? s.value, label: s.value, fiasId: s.data?.fias_id }))
        .filter((c) => !!c.name)
      // De-dup by normalized name (DaData can return the same city under settlement variants).
      const seen = new Set<string>()
      setDaSuggestions(
        mapped.filter((c) => {
          const k = normalizeCityName(c.name)
          if (seen.has(k)) return false
          seen.add(k)
          return true
        }),
      )
      setDaLoading(false)
    }, DADATA_DEBOUNCE_MS)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query, manualMode])

  // Close on outside click.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const selectSupported = useCallback(
    (c: CityOption) => {
      setQuery(c.name)
      onChange({ name: c.name, cityId: c.id, pending: false })
      setOpen(false)
      setHighlighted(-1)
    },
    [onChange],
  )

  const selectPending = useCallback(
    (name: string, fiasId?: string) => {
      setQuery(name)
      onChange({ name, pending: true, fiasId })
      setOpen(false)
      setHighlighted(-1)
    },
    [onChange],
  )

  const enterManual = useCallback(() => {
    setManualMode(true)
    setQuery('')
    setDaSuggestions([])
    setHighlighted(-1)
    setOpen(true)
    // Mark pending up-front (no city yet) so the form knows we're on the off-platform path.
    onChange({ name: '', pending: true })
  }, [onChange])

  const exitManual = useCallback(() => {
    setManualMode(false)
    setQuery('')
    setDaSuggestions([])
    setHighlighted(-1)
    setOpen(true)
    onChange({ name: '', pending: false })
  }, [onChange])

  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const text = e.target.value
      setQuery(text)
      setOpen(true)
      setHighlighted(-1)
      // Supported mode: free text flows through (re-matched to a cityId on save).
      // Manual mode: typing does NOT commit — the master must pick a verified DaData
      // city, so the form stays "no city yet" until then.
      if (!manualMode) onChange({ name: text, pending: false })
    },
    [onChange, manualMode],
  )

  // Keyboard nav over whichever list is active.
  const activeCount = manualMode ? daSuggestions.length : suggestions.length
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'ArrowDown' && !open) {
        setOpen(true)
        return
      }
      if (!open || activeCount === 0) return
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setHighlighted((i) => (i + 1) % activeCount)
          break
        case 'ArrowUp':
          e.preventDefault()
          setHighlighted((i) => (i <= 0 ? activeCount - 1 : i - 1))
          break
        case 'Enter': {
          e.preventDefault()
          if (manualMode) {
            const c = daSuggestions[highlighted]
            if (c) selectPending(c.name, c.fiasId)
          } else {
            const c = suggestions[highlighted]
            if (c) selectSupported(c)
          }
          break
        }
        case 'Escape':
          setOpen(false)
          break
      }
    },
    [open, activeCount, manualMode, daSuggestions, suggestions, highlighted, selectPending, selectSupported],
  )

  return (
    <div ref={rootRef} className="relative">
      <input
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={highlighted >= 0 ? `${uid}-opt-${highlighted}` : undefined}
        // Same contract as `fieldErrorProps(hasError, errorId)`: only announce the
        // invalid state (and point at the message) while the error is live.
        aria-invalid={error || undefined}
        aria-describedby={error && errorId ? errorId : undefined}
        autoComplete="off"
        value={query}
        placeholder={manualMode ? 'Введите ваш город' : placeholder}
        disabled={disabled}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={() => setOpen(true)}
        className={cn(
          'w-full rounded-xl border bg-card px-3.5 py-2.5 pr-10 text-base text-foreground outline-none transition-colors focus:border-primary',
          error ? 'border-state-error' : 'border-border-rest',
        )}
      />
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40"
      />

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-border-rest bg-card py-1 shadow-lg"
        >
          {manualMode ? (
            <>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  exitManual()
                }}
                className="flex w-full items-center gap-2 border-b border-border-rest/60 px-3.5 py-2 text-sm font-medium text-foreground/60 hover:bg-surface-tinted"
              >
                <ArrowLeft size={14} /> Назад к списку городов
              </button>
              <p className="px-3.5 pb-1 pt-2 text-xs text-foreground/40">
                Города пока нет на Qleex — выберите его, и мы добавим ваш профиль, когда запустим город.
              </p>
              {daLoading && daSuggestions.length === 0 && (
                <div className="flex items-center gap-2 px-3.5 py-2 text-sm text-foreground/40">
                  <Loader2 size={14} className="animate-spin" /> Ищем город…
                </div>
              )}
              {!daLoading && query.trim().length >= 2 && daSuggestions.length === 0 && (
                <div className="px-3.5 py-2 text-sm text-foreground/40">Город не найден — проверьте написание.</div>
              )}
              {query.trim().length < 2 && !daLoading && (
                <div className="px-3.5 py-2 text-sm text-foreground/40">Начните вводить название города.</div>
              )}
              {daSuggestions.map((c, i) => (
                <div
                  key={c.fiasId ?? c.name}
                  id={`${uid}-opt-${i}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={i === highlighted}
                  onMouseEnter={() => setHighlighted(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    selectPending(c.name, c.fiasId)
                  }}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 px-3.5 py-2 text-sm text-foreground',
                    i === highlighted ? 'bg-primary/10' : 'hover:bg-surface-tinted',
                  )}
                >
                  <MapPin size={14} className="shrink-0 text-foreground/30" />
                  <span className="flex-1">{c.label}</span>
                </div>
              ))}
            </>
          ) : (
            <>
              {suggestions.map((c, i) => (
                <div
                  key={c.id}
                  id={`${uid}-opt-${i}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={i === highlighted}
                  onMouseEnter={() => setHighlighted(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    selectSupported(c)
                  }}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 px-3.5 py-2 text-sm text-foreground',
                    i === highlighted ? 'bg-primary/10' : 'hover:bg-surface-tinted',
                  )}
                >
                  <MapPin size={14} className="shrink-0 text-foreground/30" />
                  <span className="flex-1">{c.name}</span>
                  {c.region && <span className="text-xs text-foreground/40">{c.region}</span>}
                  {c.isPopular && <Star size={12} className="shrink-0 text-accent" fill="currentColor" />}
                </div>
              ))}
              {suggestions.length === 0 && (
                <div className="px-3.5 py-2 text-sm text-foreground/40">Город не найден в списке.</div>
              )}
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  enterManual()
                }}
                className="mt-1 flex w-full items-center gap-2 border-t border-border-rest/60 px-3.5 py-2 text-sm font-medium text-primary hover:bg-primary/5"
              >
                <Plus size={14} /> Моего города нет в списке
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

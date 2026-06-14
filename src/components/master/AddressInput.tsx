'use client'

import { useId, useCallback, useRef, useState, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { searchAddress, searchHouses, isStreetLevel, formatShortAddress, ADDRESS_MIN_CHARS, type AddressSuggestion } from '@/lib/location/geocoding'

interface AddressInputProps {
  value: string
  onChange: (value: string, lat?: number, lng?: number, meta?: { fiasId?: string; kladrId?: string }) => void
  placeholder?: string
  error?: boolean
  disabled?: boolean
  /** Bias suggestions to this city (DaData `locations`), improving relevance. */
  cityHint?: string
}

const DEBOUNCE_MS = 150
const MIN_CHARS = ADDRESS_MIN_CHARS // 1 — list opens on the first letter
const MAX_SUGGESTIONS = 7

/**
 * Accessible address autocomplete driven by the server DaData proxy via the
 * authenticated `searchAddress` helper (sends the Bearer access token the BFF
 * requires). This replaces the previous `react-dadata` widget, whose XHR sent an
 * empty `Authorization: Token ` header and bypassed the axios interceptor, so the
 * BFF 401'd and suggestions silently came back empty in prod.
 *
 * Selecting a suggestion forwards its coordinates → the profile saves it as a
 * geocoded (trusted) address. Typing free text and leaving without selecting
 * forwards text only (no coordinates) → the backend flags it NEEDS_VERIFICATION
 * for the admin queue. ARIA combobox semantics + keyboard nav throughout.
 */
export function AddressInput({
  value,
  onChange,
  placeholder = 'Начните вводить адрес...',
  error,
  disabled,
  cityHint,
}: AddressInputProps) {
  const uid = useId()
  const listboxId = `${uid}-listbox`
  const rootRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState(value)
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  // Suppresses the next debounced fetch right after a programmatic select.
  const justSelectedRef = useRef(false)
  // Aborts an in-flight house drill-down if the user acts again.
  const drillAbortRef = useRef<AbortController | null>(null)
  // Abort any pending drill-down on unmount (no setState after teardown).
  useEffect(() => () => drillAbortRef.current?.abort(), [])

  // Keep the visible text in sync if the parent resets `value` (e.g. form reset).
  useEffect(() => {
    setQuery(value)
  }, [value])

  // Debounced fetch against the authenticated proxy.
  useEffect(() => {
    if (justSelectedRef.current) {
      justSelectedRef.current = false
      return
    }
    const q = query.trim()
    if (q.length < MIN_CHARS) {
      setSuggestions([])
      setOpen(false)
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      const results = await searchAddress(q, {
        count: MAX_SUGGESTIONS,
        // Bias + hard-restrict to the chosen city so even one letter yields
        // relevant in-city streets (no cross-region noise). street→house bounds
        // keep the list at address granularity (streets, then houses as the
        // number is typed) instead of cities/regions.
        ...(cityHint ? { locations: [{ city: cityHint }], restrictValue: true } : {}),
        fromBound: 'street',
        toBound: 'house',
        signal: ctrl.signal,
      })
      setSuggestions(results)
      setHighlighted(-1)
      setOpen(results.length > 0)
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query, cityHint])

  // Close on outside click.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const select = useCallback(
    (s: AddressSuggestion) => {
      // City-less, pretty-printed address — the city lives in its own field.
      const short = formatShortAddress(s, cityHint)

      // Street picked → drill down to its houses (Я-style «улица → дома»), keep
      // the dropdown open. Not a final address, so forward text only (no coords);
      // typing a number afterwards narrows the houses via the normal debounce.
      if (isStreetLevel(s)) {
        justSelectedRef.current = true // suppress the debounce the setQuery triggers
        setQuery(`${short}, `)
        setHighlighted(-1)
        setOpen(true)
        const ctrl = new AbortController()
        drillAbortRef.current?.abort()
        drillAbortRef.current = ctrl
        searchHouses(s, { count: MAX_SUGGESTIONS, signal: ctrl.signal }).then((houses) => {
          if (ctrl.signal.aborted) return
          setSuggestions(houses)
          setOpen(houses.length > 0)
        }).catch(() => { /* drill-down is best-effort; typing still works */ })
        onChange(short)
        return
      }

      // House/flat-level → commit with coordinates.
      justSelectedRef.current = true
      setQuery(short)
      setSuggestions([])
      setOpen(false)
      setHighlighted(-1)
      const lat = s.data?.geo_lat ? parseFloat(s.data.geo_lat) : undefined
      const lng = s.data?.geo_lon ? parseFloat(s.data.geo_lon) : undefined
      onChange(
        short,
        lat !== undefined && Number.isFinite(lat) ? lat : undefined,
        lng !== undefined && Number.isFinite(lng) ? lng : undefined,
        { fiasId: s.data?.fias_id, kladrId: s.data?.kladr_id },
      )
    },
    [onChange, cityHint],
  )

  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const text = e.target.value
      setQuery(text)
      // A keystroke supersedes any in-flight house drill-down — otherwise a slow
      // searchHouses could resolve after the debounced search and clobber the
      // freshly-typed suggestions (latest-action-wins).
      drillAbortRef.current?.abort()
      // Free-text edit drops any previously-attached coordinates (manual entry).
      onChange(text)
    },
    [onChange],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!open || suggestions.length === 0) {
        if (e.key === 'ArrowDown' && suggestions.length > 0) setOpen(true)
        return
      }
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setHighlighted((i) => (i + 1) % suggestions.length)
          break
        case 'ArrowUp':
          e.preventDefault()
          setHighlighted((i) => (i <= 0 ? suggestions.length - 1 : i - 1))
          break
        case 'Enter': {
          const chosen = suggestions[highlighted]
          if (chosen) {
            e.preventDefault()
            select(chosen)
          }
          break
        }
        case 'Escape':
          // Also abort any in-flight house drill-down so its late .then() can't
          // re-open the dropdown the user just dismissed.
          drillAbortRef.current?.abort()
          setOpen(false)
          break
      }
    },
    [open, suggestions, highlighted, select],
  )

  return (
    <div ref={rootRef} className="relative">
      <input
        type="text"
        role="combobox"
        aria-label={placeholder}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={highlighted >= 0 ? `${uid}-opt-${highlighted}` : undefined}
        autoComplete="off"
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        className={cn(
          'h-11 w-full rounded-xl border bg-surface-base pl-4 pr-4 text-[14px] text-foreground outline-none transition-colors',
          'placeholder:text-muted-foreground/50',
          'focus:border-primary focus:ring-2 focus:ring-primary/10',
          error ? 'border-state-error' : 'border-border-rest',
        )}
      />
      {open && suggestions.length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-border-rest bg-surface-base py-1 shadow-lg"
        >
          {suggestions.map((s, i) => (
            <div
              key={`${s.value}-${i}`}
              id={`${uid}-opt-${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={i === highlighted}
              onMouseEnter={() => setHighlighted(i)}
              onMouseDown={(e) => {
                e.preventDefault() // keep focus; fire before blur
                select(s)
              }}
              className={cn(
                'cursor-pointer px-4 py-2 text-[14px] text-foreground',
                i === highlighted ? 'bg-primary/10' : 'hover:bg-surface-muted',
              )}
            >
              {formatShortAddress(s, cityHint)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

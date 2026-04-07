'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { MapPin, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const DADATA_URL = 'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address'
const DADATA_TOKEN = process.env.NEXT_PUBLIC_DADATA_TOKEN ?? ''

interface Suggestion {
  value: string
  data: {
    geo_lat: string | null
    geo_lon: string | null
    city: string | null
    region: string | null
  }
}

interface AddressInputProps {
  value: string
  onChange: (value: string, lat?: number, lng?: number) => void
  placeholder?: string
  error?: boolean
  disabled?: boolean
}

export function AddressInput({ value, onChange, placeholder = 'Начните вводить адрес...', error, disabled }: AddressInputProps) {
  const [query, setQuery] = useState(value)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Sync external value
  useEffect(() => { setQuery(value) }, [value])

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const fetchSuggestions = useCallback(async (q: string) => {
    if (!DADATA_TOKEN || q.length < 3) { setSuggestions([]); return }
    setLoading(true)
    try {
      const res = await fetch(DADATA_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Token ${DADATA_TOKEN}`,
        },
        body: JSON.stringify({ query: q, count: 7 }),
      })
      if (res.ok) {
        const data = await res.json()
        setSuggestions(data.suggestions ?? [])
        setOpen(true)
      }
    } catch {
      // silently fail — user can still type freely
    } finally {
      setLoading(false)
    }
  }, [])

  function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value
    setQuery(v)
    onChange(v)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchSuggestions(v), 300)
  }

  function handleSelect(s: Suggestion) {
    setQuery(s.value)
    const lat = s.data.geo_lat ? parseFloat(s.data.geo_lat) : undefined
    const lng = s.data.geo_lon ? parseFloat(s.data.geo_lon) : undefined
    onChange(s.value, lat, lng)
    setOpen(false)
    setSuggestions([])
  }

  // Fallback: no DaData token — just a regular input
  if (!DADATA_TOKEN) {
    return (
      <div className="relative">
        <MapPin size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); onChange(e.target.value) }}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            'h-11 w-full rounded-xl border bg-surface-base pl-10 pr-4 text-[14px] text-foreground outline-none transition-colors',
            'placeholder:text-muted-foreground/50',
            'focus:border-primary focus:ring-2 focus:ring-primary/10',
            error ? 'border-state-error' : 'border-border-rest',
          )}
        />
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative">
      <MapPin size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      {loading && <Loader2 size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
      <input
        ref={inputRef}
        value={query}
        onChange={handleInput}
        onFocus={() => { setFocused(true); if (suggestions.length > 0) setOpen(true) }}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        className={cn(
          'h-11 w-full rounded-xl border bg-surface-base pl-10 pr-10 text-[14px] text-foreground outline-none transition-colors',
          'placeholder:text-muted-foreground/50',
          'focus:border-primary focus:ring-2 focus:ring-primary/10',
          error ? 'border-state-error' : 'border-border-rest',
        )}
      />

      {/* Dropdown */}
      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-60 overflow-y-auto rounded-xl border border-border-rest bg-white p-1 shadow-lg">
          {suggestions.map((s, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(s)}
              className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors hover:bg-surface-tinted"
            >
              <MapPin size={14} className="mt-0.5 shrink-0 text-primary/60" />
              <span className="text-foreground">{s.value}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

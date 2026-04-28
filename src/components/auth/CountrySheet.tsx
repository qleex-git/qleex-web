'use client'

import { useState, useMemo } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'
import { getAllCountries } from '@/lib/phone-countries'
import type { PhoneCountry } from '@/lib/phone-countries'
import { cn } from '@/lib/utils'

interface CountrySheetProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  selected: PhoneCountry | null
  onSelect: (country: PhoneCountry) => void
}

export function CountrySheet({ open, onOpenChange, selected, onSelect }: CountrySheetProps) {
  const [query, setQuery] = useState('')

  const countries = useMemo(() => getAllCountries(), [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return countries
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.iso.toLowerCase().includes(q)
    )
  }, [countries, query])

  function handleSelect(country: PhoneCountry) {
    onSelect(country)
    onOpenChange(false)
    setQuery('')
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setQuery('') }}>
      <SheetContent side="bottom" className="rounded-t-3xl h-[85svh] flex flex-col p-0">
        <SheetHeader className="px-4 pt-5 pb-3 shrink-0">
          <SheetTitle>Выберите страну</SheetTitle>
          {/* Search */}
          <div className="relative mt-2">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию или коду..."
              className="pl-9 rounded-xl h-10"
              autoFocus // eslint-disable-line jsx-a11y/no-autofocus
            />
          </div>
        </SheetHeader>

        {/* Список стран */}
        <div className="flex-1 overflow-y-auto px-2 pb-6">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-text-muted">Страна не найдена</p>
          ) : (
            filtered.map((c) => (
              <button
                key={c.iso}
                onClick={() => handleSelect(c)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                  selected?.iso === c.iso
                    ? 'bg-primary/10 text-primary'
                    : 'hover:bg-surface-tinted'
                )}
              >
                <span className="text-xl leading-none w-7 shrink-0">{c.flag}</span>
                <span className="flex-1 text-sm font-medium truncate">{c.name}</span>
                <span className="text-sm text-text-muted shrink-0">{c.dialCode}</span>
              </button>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

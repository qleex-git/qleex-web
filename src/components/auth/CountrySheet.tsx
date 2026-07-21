'use client'

import { useState, useMemo } from 'react'
import { BottomSheet } from '@/components/shared/BottomSheet'
import { DrawerClose } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Search, X } from 'lucide-react'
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
    <BottomSheet
      open={open}
      onOpenChange={(v) => { onOpenChange(v); if (!v) setQuery('') }}
      title="Выберите страну"
      // Radix's SheetContent drew a close button by default; vaul's does not.
      // Swipe, overlay tap and Escape all still close this — but the panel is
      // 85svh tall, so the overlay is a sliver, and a gesture is not an
      // affordance anyone can see. Put the explicit control back.
      headerRight={
        <DrawerClose
          aria-label="Закрыть"
          data-vaul-no-drag
          className="-mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <X size={20} />
        </DrawerClose>
      }
      // A fixed tall sheet, not a capped one: the list is ~200 rows and a sheet
      // that resizes to its content would jump on every keystroke of the search.
      // `h-*` and `max-h-*` are different property groups to tailwind-merge, so
      // the base cap is cleared explicitly by BottomSheet's heightClass path
      // rather than by hoping this class displaces it.
      heightClass="h-[85svh]"
      bodyClassName="px-2"
      stickyTop={
        <div className="relative px-4 pb-3">
          <Search
            size={15}
            className="absolute left-7 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по названию или коду..."
            className="pl-9 rounded-xl h-10"
            // Kept: BottomSheet's `autoFocus` only guarantees focus lands
            // INSIDE the panel; this puts it on the field a search-first list
            // is for. It is a dialog, so it cannot steal focus on page load —
            // the rule's actual hazard.
            autoFocus // eslint-disable-line jsx-a11y/no-autofocus
          />
        </div>
      }
    >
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
    </BottomSheet>
  )
}

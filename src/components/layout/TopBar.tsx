'use client'

import { MapPin, ChevronDown } from 'lucide-react'
import { useCityStore } from '@/stores/city'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { CITIES } from '@/stores/city'
import { cn } from '@/lib/utils'
import { usePathname } from 'next/navigation'
import Link from 'next/link'

export function TopBar() {
  const { selectedCity, setCity } = useCityStore()
  const pathname = usePathname()

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/support') ||
    pathname.startsWith('/master/')
  ) return null

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
        <Link href="/" className="text-xl font-bold tracking-tight text-primary">Qlee</Link>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1 text-sm font-medium">
              <MapPin size={14} className="text-primary" />
              {selectedCity.name}
              <ChevronDown size={14} className="text-muted-foreground" />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>Выберите город</SheetTitle>
            </SheetHeader>
            <div className="mt-4 flex flex-col gap-2 pb-6">
              {CITIES.map((city) => (
                <button
                  key={city.id}
                  onClick={() => setCity(city)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors',
                    selectedCity.id === city.id
                      ? 'bg-primary/10 text-primary font-medium'
                      : 'hover:bg-muted'
                  )}
                >
                  <MapPin size={16} />
                  {city.name}
                </button>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}

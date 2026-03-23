'use client'

import { CalendarDays } from 'lucide-react'

interface ClientCardVisitsTabProps {
  clientId: string
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ClientCardVisitsTab({ clientId }: ClientCardVisitsTabProps) {
  return (
    <div data-testid="visits-tab" className="flex flex-col items-center justify-center py-12 text-center">
      <CalendarDays size={40} className="text-muted-foreground/30 mb-3" />
      <p className="text-sm text-muted-foreground">
        Визиты будут доступны в следующем обновлении
      </p>
    </div>
  )
}

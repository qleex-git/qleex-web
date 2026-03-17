'use client'

import { ShieldX } from 'lucide-react'

export function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <ShieldX size={48} className="text-muted-foreground mb-4" />
      <h2 className="text-xl font-semibold mb-2">Нет доступа</h2>
      <p className="text-sm text-muted-foreground">У вас нет прав для просмотра этой страницы</p>
    </div>
  )
}

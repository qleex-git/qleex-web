'use client'

import { ShieldX } from 'lucide-react'

export function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <ShieldX size={48} className="text-text-muted mb-4" />
      <h2 className="text-xl font-semibold mb-2">Нет доступа</h2>
      <p className="text-sm text-text-muted">У вас нет прав для просмотра этой страницы</p>
    </div>
  )
}

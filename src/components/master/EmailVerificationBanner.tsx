'use client'

import { useState } from 'react'
import { Mail, X, ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import Link from 'next/link'

/**
 * Shows a banner in master dashboard when email is not linked.
 * Dismissible per session, but comes back on next login.
 */
export function EmailVerificationBanner() {
  const user = useAuthStore(s => s.user)
  const [dismissed, setDismissed] = useState(false)

  // Don't show if email already linked, or dismissed, or no user
  if (!user || user.email || dismissed) return null

  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-200/50 bg-amber-50 px-4 py-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100">
        <Mail size={18} className="text-amber-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-amber-900">Добавьте email</p>
        <p className="text-[12px] text-amber-700/70">Для уведомлений и восстановления доступа</p>
      </div>
      <Link
        href="/master/profile"
        className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-amber-600"
      >
        Добавить <ChevronRight size={12} />
      </Link>
      <button
        onClick={() => setDismissed(true)}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-amber-400 hover:bg-amber-100 hover:text-amber-600 transition-colors"
        aria-label="Закрыть"
      >
        <X size={16} />
      </button>
    </div>
  )
}

'use client'

import { PartyPopper, X } from 'lucide-react'

interface ProfileCompleteCelebrationProps {
  visible: boolean
  onDismiss: () => void
}

export function ProfileCompleteCelebration({ visible, onDismiss }: ProfileCompleteCelebrationProps) {
  if (!visible) return null

  return (
    <div
      data-testid="profile-complete-celebration"
      className="relative rounded-2xl border bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 p-5 space-y-2"
    >
      <button
        onClick={onDismiss}
        className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-lg text-text-muted hover:text-foreground hover:bg-surface-tinted transition-colors"
        aria-label="Закрыть"
        data-testid="celebration-dismiss"
      >
        <X size={16} />
      </button>

      <div className="flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-100 dark:bg-green-900/40">
          <PartyPopper size={20} className="text-green-600 dark:text-green-400" />
        </div>
        <h3 className="font-semibold text-green-800 dark:text-green-300">Профиль готов!</h3>
      </div>

      <p className="text-sm text-green-700/80 dark:text-green-400/70">
        Клиенты уже могут вас найти и записаться
      </p>
    </div>
  )
}

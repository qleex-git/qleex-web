'use client'

import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Mail, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import {
  useUiState,
  useUpdateUiState,
  isDismissedRecently,
  SEVEN_DAYS_MS,
} from '@/hooks/useUiState'
import { EmailAddDialog } from './EmailAddDialog'

/**
 * Phase-1 nudge for phone-only users. Lives at the top of every authenticated
 * surface (mounted from the layout); silently no-ops when:
 *  - user is unauthenticated,
 *  - user already has a verified email (`user.email` set), or
 *  - user dismissed the banner within the last 7 days.
 *
 * Soft-block by design — Phase 1 of `docs/plans/email-system.md` §14.2 is
 * banner-only, no booking impact. Phase 3 flips
 * `app.email.required-for-booking` and `EmailVerificationGuard` will start
 * rejecting in-cohort users without an email; until then this banner is the
 * only visible cue.
 *
 * Dismissal state lives on the user account (`users.ui_state.emailBannerDismissedAt`)
 * not in browser localStorage — a new account in the same browser must NOT
 * inherit the previous user's dismissal. See PR-1 in plan
 * `~/.claude/plans/snazzy-swinging-river.md`.
 */
export function EmailMissingBanner() {
  const { isAuthenticated, user } = useAuthStore(
    useShallow((s) => ({ isAuthenticated: s.isAuthenticated, user: s.user })),
  )
  const uiState = useUiState()
  const updateUiState = useUpdateUiState()
  const [dialogOpen, setDialogOpen] = useState(false)

  function handleDismiss() {
    updateUiState.mutate({ emailBannerDismissedAt: new Date().toISOString() })
  }

  if (!isAuthenticated || !user) return null
  if (user.email) return null
  if (isDismissedRecently(uiState.emailBannerDismissedAt, SEVEN_DAYS_MS)) return null

  return (
    <>
      <div
        role="status"
        data-testid="email-missing-banner"
        className="border-b border-border-rest bg-surface-tinted text-xs"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-5 py-1.5 sm:px-8">
          <Mail size={14} className="shrink-0 text-primary" />
          <p className="flex-1 min-w-0 truncate text-foreground">
            <span className="font-medium">Чеки и напоминания на email</span>
            <span className="text-text-secondary"> — добавьте свой адрес</span>
          </p>
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            data-testid="email-missing-banner-cta"
            className="shrink-0 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            Добавить
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Скрыть на неделю"
            data-testid="email-missing-banner-dismiss"
            className="shrink-0 rounded-full p-0.5 text-text-secondary transition-colors hover:bg-surface-tinted"
          >
            <X size={14} />
          </button>
        </div>
      </div>
      <EmailAddDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  )
}

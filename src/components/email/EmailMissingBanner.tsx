'use client'

import { useState, useSyncExternalStore } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Mail, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { EmailAddDialog } from './EmailAddDialog'

const DISMISS_KEY = 'qleex.emailMissingBanner.dismissedAt'
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
// Pub-sub plumbing for `useSyncExternalStore`. Components subscribe; the
// dismiss button writes localStorage then calls notifyDismiss, which fans
// the React reconciler out to every mounted banner so each re-reads the
// snapshot. Cross-tab dismissal isn't wired (no `storage` event listener)
// — single-tab is the only case that matters in practice.
const dismissListeners = new Set<() => void>()
function notifyDismiss() {
  for (const fn of dismissListeners) fn()
}
function subscribeDismiss(fn: () => void) {
  dismissListeners.add(fn)
  return () => {
    dismissListeners.delete(fn)
  }
}

/**
 * Snapshot returns a primitive boolean. React's useSyncExternalStore stability
 * contract is satisfied by value-equal primitives — two reads returning `false`
 * are referentially identical regardless of how the value was computed (no
 * "tearing" risk that the warning addresses; that warning fires when snapshots
 * allocate a new object or array per call). The TTL boundary transition
 * (`true` → `false` after 7 days without a notify) is sub-render-frequency by
 * 9 orders of magnitude — Date.now() advances < 1ms between consecutive
 * getSnapshot calls in the same render. The banner re-evaluates on the next
 * mount or notify regardless, which is the intended UX.
 */
function readDismissSnapshot(): boolean | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY)
    const dismissedAt = raw ? Number(raw) : null
    return !!(dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS)
  } catch {
    // localStorage blocked (private mode, ITP) — banner stays visible by default.
    return false
  }
}
function readServerSnapshot(): undefined {
  // SSR has no localStorage; render nothing on the server to avoid hydration mismatch.
  return undefined
}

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
 * Dismissal state lives in localStorage (per-device, intentional — losing
 * the dismissal on browser switch is acceptable cost for not adding a
 * server-side preference column for a temporary nudge).
 */
export function EmailMissingBanner() {
  // useShallow: one combined selector → one subscription → one re-render per
  // store change. Two separate `useAuthStore(s => s.x)` calls would mean two
  // subscriptions; an atomic login/logout (which mutates both fields) would
  // re-render this banner twice. The banner sits in the root layout and
  // mounts on every authenticated page — re-render cost matters.
  const { isAuthenticated, user } = useAuthStore(
    useShallow((s) => ({ isAuthenticated: s.isAuthenticated, user: s.user })),
  )
  const [dialogOpen, setDialogOpen] = useState(false)
  // useSyncExternalStore — React's documented escape from the
  // "no Date.now() in render" + "no setState in effect" purity rules when
  // syncing with localStorage. Snapshot reads happen during commit (not
  // render); SSR returns undefined so the banner is hydration-safe.
  const dismissed = useSyncExternalStore(subscribeDismiss, readDismissSnapshot, readServerSnapshot)

  function handleDismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {
      // Same rationale as above — ignore quota / blocked-storage errors silently.
    }
    notifyDismiss()
  }

  if (dismissed === undefined) return null
  if (!isAuthenticated || !user) return null
  if (user.email) return null
  if (dismissed) return null

  return (
    <>
      <div
        role="status"
        data-testid="email-missing-banner"
        className="border-b border-border-rest bg-surface-tinted text-sm"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3 sm:px-8">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-primary">
            <Mail size={16} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground">Добавьте email</p>
            <p className="text-text-secondary">Получайте подтверждения броней и фискальные чеки.</p>
          </div>
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            data-testid="email-missing-banner-cta"
            className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            Добавить
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Скрыть на неделю"
            data-testid="email-missing-banner-dismiss"
            className="shrink-0 rounded-full p-1 text-text-secondary transition-colors hover:bg-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>
      <EmailAddDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  )
}

'use client'

import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/lib/api/helpers'
import { useAuthStore } from '@/stores/auth'
import type { ApiResponse, User } from '@/types/api'

/**
 * Per-account UI state — dismissals + preferences — exposed by the backend
 * on `users.ui_state` JSONB and returned in `whoami` (`GET /api/v1/app/me`).
 *
 * Why per-account (and not per-browser like the old localStorage flags):
 * a new account in the same browser must NOT inherit the previous account's
 * dismissals. See plan: `~/.claude/plans/snazzy-swinging-river.md` PR-1.
 *
 * Why `.passthrough()`: forward-compatible. The backend can add new keys to
 * the allowlist before the FE knows about them — parsing won't strip them
 * out of the cached `user.uiState`. Old FE versions on a new BE just ignore
 * unknown keys.
 */
const UiStateSchema = z
  .object({
    /** ISO timestamp of when user dismissed the "Добавьте email" banner. */
    emailBannerDismissedAt: z.string().nullable().optional(),
    /** ISO timestamp of when user dismissed the push-permission prompt. */
    pushPromptDismissedAt: z.string().nullable().optional(),
    /** ISO timestamp of when user dismissed the geolocation pre-prompt. */
    geolocationDismissedAt: z.string().nullable().optional(),
    /** User's preferred route-mode in RouteChoiceSheet — mirrors TransportMode. */
    preferredRouteMode: z.enum(['car', 'public', 'walk', 'taxi']).nullable().optional(),
    /** User's "remember choice" map provider — mirrors RouteProvider. */
    preferredMapProvider: z
      .enum(['yandex_maps', 'yandex_go', 'two_gis', 'google_maps', 'apple_maps', 'system_fallback'])
      .nullable()
      .optional(),
    /** Server hint: show the push-permission prompt next visit (set post-first-booking). */
    shouldOfferPush: z.boolean().optional(),
  })
  .passthrough()

export type UiState = z.infer<typeof UiStateSchema>

const EMPTY_UI_STATE: Record<string, unknown> = Object.freeze({})

/** Reads the current user's ui_state from the auth store. */
export function useUiState(): UiState {
  // CRITICAL: the selector MUST return a stable reference between renders or
  // Zustand's default Object.is comparison sees a new value every render and
  // forces an infinite re-render loop. Returning the raw `s.user?.uiState`
  // (a stable property reference) and falling back to EMPTY_UI_STATE outside
  // the selector keeps the subscription stable.
  const raw = useAuthStore((s) => s.user?.uiState) ?? EMPTY_UI_STATE
  // safeParse → return empty on parse error rather than throw — UI must
  // render even if the backend ships a value we can't validate yet.
  const parsed = UiStateSchema.safeParse(raw)
  return parsed.success ? parsed.data : {}
}

/**
 * Mutation that PATCHes a partial ui_state to the server and applies the
 * server's merged response back into the auth store.
 *
 * Optimistic apply on `onMutate` so dismissals feel instant; rollback on
 * error. We use the response body (the freshly-merged `UserDto`) directly
 * rather than re-fetching whoami — that avoids both a roundtrip and a race
 * window where a concurrent ui_state mutation might land between our PATCH
 * and a subsequent invalidate.
 */
export function useUpdateUiState() {
  const setUser = useAuthStore((s) => s.setUser)

  return useMutation({
    mutationFn: async (patch: Partial<UiState>): Promise<User> => {
      const res = await api.patch<ApiResponse<User>>('/app/me/ui-state', patch)
      const data = res.data.data
      if (!data) throw new Error('ui_state PATCH returned no data')
      return data
    },
    onMutate: async (patch) => {
      const prev = useAuthStore.getState().user
      if (prev) {
        setUser({
          ...prev,
          uiState: { ...(prev.uiState ?? {}), ...patch },
        } as User)
      }
      return { prev }
    },
    onSuccess: (user) => {
      // Response body wins over optimistic apply — server may have additional
      // keys we don't know about, and timestamps are server-canonical.
      setUser(user)
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.prev) setUser(ctx.prev)
    },
  })
}

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

/**
 * True if [iso] is a valid ISO timestamp and the elapsed time since it is
 * less than [ttlMs]. Used by banner gates: "did user dismiss recently?".
 */
export function isDismissedRecently(
  iso: string | null | undefined,
  ttlMs: number = SEVEN_DAYS_MS,
  now: number = Date.now(),
): boolean {
  if (!iso) return false
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return false
  return now - t < ttlMs
}

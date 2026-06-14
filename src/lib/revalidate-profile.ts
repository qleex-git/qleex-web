import { useAuthStore } from '@/stores/auth'

/**
 * Best-effort flush of a master's PUBLIC profile page cache (`/m/[slug]`) after
 * the master edits their avatar / portfolio / profile fields.
 *
 * The public page is ISR-cached for 5 min; this calls the on-demand revalidation
 * route so the change is visible immediately instead of after the cache window.
 *
 * Fire-and-forget: a failed revalidation only means the page falls back to the
 * normal 5-min refresh, so we never surface an error or block the mutation's
 * success toast on it.
 */
export async function revalidatePublicProfile(slug?: string | null): Promise<void> {
  if (!slug) return
  try {
    const token = useAuthStore.getState().accessToken
    await fetch('/api/revalidate-master', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ slug }),
      keepalive: true,
    })
  } catch (e) {
    // Swallow — the ISR window is the safety net. Warn (not error) so ops has a
    // signal if revalidation starts failing without changing the success UX.
    console.warn('[revalidate-profile] best-effort revalidation failed', e)
  }
}

/**
 * Map tile configuration — single source for `MAP_STYLE_URL`. Swapping
 * providers (OpenFreeMap → MapTiler → self-hosted Planetiler) is a single
 * env-var change, not a code change.
 *
 * The default style is a local JSON committed under public/ that currently
 * references tiles.openfreemap.org. When moving off it, set
 * `NEXT_PUBLIC_TILE_STYLE_URL` to the new style URL and ensure the new
 * origin is allowed in middleware.ts CSP `connect-src` + `img-src`.
 */

const DEFAULT_TILE_STYLE_URL = '/map-style-qleex.json'

export const MAP_STYLE_URL =
  process.env.NEXT_PUBLIC_TILE_STYLE_URL?.trim() || DEFAULT_TILE_STYLE_URL

/**
 * Origin to preconnect from <head>. Derived from MAP_STYLE_URL so the
 * preconnect is accurate regardless of provider swap.
 *
 * Returns null for same-origin styles (no preconnect gain).
 */
export function tileOriginForPreconnect(): string | null {
  try {
    const u = new URL(MAP_STYLE_URL, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    if (typeof window !== 'undefined' && u.origin === window.location.origin) return null
    return u.origin
  } catch {
    return null
  }
}

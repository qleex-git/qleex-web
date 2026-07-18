/**
 * Cookie helpers for the auto-city feature.
 *
 * Layered design (HH.ru pattern):
 *   - `qleex_city_id`        — canonical city.id (e.g. "moscow"). Read by SSR
 *                              for the initial render.
 *   - `qleex_city_clarified` — three-state confirmation flag:
 *                              "NOT_SET" — geoip-detected, user hasn't confirmed
 *                              "TRUE"    — user explicitly confirmed or picked
 *                              "FALSE"   — user explicitly rejected (rare; we
 *                                          keep the inferred city but suppress
 *                                          re-asking until cookie expires)
 *
 * Cookie scope:
 *   - Production: `Domain=.qleex.com` so master.qleex.com / admin.qleex.com /
 *     qleex.com share the same selection.
 *   - Dev: domain omitted → host-only on `localhost`.
 *
 * TTL: 1 year. Avito's 17 years is excessive (locks user into a stale guess
 * for life); Yandex's 1 month re-prompts annoyingly often after a single
 * inactive period. 1 year is the HH.ru sweet spot.
 *
 * Important: this file runs in BOTH Edge runtime (middleware) and Node.js
 * (server components, API routes). Keep dependencies zero — no node:* and
 * no DOM globals. Cookie parsing is via `request.cookies.get()` (Next API),
 * never via document.cookie at this layer.
 */

import type { NextRequest, NextResponse } from 'next/server'

export const CITY_COOKIE = 'qleex_city_id'
export const CLARIFIED_COOKIE = 'qleex_city_clarified'

export type ClarifiedState = 'NOT_SET' | 'TRUE' | 'FALSE'

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/**
 * Domain attribute for cross-subdomain sharing in production.
 *
 * In prod the apex is `.qleex.com`. The leading dot is what makes the
 * cookie visible across all subdomains (master.qleex.com, admin.qleex.com).
 * Same pattern as Avito (`.avito.ru`), Yandex (`.yandex.ru`), HH (`.hh.ru`).
 *
 * In dev (localhost / *.localhost) we omit Domain entirely → the browser
 * makes the cookie host-only. This is the documented dev-mode trade-off:
 * `master.localhost` and `localhost` do NOT share the cookie. Setting
 * `Domain=.localhost` would not work either (browsers reject it because
 * `.localhost` isn't on the Public Suffix List). Workaround for dev: pick
 * the city once per subdomain you test from.
 */
function cookieDomain(): string | undefined {
  return process.env.NODE_ENV === 'production' ? '.qleex.com' : undefined
}

export interface CityCookieValues {
  cityId: string | null
  clarified: ClarifiedState | null
}

export function readCityCookie(req: NextRequest): CityCookieValues {
  return {
    cityId: req.cookies.get(CITY_COOKIE)?.value ?? null,
    clarified: parseClarified(req.cookies.get(CLARIFIED_COOKIE)?.value ?? null),
  }
}

function parseClarified(raw: string | null): ClarifiedState | null {
  if (raw === 'NOT_SET' || raw === 'TRUE' || raw === 'FALSE') return raw
  return null
}

/**
 * Set both city cookies on a response. Used by the middleware geo-bootstrap
 * branch and by client API handlers when the user explicitly picks a city.
 */
export function setCityCookies(
  res: NextResponse,
  cityId: string,
  clarified: ClarifiedState,
  /**
   * Cookie lifetime. Defaults to a year for a real detection / explicit pick.
   * Pass a short value for a *cached miss* (backend down / no IP) so a transient
   * outage can't lock a cold-cookie visitor to the fallback city for a year —
   * the cookie expires and the next visit re-detects once the backend recovers.
   */
  maxAgeSeconds: number = ONE_YEAR_SECONDS,
): void {
  const domain = cookieDomain()
  const safeCityId = cityId.replace(/[^\w-]/g, '')
  res.cookies.set(CITY_COOKIE, safeCityId, {
    maxAge: maxAgeSeconds,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: false,        // SSR-readable AND client-readable: we read it from useCityStore for the chip / banner.
    path: '/',
    domain,
  })
  res.cookies.set(CLARIFIED_COOKIE, clarified, {
    maxAge: maxAgeSeconds,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: false,
    path: '/',
    domain,
  })
}

/**
 * Browser-side equivalent of [setCityCookies] for use in 'use client'
 * components (CityConfirmBanner, useCityStore.setCity). Centralises the
 * same Domain / SameSite / Secure attributes so a future tweak (e.g.
 * tightening to SameSite=Strict) lives in one place.
 *
 * No-op outside the browser — server components / Edge runtime should
 * use [setCityCookies] which writes via NextResponse.cookies API.
 */
export function writeCityCookieClient(name: string, value: string): void {
  if (typeof document === 'undefined') return
  const domain = process.env.NODE_ENV === 'production' ? '; Domain=.qleex.com' : ''
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  document.cookie =
    `${name}=${value}; Max-Age=${ONE_YEAR_SECONDS}; Path=/; SameSite=Lax${secure}${domain}`
}

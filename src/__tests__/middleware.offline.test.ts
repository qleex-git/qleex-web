import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '../middleware'

/**
 * Middleware in Offline Settlement Mode:
 *   - every PAYMENT_ROUTES_BY_CONTEXT[ctx] entry → 302 to getPaymentFallback(ctx)
 *     on the SAME origin (absolute URL, no cross-host hop)
 *   - non-payment routes continue through decideDebug unchanged
 *   - invariant: fallback path itself is never redirected (no loop)
 */

function req(pathWithSearch: string, host: string): NextRequest {
  const url = new URL(pathWithSearch, `https://${host}`)
  return new NextRequest(url, { headers: new Headers({ host }) })
}

function expectPaymentRedirect(
  res: Awaited<ReturnType<typeof middleware>>,
  expectedHost: string,
  expectedPath: string,
) {
  expect(res.status).toBe(302)
  const location = res.headers.get('location')
  expect(location).not.toBeNull()
  // Same-origin absolute URL
  expect(location).toBe(`https://${expectedHost}${expectedPath}`)
}

describe('middleware — Offline Settlement Mode payment-route deny', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
  })

  // ─── Client host ─────────────────────────────────────────────────────
  describe('client host (qleex.com)', () => {
    it.each([
      '/profile/cards',
      '/profile/cards/bind-return',
      '/profile/devices',
      '/profile/promo-codes',
      '/profile/gift-cards',
      '/bookings/payment-return',
      '/bookings/payment-return?bookingId=abc',
    ])('%s → 302 /', async (path) => {
      const res = await middleware(req(path, 'qleex.com'))
      expectPaymentRedirect(res, 'qleex.com', '/')
    })

    it('/bookings (non-payment) passes through — no 302', async () => {
      const res = await middleware(req('/bookings', 'qleex.com'))
      expect(res.status).not.toBe(302)
    })

    it('/ (fallback path itself) is NEVER redirected', async () => {
      const res = await middleware(req('/', 'qleex.com'))
      // Either passes through or gets non-payment-related routing, but not our 302 to /
      // (which would be a loop).
      const location = res.headers.get('location')
      // A loop would be a 302 from / to /. Assert we don't do that.
      if (res.status === 302) {
        expect(location).not.toBe('https://qleex.com/')
      }
    })
  })

  // ─── Master host ─────────────────────────────────────────────────────
  describe('master host (master.qleex.com)', () => {
    it.each([
      '/payouts',
      '/packages',
      '/master/payouts',
      '/master/payouts/abc-123',
      '/master/packages',
    ])('%s → 302 /dashboard', async (path) => {
      const res = await middleware(req(path, 'master.qleex.com'))
      expectPaymentRedirect(res, 'master.qleex.com', '/dashboard')
    })

    it('/dashboard (fallback) is NEVER self-redirected', async () => {
      const res = await middleware(req('/dashboard', 'master.qleex.com'))
      if (res.status === 302) {
        expect(res.headers.get('location')).not.toBe('https://master.qleex.com/dashboard')
      }
    })

    it('/calendar (non-payment) — no payment 302', async () => {
      const res = await middleware(req('/calendar', 'master.qleex.com'))
      // Might be rewritten to /master/calendar by policy, but not redirected to /dashboard
      // by our Offline branch.
      if (res.status === 302) {
        expect(res.headers.get('location')).not.toBe('https://master.qleex.com/dashboard')
      }
    })
  })

  // ─── Admin host ──────────────────────────────────────────────────────
  describe('admin host (admin.qleex.com)', () => {
    it.each([
      '/admin/payments',
      '/admin/payouts',
      '/admin/payouts/abc-123',
      '/admin/analytics/revenue',
    ])('%s → 302 /dashboard', async (path) => {
      const res = await middleware(req(path, 'admin.qleex.com'))
      expectPaymentRedirect(res, 'admin.qleex.com', '/dashboard')
    })

    it('/admin/analytics (non-payment overview) — admin policy decides, flag=off unchanged vs flag=on', async () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
      const offlineRes = await middleware(req('/admin/analytics', 'admin.qleex.com'))
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
      const onlineRes = await middleware(req('/admin/analytics', 'admin.qleex.com'))
      // Same decision regardless of flag — our Offline branch did not fire.
      expect(offlineRes.status).toBe(onlineRes.status)
      expect(offlineRes.headers.get('location')).toBe(onlineRes.headers.get('location'))
    })
  })

  // ─── Flag=on behavior ───────────────────────────────────────────────
  describe('flag=on — payment routes pass through', () => {
    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
    })

    it('client /profile/cards does NOT hit Offline deny', async () => {
      const res = await middleware(req('/profile/cards', 'qleex.com'))
      // May still be decideDebug'd, but not by our 302-to-/ Offline branch.
      if (res.status === 302) {
        expect(res.headers.get('location')).not.toBe('https://qleex.com/')
      }
    })

    it('master /payouts does NOT hit Offline deny (would rewrite to /master/payouts)', async () => {
      const res = await middleware(req('/payouts', 'master.qleex.com'))
      if (res.status === 302) {
        expect(res.headers.get('location')).not.toBe('https://master.qleex.com/dashboard')
      }
    })
  })

  // ─── Cross-host correctness ─────────────────────────────────────────
  describe('same-origin absolute URL — no cross-host hop', () => {
    it('client payment path on client host → redirect stays on qleex.com', async () => {
      const res = await middleware(req('/profile/cards', 'qleex.com'))
      expect(res.headers.get('location')?.startsWith('https://qleex.com')).toBe(true)
    })

    it('master payment path on master host → redirect stays on master.qleex.com', async () => {
      const res = await middleware(req('/master/payouts', 'master.qleex.com'))
      expect(res.headers.get('location')?.startsWith('https://master.qleex.com')).toBe(true)
    })

    it('admin payment path on admin host → redirect stays on admin.qleex.com', async () => {
      const res = await middleware(req('/admin/payments', 'admin.qleex.com'))
      expect(res.headers.get('location')?.startsWith('https://admin.qleex.com')).toBe(true)
    })
  })
})

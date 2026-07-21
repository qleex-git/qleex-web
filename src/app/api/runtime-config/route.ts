import { NextResponse } from 'next/server'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import {
  isPhoneAuthEnabled,
  isFullCardEnabled,
  isTelegramAuthEnabled,
  isOAuthIdentityConnectEnabled,
  isRouteAddressFallbackEnabled,
  isGpsCityDetectEnabled,
  isGeoAutoDetectEnabled,
  isOffPlatformBookEnabled,
  isStubClaimEnabled,
  isInventoryEnabled,
  isClientImportEnabled,
  isWaitlistEnabled,
  isCalendarSyncEnabled,
  isRecurringBreaksEnabled,
  isTaxEnabled,
  isContentEnabled,
  isDemandEnabled,
  isPackageIssueEnabled,
  isReferralEnabled,
} from '@/lib/features'

/**
 * Runtime config probe — returns the feature-flag values baked into the deployed
 * frontend build. `NEXT_PUBLIC_*` flags are build-time only, so this endpoint
 * lets ops verify what the live build actually believes WITHOUT shelling into
 * the host. Pair with backend `/actuator/info` to detect flag drift between
 * frontend (UX layer) and backend (security boundary):
 *
 *   curl https://qleex.com/api/runtime-config | jq .phoneAuthEnabled
 *   curl https://api.qleex.com/actuator/info | jq .app.phoneAuthEnabled
 *
 * They must agree. Drift means either a stale FE build is hitting a flag-on BE,
 * or a flag-on FE is hitting a flag-off BE — both warrant an alert. See
 * `docs/runbooks/phone-auth-toggle.md` for the resolution procedure.
 *
 * Response is intentionally small + non-sensitive — never expose secrets here.
 */
export async function GET() {
  return NextResponse.json(
    {
      phoneAuthEnabled: isPhoneAuthEnabled(),
      paymentsEnabled: isPaymentsEnabled(),
      fullCardEnabled: isFullCardEnabled(),
      telegramAuthEnabled: isTelegramAuthEnabled(),
      oauthIdentityConnectEnabled: isOAuthIdentityConnectEnabled(),
      // Geo / maps flags (build-time inlined) — verify live deploy state.
      geoAutoDetectEnabled: isGeoAutoDetectEnabled(),
      gpsCityDetectEnabled: isGpsCityDetectEnabled(),
      routeAddressFallbackEnabled: isRouteAddressFallbackEnabled(),
      // T1.1 — must agree with backend app.clients.stub-contacts.enabled (flag drift = broken «без телефона»).
      offPlatformBookEnabled: isOffPlatformBookEnabled(),
      // T2.4 — must agree with backend app.clients.stub-claim.enabled (drift = phone-stub never claimable).
      stubClaimEnabled: isStubClaimEnabled(),
      // #11 Инкр.4 — must agree with backend app.inventory.enabled (flag drift = page hits 404 endpoints).
      inventoryEnabled: isInventoryEnabled(),
      // T1.2 — must agree with backend app.clients.import.enabled (flag drift = wizard hits blocked endpoints).
      clientImportEnabled: isClientImportEnabled(),
      // T2.1 — gates the NEW waitlist UI only; the backend waitlist + auto-offer run regardless.
      waitlistEnabled: isWaitlistEnabled(),
      // T2.2 — must agree with backend app.calendarsync.enabled (the controller 404s when off).
      calendarSyncEnabled: isCalendarSyncEnabled(),
      // T1.5 — must agree with backend app.scheduling.recurring-breaks.enabled (404 + inert slot-engine when off).
      recurringBreaksEnabled: isRecurringBreaksEnabled(),
      // Tier 2 — each must agree with its backend app.*.enabled (drift = page/section hits 404).
      taxEnabled: isTaxEnabled(),
      contentEnabled: isContentEnabled(),
      demandEnabled: isDemandEnabled(),
      packageIssueEnabled: isPackageIssueEnabled(),
      // Dark by default until the payments rail is live — the reward is a promo code
      // and promo codes are refused while payments are off.
      referralEnabled: isReferralEnabled(),
    },
    {
      headers: {
        // F29 — `private` (not `public`) so this response never lands in a
        // shared CDN cache and become available to other tenants on the
        // same edge. The payload is intentionally non-sensitive but its
        // existence in a public cache is an information-disclosure
        // surface (anyone with the URL learns feature-flag state of the
        // last cached deploy without authenticating). Short max-age
        // (60s) preserves the smoke-loop ergonomics.
        'Cache-Control': 'private, max-age=60',
      },
    },
  )
}

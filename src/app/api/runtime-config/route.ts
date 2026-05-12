import { NextResponse } from 'next/server'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { isPhoneAuthEnabled, isFullCardEnabled } from '@/lib/features'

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
    },
    {
      headers: {
        // Short-lived cache so operators see deploys quickly while still
        // saving round-trips during a smoke loop.
        'Cache-Control': 'public, max-age=60, s-maxage=60',
      },
    },
  )
}

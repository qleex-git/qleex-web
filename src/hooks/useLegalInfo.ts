'use client'

import { useEffect, useState } from 'react'
import { legalApi, type LegalIdentityInfo } from '@/lib/api/legal'

/**
 * Загружает сведения об операторе (149-ФЗ ст.10 ч.2) из `/api/v1/public/config`
 * один раз на загрузку страницы. Cached at the module level so multiple `<LegalFooter>` instances
 * don't fan out the request.
 *
 * Returns:
 *   - `null` while loading or on fetch error (LegalFooter renders the
 *     pre-ООО fallback message in that case).
 *   - The identity object once resolved.
 */

let cached: LegalIdentityInfo | null = null
let inFlight: Promise<LegalIdentityInfo | null> | null = null

export function useLegalInfo(): LegalIdentityInfo | null {
  const [info, setInfo] = useState<LegalIdentityInfo | null>(cached)

  useEffect(() => {
    // useState(cached) above already seeds state from the module cache.
    if (cached) return

    const controller = new AbortController()
    const promise = inFlight ?? legalApi.getIdentity(controller.signal)
    if (!inFlight) inFlight = promise

    let active = true
    promise.then((result) => {
      if (result) cached = result
      if (active) setInfo(result)
    }).finally(() => {
      inFlight = null
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return info
}

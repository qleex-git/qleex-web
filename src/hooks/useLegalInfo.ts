'use client'

import { useEffect, useState } from 'react'
import { useServerLegalInfo } from '@/components/legal/LegalInfoProvider'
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
  // Значение из серверного рендера: реквизиты уже в HTML, клиентский запрос не нужен.
  const fromServer = useServerLegalInfo()
  const [info, setInfo] = useState<LegalIdentityInfo | null>(fromServer ?? cached)

  useEffect(() => {
    // Сервер уже всё отдал — не ходим в сеть (обычный путь после 2026-08-01).
    if (fromServer) return
    // useState(cached) above already seeds state from the module cache.
    if (cached) return

    // The request is SHARED by every consumer on the page, so no single consumer
    // may cancel it: binding it to the first consumer's AbortController meant that
    // consumer unmounting before the response aborted the fetch for everyone, and
    // the remaining footer was stuck on the "temporarily unavailable" fallback.
    // It is one small public GET — letting it finish is cheaper than refcounting.
    if (!inFlight) {
      inFlight = legalApi.getIdentity().then((result) => {
        if (result) cached = result
        inFlight = null
        return result
      })
    }

    let active = true
    void inFlight.then((result) => {
      if (active) setInfo(result)
    })

    return () => {
      active = false
    }
  }, [fromServer])

  return fromServer ?? info
}

import 'server-only'

import { cache } from 'react'

import type { LegalIdentityInfo } from '@/lib/api/legal'
import { publicFetch } from './public-api'

interface PublicConfigLegal {
  legal?: Partial<LegalIdentityInfo>
}

/**
 * Сведения об операторе (149-ФЗ ст.10 ч.2, ЗоЗПП ст.9) для СЕРВЕРНОГО рендера.
 *
 * Зачем дублировать клиентский `useLegalInfo`: раскрытие, которое появляется только
 * после выполнения JS, слабее раскрытия в исходном HTML — проверяющий, краулер или
 * пользователь с отключённым скриптом видят вместо реквизитов надпись «временно
 * недоступны». До 2026-08-01 так и было: подвал заполнялся клиентским запросом, и
 * первые сотни миллисекунд каждой загрузки показывали заглушку.
 *
 * `cache()` дедуплицирует вызов в пределах одного рендера: подвал и блок в оферте
 * спрашивают одно и то же, backend-запрос уходит один.
 *
 * Возвращает null при любой ошибке — клиент в этом случае догрузит данные сам
 * (`useLegalInfo` остаётся рабочим fallback-ом, а не мёртвым кодом).
 */
// Зовётся из корневого layout, то есть блокирует рендер КАЖДОЙ страницы. Клиентский
// fallback есть, поэтому ждать backend дольше полутора секунд незачем.
const TIMEOUT_MS = 1500

export const fetchLegalIdentity = cache(async (): Promise<LegalIdentityInfo | null> => {
  // publicFetch сам добавляет префикс `/api/v1/public` — путь без него.
  const config = await publicFetch<PublicConfigLegal>('/config', { timeout: TIMEOUT_MS })
  const legal = config?.legal
  if (!legal?.entityName) return null

  return {
    entityName: legal.entityName,
    entityInn: legal.entityInn ?? '',
    entityOgrn: legal.entityOgrn ?? '',
    entityAddress: legal.entityAddress ?? '',
    entityRegistrar: legal.entityRegistrar ?? '',
    supportEmail: legal.supportEmail ?? '',
  }
})

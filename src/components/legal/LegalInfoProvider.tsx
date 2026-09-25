'use client'

import { createContext, useContext, type ReactNode } from 'react'

import type { LegalIdentityInfo } from '@/lib/api/legal'

/**
 * Раздаёт сведения об операторе, полученные на СЕРВЕРЕ, всем потребителям подвала.
 *
 * Значение приходит из `fetchLegalIdentity()` в корневом layout, поэтому реквизиты
 * попадают в исходный HTML: раскрытие по 149-ФЗ ст.10 ч.2 не должно зависеть от того,
 * выполнился ли JS. Побочный эффект — исчезает мигание «Реквизиты временно
 * недоступны» на первых кадрах каждой загрузки.
 *
 * `null` — легальное значение: значит, серверный запрос не удался, и `useLegalInfo`
 * догрузит данные с клиента как раньше.
 */
const LegalInfoContext = createContext<LegalIdentityInfo | null>(null)

export function LegalInfoProvider({
  value,
  children,
}: {
  value: LegalIdentityInfo | null
  children: ReactNode
}) {
  return <LegalInfoContext.Provider value={value}>{children}</LegalInfoContext.Provider>
}

/** Значение из серверного рендера; null — если сервер его не отдал. */
export function useServerLegalInfo(): LegalIdentityInfo | null {
  return useContext(LegalInfoContext)
}

import 'server-only'
import { headers } from 'next/headers'
import { getHostContext, isStagingHost } from '@/lib/urls'
import type { HostContext } from '@/lib/routes'

/**
 * Чистый предикат индексируемости — ЕДИНСТВЕННЫЙ источник правды для
 * "эмитим ли JSON-LD / индексируем ли страницу". Используется и async-обёрткой
 * `isIndexableHost()` (страницы), и `layout.tsx` (который уже прочитал headers).
 * true только на публичном prod-хосте клиента (qleex.com / dev): master/admin/
 * support и любой staging-хост → false. Зеркалит noindex-метатег в layout.tsx.
 */
export function isIndexableHostContext(ctx: HostContext, host: string | null): boolean {
  return (ctx === 'client' || ctx === 'dev') && !isStagingHost(host)
}

/**
 * Async-обёртка для серверных страниц. Вызывающий дополнительно гейтит на
 * условиях маршрута (active/!isFiltered и т.п.).
 */
export async function isIndexableHost(): Promise<boolean> {
  const h = await headers()
  return isIndexableHostContext(getHostContext(h), h.get('host'))
}

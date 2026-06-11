import 'server-only'
import { headers } from 'next/headers'
import { getHostContext, isStagingHost } from '@/lib/urls'

/**
 * true только на публичном prod-хосте клиента (qleex.com / dev), где страницы
 * индексируются. Зеркалит логику noindex в layout.tsx: master/admin/support и
 * любой staging-хост возвращают false → JSON-LD НЕ эмитим (не противоречим
 * noindex-метатегу). Вызывающий дополнительно гейтит на условиях маршрута
 * (active/!isFiltered и т.п.).
 */
export async function isIndexableHost(): Promise<boolean> {
  const h = await headers()
  const ctx = getHostContext(h)
  return (ctx === 'client' || ctx === 'dev') && !isStagingHost(h.get('host'))
}

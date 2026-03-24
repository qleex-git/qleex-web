import { isAxiosError } from 'axios'
import type { HostContext } from '@/lib/routes'

export function extractError(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.response?.status === 429) return 'Слишком много попыток. Подождите минуту'
    const msg = err.response?.data?.error ?? err.response?.data?.message
    if (msg) return msg
    if (err.response) return `${fallback} (${err.response.status})`
    if (err.code === 'ERR_NETWORK') return `${fallback}: сервер недоступен`
  }
  return fallback
}

export function getDefaultRedirect(ctx: HostContext): string {
  switch (ctx) {
    case 'master': return '/dashboard'
    case 'admin': return '/dashboard'
    case 'support': return '/dashboard'
    default: return '/masters'
  }
}

export function getAuthSubtitle(ctx: HostContext): string {
  switch (ctx) {
    case 'master': return 'Вход для мастеров'
    case 'admin': return 'Администрирование'
    default: return 'Войдите, чтобы продолжить'
  }
}

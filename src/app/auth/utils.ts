import { isAxiosError } from 'axios'
import type { HostContext } from '@/lib/routes'

// Known safe backend error messages that can be shown to users
const SAFE_ERROR_PATTERNS = [
  'уже отправлен', 'слишком много', 'не найден', 'не найдена', 'неверный код',
  'истёк', 'отменен', 'отменена', 'заблокирован', 'запрещён', 'недоступен',
  'уже существует', 'уже подтвержд', 'уже завершен', 'неверный формат',
]

function isSafeMessage(msg: string): boolean {
  const lower = msg.toLowerCase()
  return SAFE_ERROR_PATTERNS.some((p) => lower.includes(p))
}

export function extractError(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.response?.status === 429) return 'Слишком много попыток. Подождите минуту'
    const msg = err.response?.data?.error ?? err.response?.data?.message
    if (typeof msg === 'string' && isSafeMessage(msg)) return msg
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
    case 'unknown': return '/'
    // client | dev — same default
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

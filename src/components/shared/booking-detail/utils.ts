import type { LucideIcon } from 'lucide-react'
import { Shield, Star } from 'lucide-react'

export const BADGE_CONFIG: Record<string, { icon: LucideIcon; label: string; className: string }> = {
  experienced: { icon: Shield, label: 'Опытный', className: 'bg-state-info/10 text-state-info border-transparent' },
  top_rated: { icon: Star, label: 'Топ рейтинг', className: 'bg-surface-gold text-text-gold border-transparent' },
}

export function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

export function pluralize(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function formatDateTime(iso: string) {
  const d = new Date(iso)
  return {
    date: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' }),
    time: d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
  }
}

/** 12345 → "123,45 ₽", 10000 → "100 ₽" (RU locale, comma separator) */
export function formatKopecks(kopecks: number): string {
  const rub = kopecks / 100
  return (
    rub.toLocaleString('ru-RU', {
      minimumFractionDigits: kopecks % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }) + ' ₽'
  )
}

/** "abc12345-6789-..." → "abc12345…", safe for short/empty strings */
export function shortId(id: string, len = 8): string {
  if (!id || id.length <= len) return id ?? ''
  return id.slice(0, len) + '…'
}

/** ISO → "12 мар, 14:30" (short) or "12 мар 2025, 14:30:15" (full), ru-RU locale */
export function formatDateTime(iso: string, full = false): string {
  const d = new Date(iso)
  if (full) {
    return d.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 3.5 → "3 ч 30 мин", 0.5 → "30 мин", 48 → "2 д", 0 → "<1 ч" */
export function formatAgeHours(hours: number): string {
  if (hours <= 0) return '<1 ч'
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    return `${days} д`
  }
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  if (h === 0) return `${m} мин`
  if (m === 0) return `${h} ч`
  return `${h} ч ${m} мин`
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** UUID v4 regex validation */
export function isValidUUID(value: string): boolean {
  return UUID_RE.test(value)
}

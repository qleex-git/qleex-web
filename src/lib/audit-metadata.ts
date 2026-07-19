/**
 * Pure helpers for rendering an audit event's metadata to a human — shared by the
 * detail card. Kept framework-free so it can be unit-tested directly.
 */

/** Matches an ISO-8601 datetime value (with a time component). */
export const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

/** Localises an ISO-8601 datetime to Moscow time; returns the input unchanged if unparseable. */
export function toMoscowTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return (
    d.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Moscow',
    }) + ' МСК'
  )
}

/** A human-facing value: null/undefined → dash, ISO datetimes → Moscow time, objects → JSON, else its raw string. */
export function formatMetaValue(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'string') return ISO_DATETIME.test(v) ? toMoscowTime(v) : v
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/** Parses the metadata JSON into a flat object; returns {} for null / non-object / invalid input. */
export function parseMetadataObject(json: string | null | undefined): Record<string, unknown> {
  if (!json) return {}
  try {
    const parsed = JSON.parse(json)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export type ChangePair = { key: string; label: string; before: string; after: string }

// Russian labels for the common `old<Suffix>` / `new<Suffix>` change keys.
const SUFFIX_LABELS: Record<string, string> = {
  Status: 'Статус',
  StartsAt: 'Начало',
  EndsAt: 'Конец',
  Category: 'Категория',
  Value: 'Значение',
  Role: 'Роль',
}

/**
 * Detects "before → after" changes in metadata: any `old<Suffix>` key paired with its
 * `new<Suffix>` sibling (oldStatus/newStatus, oldValue/newValue, …), plus a `from`/`to` pair.
 * Values are formatted (ISO → Moscow time) for display.
 */
export function changePairs(metadata: Record<string, unknown>): ChangePair[] {
  const out: ChangePair[] = []
  for (const key of Object.keys(metadata)) {
    // Require an uppercase boundary (`old` + PascalCase suffix) so unrelated words like
    // `oldest`/`newest` don't get mistaken for a change pair.
    if (!/^old[A-Z]/.test(key)) continue
    const suffix = key.slice(3)
    const newKey = 'new' + suffix
    if (!(newKey in metadata)) continue
    out.push({
      key,
      label: SUFFIX_LABELS[suffix] ?? suffix,
      before: formatMetaValue(metadata[key]),
      after: formatMetaValue(metadata[newKey]),
    })
  }
  // Generic from/to transition — skip it if an old*/new* pair already conveys the same change.
  if ('from' in metadata && 'to' in metadata) {
    const before = formatMetaValue(metadata.from)
    const after = formatMetaValue(metadata.to)
    if (!out.some((p) => p.before === before && p.after === after)) {
      out.push({ key: 'from', label: 'Значение', before, after })
    }
  }
  return out
}

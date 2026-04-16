/** Strip @, URLs, whitespace from social handle */
export function normalizeSocialHandle(raw: string | undefined | null): string {
  if (!raw) return ''
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com)\/@?/i, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '')
}

const SAFE_HANDLE_RE = /^[A-Za-z0-9._\-]{1,100}$/

export function instagramUrl(handle: string): string {
  const clean = normalizeSocialHandle(handle)
  if (!clean || !SAFE_HANDLE_RE.test(clean)) return '#'
  return `https://instagram.com/${encodeURIComponent(clean)}`
}

export function tiktokUrl(handle: string): string {
  const clean = normalizeSocialHandle(handle)
  if (!clean || !SAFE_HANDLE_RE.test(clean)) return '#'
  return `https://tiktok.com/@${encodeURIComponent(clean)}`
}

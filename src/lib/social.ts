/** Strip @, URLs, whitespace from social handle */
export function normalizeSocialHandle(raw: string | undefined | null): string {
  if (!raw) return ''
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com)\/@?/i, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '')
}

export function instagramUrl(handle: string): string {
  return `https://instagram.com/${handle}`
}

export function tiktokUrl(handle: string): string {
  return `https://tiktok.com/@${handle}`
}

const STORAGE_KEY = 'qleex-device-id'

export function getDeviceId(): string | undefined {
  if (typeof window === 'undefined') return undefined

  const existing = localStorage.getItem(STORAGE_KEY)
  if (existing) return existing

  const id = crypto.randomUUID()
  localStorage.setItem(STORAGE_KEY, id)
  return id
}

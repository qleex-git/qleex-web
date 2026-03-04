const API_BASE = 'http://localhost:8080'

interface SeedResponse {
  masterId: string
  masterUserId: string
  serviceIds: string[]
  clientPhone: string
  masterPhone: string
}

interface ApiResponse<T> {
  success: boolean
  data: T | null
  message: string | null
  error: string | null
}

async function apiPost<T>(path: string, body?: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`API ${path} failed (${response.status}): ${text}`)
  }

  const json: ApiResponse<T> = await response.json()
  if (!json.success || !json.data) {
    throw new Error(`API ${path} returned unsuccessful: ${json.error ?? json.message}`)
  }
  return json.data
}

export async function resetDatabase(): Promise<void> {
  const response = await fetch(`${API_BASE}/api/test/reset`, { method: 'POST' })
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Database reset failed (${response.status}): ${text}`)
  }
}

export async function seedTestData(): Promise<SeedResponse> {
  return apiPost<SeedResponse>('/api/test/seed')
}

interface TokenResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  newUser: boolean
}

export async function authenticateByPhone(
  phone: string,
  context?: 'CLIENT' | 'MASTER',
): Promise<TokenResponse> {
  // Request OTP (fixed code "123456" for test phones in e2e profile)
  const requestRes = await fetch(`${API_BASE}/api/v1/auth/phone/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  })
  if (!requestRes.ok) {
    const text = await requestRes.text()
    throw new Error(`OTP request failed (${requestRes.status}): ${text}`)
  }

  // Verify with fixed code
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (context) headers['X-Registration-Context'] = context

  const response = await fetch(`${API_BASE}/api/v1/auth/phone/verify`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ phone, code: '123456', deviceId: 'e2e-test-device' }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`API /api/v1/auth/phone/verify failed (${response.status}): ${text}`)
  }

  const json: ApiResponse<TokenResponse> = await response.json()
  if (!json.success || !json.data) {
    throw new Error(`API /api/v1/auth/phone/verify returned unsuccessful: ${json.error ?? json.message}`)
  }
  return json.data
}

interface SlotDto {
  startsAt: string
  endsAt: string
}

export async function getSlots(
  masterId: string,
  date: string,
  serviceId: string,
): Promise<SlotDto[]> {
  const response = await fetch(
    `${API_BASE}/api/v1/public/masters/${masterId}/slots?date=${date}&serviceId=${serviceId}`,
  )
  if (!response.ok) {
    throw new Error(`getSlots failed (${response.status})`)
  }
  const json: ApiResponse<SlotDto[]> = await response.json()
  return json.data ?? []
}

async function apiGet<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`API GET ${path} failed (${response.status}): ${text}`)
  }
  const json: ApiResponse<T> = await response.json()
  if (!json.success || !json.data) {
    throw new Error(`API GET ${path} returned unsuccessful: ${json.error ?? json.message}`)
  }
  return json.data
}

export interface UserInfo {
  id: string
  role: string
  name: string | null
}

export async function whoami(token: string): Promise<UserInfo> {
  return apiGet<UserInfo>('/api/v1/app/me', token)
}

export async function createBooking(
  token: string,
  masterId: string,
  serviceId: string,
  startsAt: string,
): Promise<{ id: string }> {
  return apiPost<{ id: string }>(
    '/api/v1/app/bookings',
    { masterId, serviceId, startsAt },
    token,
  )
}

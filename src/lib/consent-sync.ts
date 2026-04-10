import { useAuthStore } from '@/stores/auth'
import { useConsentStore } from '@/stores/consent'
import { consentApi } from './consent-api'
import type { ConsentPreset, UpdateConsentDto } from '@/types/consent'

function isAuthenticated(): boolean {
  return useAuthStore.getState().accessToken !== null
}

export async function syncConsentFromBackend(): Promise<void> {
  try {
    const { data } = isAuthenticated()
      ? await consentApi.getAuth()
      : await consentApi.getPublic()
    if (data.data) {
      useConsentStore.getState().syncFromBackend(data.data)
    }
  } catch (e) {
    console.warn('[consent-sync] Failed to sync from backend:', (e as Error).message)
  }
}

export async function writePreset(preset: ConsentPreset): Promise<void> {
  // 1. Optimistic local update
  useConsentStore.getState().applyPreset(preset)

  // 2. Backend write with retry
  const call = isAuthenticated() ? consentApi.presetAuth : consentApi.presetPublic
  await writeWithRetry(() => call(preset))
}

export async function writeUpdate(dto: UpdateConsentDto): Promise<void> {
  // 1. Optimistic local update
  useConsentStore.getState().setPreferences(dto)

  // 2. Backend write with retry
  const call = isAuthenticated() ? consentApi.updateAuth : consentApi.updatePublic
  await writeWithRetry(() => call(dto))
}

async function writeWithRetry(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn()
  } catch (firstError) {
    console.warn('[consent-sync] Write failed, retrying in 2s:', (firstError as Error).message)
    try {
      await new Promise((r) => setTimeout(r, 2000))
      await fn()
    } catch (retryError) {
      console.warn('[consent-sync] Retry failed, relying on next reconcile:', (retryError as Error).message)
      // No rollback — local state is operational truth until provider reconciles
    }
  }
}

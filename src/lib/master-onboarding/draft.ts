import type { ProfileType } from '@/components/master/ProfileTypeSelector'
import type { ServiceCategory } from '@/types/api'

// Onboarding draft persisted in localStorage so a refresh mid-wizard doesn't lose
// input. Namespaced per user-id; cleared on completion AND on logout (privacy on
// shared devices — see clearAllOnboardingDrafts wired into client-state-cleanup).
const PREFIX = 'qleex-onboarding:'

export interface OnboardingDraft {
  step: number
  profileType: ProfileType | null
  displayName: string
  city: string
  categories: ServiceCategory[]
  specializations: string[]
  // Persisted so a refresh mid-wizard doesn't lose price/duration edits or address.
  services: Record<string, { selected: boolean; price: number; durationMinutes: number }>
  address: string
  hasProfile: boolean
}

const keyFor = (userId: string) => `${PREFIX}${userId}`

export function loadDraft(userId: string): OnboardingDraft | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(keyFor(userId))
    return raw ? (JSON.parse(raw) as OnboardingDraft) : null
  } catch {
    return null
  }
}

export function saveDraft(userId: string, draft: OnboardingDraft): void {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(draft))
  } catch {
    // private mode / quota — non-fatal, the wizard still works in-memory
  }
}

export function clearDraft(userId: string): void {
  try {
    localStorage.removeItem(keyFor(userId))
  } catch {
    /* ignore */
  }
}

/** Remove every onboarding draft (any user). Called from logout cleanup. */
export function clearAllOnboardingDrafts(): void {
  if (typeof localStorage === 'undefined') return
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k && k.startsWith(PREFIX)) localStorage.removeItem(k)
    }
  } catch {
    /* ignore */
  }
}

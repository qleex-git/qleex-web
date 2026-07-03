import type { ProfileType } from '@/components/master/ProfileTypeSelector'
import type { ServiceCategory } from '@/types/api'

// Onboarding draft persisted in localStorage so a refresh mid-wizard doesn't lose
// input. Namespaced per user-id; cleared on completion AND on logout (privacy on
// shared devices — see clearAllOnboardingDrafts wired into client-state-cleanup).
const PREFIX = 'qleex-onboarding:'

// Bump when the draft SHAPE or step numbering changes. A mismatched draft is
// discarded on load (default fresh wizard) rather than resumed onto wrong step
// indices / missing fields. v2 = added the photos step (6→7 step renumber).
// v3 = taxonomy v2 (12 категорий, старые HAIR/NAILS/… невалидны) + customServices.
// v4 = persist geocoded coords/geoSource + savedAt TTL.
const DRAFT_VERSION = 4

// Drafts older than this are discarded on load — they carry PII (name/city/address)
// and a stale geocode, and a resume after this long is almost never intended.
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000

export interface OnboardingDraft {
  version: number
  // Epoch ms of the last save — used for the TTL discard on load.
  savedAt: number
  step: number
  profileType: ProfileType | null
  displayName: string
  city: string
  categories: ServiceCategory[]
  specializations: string[]
  // Persisted so a refresh mid-wizard doesn't lose price/duration edits or address.
  services: Record<string, { selected: boolean; price: number; durationMinutes: number }>
  // Свои услуги для категории «Другое» (без шаблона) — добавляются через тот же
  // addService с category=OTHER.
  customServices: { title: string; price: number; durationMinutes: number }[]
  address: string
  // Off-platform city ("моего города нет в списке") flag — additive optional (no
  // version bump). Persisted so a refresh between picking the off-platform city and
  // pressing «Далее» doesn't drop the pending intent (which would strand the master on
  // an unsupported city the supported-list guard then rejects). Older drafts lack it →
  // restored as false.
  cityPending?: boolean
  // Geocoded point for the address — persisted so a refresh doesn't drop the
  // map-pin precision (resuming with null coords would re-grade the address as
  // MANUAL/NEEDS_VERIFICATION instead of the geocoded EXACT it had).
  coords?: { lat: number | null; lng: number | null }
  geoSource?: string
  // Canonical address ids — additive optional (no version bump; older v4 drafts
  // simply lack them and re-capture on re-pick).
  fiasId?: string
  kladrId?: string
  // At-home arrival details (apartment/entrance/…) — additive optional.
  accessNotes?: Record<string, string>
  // Portfolio photos attached during the wizard (already uploaded + attached to
  // the profile — kept here only to render thumbnails on resume, not re-upload).
  photos: { url: string; storageKey: string }[]
  hasProfile: boolean
}

const keyFor = (userId: string) => `${PREFIX}${userId}`

export function loadDraft(userId: string): OnboardingDraft | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(keyFor(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>
    // Discard drafts from an older schema/step-numbering (resuming them would land
    // on the wrong step or read undefined fields). One-time loss is acceptable.
    if (parsed.version !== DRAFT_VERSION) {
      localStorage.removeItem(keyFor(userId))
      return null
    }
    // Discard stale drafts (PII + stale geocode). Treat a missing savedAt as stale.
    if (typeof parsed.savedAt !== 'number' || Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      localStorage.removeItem(keyFor(userId))
      return null
    }
    return { ...parsed, photos: parsed.photos ?? [], customServices: parsed.customServices ?? [] } as OnboardingDraft
  } catch {
    return null
  }
}

export function saveDraft(userId: string, draft: Omit<OnboardingDraft, 'version' | 'savedAt'>): void {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ ...draft, version: DRAFT_VERSION, savedAt: Date.now() }))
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

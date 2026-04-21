import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AnalyticsConsentMode,
  ConsentDecision,
  ConsentPreferencesDto,
  ConsentPreset,
  UpdateConsentDto,
} from '@/types/consent'

interface ConsentState {
  functional: ConsentDecision
  analytics: ConsentDecision
  analyticsMode: AnalyticsConsentMode
  marketing: ConsentDecision
  consentVersion: number
  policyVersion: number
  hydrated: boolean
  syncing: boolean

  applyPreset: (preset: ConsentPreset) => void
  setPreferences: (partial: UpdateConsentDto) => void
  syncFromBackend: (dto: ConsentPreferencesDto) => void
  setSyncing: (v: boolean) => void
  reset: () => void
}

function normalize(analytics: ConsentDecision, mode: AnalyticsConsentMode): AnalyticsConsentMode {
  return analytics === 'GRANTED' ? mode : 'OFF'
}

const PRESETS: Record<ConsentPreset, Omit<UpdateConsentDto, never>> = {
  ACCEPT_ALL: { functional: 'GRANTED', analytics: 'GRANTED', analyticsMode: 'FULL', marketing: 'GRANTED' },
  REJECT_NON_ESSENTIAL: { functional: 'DENIED', analytics: 'DENIED', analyticsMode: 'OFF', marketing: 'DENIED' },
  REDUCED_STATS_ONLY: { functional: 'DENIED', analytics: 'GRANTED', analyticsMode: 'REDUCED', marketing: 'DENIED' },
}

export const useConsentStore = create<ConsentState>()(
  persist(
    (set, get) => ({
      functional: 'UNDECIDED',
      analytics: 'UNDECIDED',
      analyticsMode: 'OFF',
      marketing: 'UNDECIDED',
      consentVersion: 0,
      policyVersion: 1,
      hydrated: false,
      syncing: false,

      applyPreset: (preset) => {
        const p = PRESETS[preset]
        set({
          functional: p.functional!,
          analytics: p.analytics!,
          analyticsMode: normalize(p.analytics!, p.analyticsMode!),
          marketing: p.marketing!,
          consentVersion: get().policyVersion,
        })
      },

      setPreferences: (partial) => {
        const state = get()
        const nextAnalytics = partial.analytics ?? state.analytics
        const nextMode = partial.analyticsMode ?? state.analyticsMode
        set({
          ...(partial.functional !== undefined && { functional: partial.functional }),
          ...(partial.analytics !== undefined && { analytics: partial.analytics }),
          analyticsMode: normalize(nextAnalytics, nextMode),
          ...(partial.marketing !== undefined && { marketing: partial.marketing }),
          consentVersion: state.policyVersion,
        })
      },

      syncFromBackend: (dto) => {
        set({
          functional: dto.functional,
          analytics: dto.analytics,
          analyticsMode: normalize(dto.analytics, dto.analyticsMode),
          marketing: dto.marketing,
          consentVersion: dto.consentVersion,
          policyVersion: dto.currentPolicyVersion,
        })
      },

      setSyncing: (v) => set({ syncing: v }),

      reset: () =>
        set({
          functional: 'UNDECIDED',
          analytics: 'UNDECIDED',
          analyticsMode: 'OFF',
          marketing: 'UNDECIDED',
          consentVersion: 0,
          policyVersion: 0,
        }),
    }),
    {
      name: 'qleex-consent',
      partialize: (state) => ({
        functional: state.functional,
        analytics: state.analytics,
        analyticsMode: state.analyticsMode,
        marketing: state.marketing,
        consentVersion: state.consentVersion,
        policyVersion: state.policyVersion,
      }),
      // Bump when the persisted shape changes. Older payloads get the UNDECIDED
      // baseline so the banner re-prompts the user on the next mount.
      version: 1,
      migrate: (_persisted: unknown, version: number) => {
        // Drop anything that is not the current version — including future
        // downgrades or corrupted stores. Without this switch a pre-versioned
        // payload with unknown `version` would fall through to the generic
        // reset silently; now the contract is explicit.
        void version
        return {
          functional: 'UNDECIDED' as ConsentDecision,
          analytics: 'UNDECIDED' as ConsentDecision,
          analyticsMode: 'OFF' as AnalyticsConsentMode,
          marketing: 'UNDECIDED' as ConsentDecision,
          consentVersion: 0,
          policyVersion: 1,
        }
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.hydrated = true
          // Re-normalize in case persisted state has invalid combo
          state.analyticsMode = normalize(state.analytics, state.analyticsMode)
        }
      },
    },
  ),
)

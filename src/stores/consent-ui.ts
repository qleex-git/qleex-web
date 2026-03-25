import { create } from 'zustand'

type ConsentView = 'banner' | 'preferences'

interface ConsentUiState {
  view: ConsentView
  preferencesOpen: boolean
  openPreferences: () => void
  closePreferences: () => void
  backToBanner: () => void
}

export const useConsentUiStore = create<ConsentUiState>()((set) => ({
  view: 'banner' as ConsentView,
  preferencesOpen: false,
  openPreferences: () => set({ view: 'preferences', preferencesOpen: true }),
  closePreferences: () => set({ view: 'banner', preferencesOpen: false }),
  backToBanner: () => set({ view: 'banner', preferencesOpen: false }),
}))

import { create } from 'zustand'

interface ConsentUiState {
  preferencesOpen: boolean
  openPreferences: () => void
  closePreferences: () => void
}

export const useConsentUiStore = create<ConsentUiState>()((set) => ({
  preferencesOpen: false,
  openPreferences: () => set({ preferencesOpen: true }),
  closePreferences: () => set({ preferencesOpen: false }),
}))

import { create } from 'zustand'
import type { AccountContext } from '@/lib/account-context'

interface AuthSheetState {
  open: boolean
  registrationContext: AccountContext
  onComplete: (() => void) | null
  openAuth: (options?: { registrationContext?: AccountContext; onComplete?: () => void }) => void
  closeAuth: () => void
}

export const useAuthSheetStore = create<AuthSheetState>()((set) => ({
  open: false,
  registrationContext: 'CLIENT',
  onComplete: null,
  openAuth: (options) =>
    set({
      open: true,
      registrationContext: options?.registrationContext ?? 'CLIENT',
      onComplete: options?.onComplete ?? null,
    }),
  closeAuth: () =>
    set({
      open: false,
      onComplete: null,
    }),
}))

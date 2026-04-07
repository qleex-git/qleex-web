'use client'

import { useAuthSheetStore } from '@/stores/auth-sheet'
import { AuthSheet } from './AuthSheet'

export function AuthSheetHost() {
  const { open, registrationContext, onComplete, closeAuth } = useAuthSheetStore()

  return (
    <AuthSheet
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) closeAuth()
      }}
      registrationContext={registrationContext}
      onComplete={onComplete}
    />
  )
}

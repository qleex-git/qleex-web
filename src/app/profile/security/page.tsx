'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { isPhoneAuthEnabled } from '@/lib/features'
import { AccountSecuritySections } from '@/components/profile/AccountSecuritySections'

/**
 * Client security page — email/phone/sessions/connected-accounts. The sections themselves live in
 * the shared [AccountSecuritySections] so the master settings cabinet
 * (`/master/profile/security`) reuses the exact same implementation. This page only owns the
 * standalone chrome (back button + heading).
 */
export default function ProfileSecurityPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)

  if (!isReady || !user) return null

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">
      <div className="mb-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Назад" className="shrink-0">
          <ArrowLeft size={18} />
        </Button>
        <h1 className="font-display text-[20px] font-semibold text-foreground">{isPhoneAuthEnabled() ? 'Email и телефон' : 'Email'}</h1>
      </div>
      <AccountSecuritySections />
    </div>
  )
}

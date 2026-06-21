'use client'

import { isPhoneAuthEnabled } from '@/lib/features'
import { AccountSecuritySections } from '@/components/profile/AccountSecuritySections'

/** Безопасность tab — login methods (email/phone), sessions, connected accounts. Reuses the same
 *  implementation as the client `/profile/security` page. Master auth is OTP-based — no password. */
export default function MasterSecurityTab() {
  return (
    <div className="max-w-2xl space-y-4">
      <p className="text-[13px] text-muted-foreground">
        {isPhoneAuthEnabled()
          ? 'Вход в аккаунт — по коду на телефон или email. Здесь можно изменить контакты и управлять сеансами.'
          : 'Вход в аккаунт — по коду на email. Здесь можно изменить email и управлять сеансами.'}
      </p>
      <AccountSecuritySections />
    </div>
  )
}

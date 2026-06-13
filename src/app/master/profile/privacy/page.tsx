'use client'

import Link from 'next/link'
import { ChevronRight, Shield, Trash2, HelpCircle } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { DataExportButton } from '@/components/shared/DataExportButton'
import { DeleteAccountDialog } from '@/components/shared/DeleteAccountDialog'
import { MasterProfileLifecycleSection } from '@/components/master/MasterProfileLifecycleSection'

/** Приватность tab — consent, data export, profile lifecycle (pause/delete), account deletion, help. */
export default function MasterPrivacyTab() {
  const { user } = useAuthStore()

  return (
    <div className="max-w-2xl space-y-3">
      {/* Consent / privacy preferences — reuse the shared privacy page (whitelisted on the master subdomain). */}
      <Link href="/settings/privacy">
        <div className="rounded-2xl border border-border-rest bg-white px-5 py-4 flex items-center justify-between transition-colors hover:bg-surface-tinted/50 cursor-pointer">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/8">
              <Shield size={18} className="text-primary" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-foreground">Согласия и приватность</p>
              <p className="text-[12px] text-muted-foreground">Аналитика, маркетинг, обработка данных</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      <Link href="/master/tickets">
        <div className="rounded-2xl border border-border-rest bg-white px-5 py-4 flex items-center justify-between transition-colors hover:bg-surface-tinted/50 cursor-pointer">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/8">
              <HelpCircle size={18} className="text-primary" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-foreground">Помощь</p>
              <p className="text-[12px] text-muted-foreground">Обращения в поддержку</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      <DataExportButton />

      <MasterProfileLifecycleSection />

      {user?.status === 'ACTIVE' && (
        <DeleteAccountDialog
          withExitSurvey
          trigger={
            <button
              data-testid="delete-account-trigger"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-state-error/20 py-3 text-[14px] font-medium text-state-error transition-colors hover:bg-state-error/5"
            >
              <Trash2 size={16} /> Удалить аккаунт
            </button>
          }
        />
      )}
    </div>
  )
}

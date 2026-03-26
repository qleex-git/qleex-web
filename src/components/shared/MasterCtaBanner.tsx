'use client'

import { Briefcase } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { useHostContext } from '@/hooks/useHostContext'

export function MasterCtaBanner() {
  const ctx = useHostContext()
  if (ctx !== 'client' && ctx !== 'dev') return null

  return (
    <section className="pb-8">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/10">
            <Briefcase size={20} className="text-orange-500" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-sm">Вы мастер?</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Создайте профиль и получайте записи от клиентов
            </p>
          </div>
        </div>
        <CrossDomainLink targetCtx="master" path="/auth" className="block mt-3">
          <Button variant="outline" size="sm" className="w-full rounded-xl">
            Войти как мастер
          </Button>
        </CrossDomainLink>
      </div>
    </section>
  )
}

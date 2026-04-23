'use client'

import { useState, useEffect } from 'react'
import { packagesApi } from '@/lib/api'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { showPackagesUi } from '@/lib/payment-visibility'
import { Package } from 'lucide-react'
import type { ClientPackage } from '@/types/api'

export function PackageSelector({
  masterId,
  serviceId,
  selectedPackageId,
  onSelect,
  onClear,
}: {
  masterId: string
  serviceId: string
  selectedPackageId: string | null
  onSelect: (id: string) => void
  onClear: () => void
}) {
  const [packages, setPackages] = useState<ClientPackage[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    // Offline Settlement Mode — no client packages exist, skip the GET
    // /packages network call. Parent (BookingStepConfirm) also gates mount,
    // so in practice this branch is unreachable; guard is defense-in-depth
    // for future unwrapped callers.
    if (!showPackagesUi()) return
    let cancelled = false
    packagesApi.myPackages().then((res) => {
      if (cancelled) return
      const eligible = (res.data?.data ?? []).filter(
        (p) => p.status === 'ACTIVE' && p.sessionsRemaining > 0,
      )
      setPackages(eligible)
      setLoaded(true)
    }).catch(() => {
      if (!cancelled) setLoaded(true)
    })
    return () => { cancelled = true }
  }, [masterId, serviceId])

  // Offline Settlement Mode — defense-in-depth after hooks.
  if (!showPackagesUi()) return null
  if (!loaded || packages.length === 0) return null

  if (selectedPackageId) {
    const pkg = packages.find((p) => p.id === selectedPackageId)
    if (!pkg) return null
    return (
      <div data-testid="package-applied" className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 space-y-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Package size={14} className="text-primary" />
            {pkg.packageName}
          </span>
          <button
            onClick={onClear}
            className="text-xs text-text-muted hover:text-foreground"
          >
            Убрать
          </button>
        </div>
        <p className="text-xs text-text-muted">
          Осталось {pkg.sessionsRemaining} из {pkg.sessionsTotal} сеансов
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
        <Package size={12} />
        Мои пакеты
      </label>
      <div className="flex flex-wrap gap-1.5">
        {packages.map((p) => (
          <button
            key={p.id}
            data-testid={`package-chip-${p.id}`}
            onClick={() => {
              onSelect(p.id)
              track('package_selected', { packageId: p.id, packageName: p.packageName })
            }}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-medium transition-all',
              'hover:border-primary/60 hover:bg-surface-tinted',
            )}
          >
            {p.packageName} ({p.sessionsRemaining}/{p.sessionsTotal})
          </button>
        ))}
      </div>
    </div>
  )
}

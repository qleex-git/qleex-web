'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { notFound } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Users, FileText } from 'lucide-react'
import { mastersApi } from '@/lib/api'
import { isPayrollEnabled } from '@/lib/features'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { usePayrollStaff, useSetPayrollConfig, usePayrollStatements, useGeneratePayrollStatement } from '@/hooks/usePayroll'
import { formatKopecks, formatDateShort } from '@/lib/format'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { PayrollSchemeType, StaffPayrollRow } from '@/types/api'

const SCHEME_LABELS: Record<PayrollSchemeType, string> = {
  PERCENT_OF_REVENUE: '% от выручки',
  SALARY: 'Оклад',
}

export default function MasterPayrollPage() {
  // Build-time flag guard — mirrors the backend app.finance.payroll.enabled 404 gate.
  if (!isPayrollEnabled()) notFound()

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
  })
  const isSalonOwner = profile?.profileType === 'SALON_OWNER'

  const range = useDateRange('30d')
  const { data: staff, isLoading } = usePayrollStaff(isSalonOwner)

  if (profileLoading) return <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />

  if (!isSalonOwner) {
    return (
      <div className="flex flex-col items-center py-20 text-center">
        <Users size={32} className="mb-3 text-foreground/20" />
        <p className="text-base font-medium text-foreground/50">Раздел для владельцев салона</p>
        <p className="mt-1 text-sm text-foreground/30">Здесь начисляется ЗП мастерам салона</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Команда · ЗП</h1>
          <p className="text-sm text-text-muted">Схемы оплаты и расчётные ведомости по мастерам</p>
        </div>
        <DateRangePicker {...range} />
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl border bg-muted" />)}</div>
      ) : !staff || staff.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <Users size={28} className="mb-2 text-foreground/20" />
          <p className="text-sm font-medium text-foreground/60">Нет мастеров в салоне</p>
          <p className="mt-1 text-xs text-text-muted">Добавьте мастеров в разделе «Мастера»</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Key on the config so a save → refetch remounts the card and re-inits its inputs from the
              fresh server state — idiomatic «reset state on prop change», no setState-in-effect. */}
          {staff.map((s) => (
            <StaffCard
              key={`${s.salonMasterId}:${s.config?.schemeType ?? ''}:${s.config?.percentBps ?? ''}:${s.config?.salaryKopecks ?? ''}`}
              staff={s} from={range.from} to={range.to}
            />
          ))}
        </div>
      )}

      <p className="text-xs text-text-muted">
        Ведомость — управленческий учёт «к выплате». Реальная выплата подключается отдельно.
      </p>
    </div>
  )
}

function StaffCard({ staff, from, to }: { staff: StaffPayrollRow; from: string; to: string }) {
  const setConfig = useSetPayrollConfig()
  const generate = useGeneratePayrollStatement()
  const { data: statements } = usePayrollStatements(staff.salonMasterId)

  const [scheme, setScheme] = useState<PayrollSchemeType>(staff.config?.schemeType ?? 'PERCENT_OF_REVENUE')
  const [percent, setPercent] = useState(staff.config?.percentBps != null ? String(staff.config.percentBps / 100) : '')
  const [salary, setSalary] = useState(staff.config?.salaryKopecks != null ? String(staff.config.salaryKopecks / 100) : '')

  function save() {
    if (scheme === 'PERCENT_OF_REVENUE') {
      const p = Number(percent)
      if (!Number.isFinite(p) || p < 0 || p > 100) return
      setConfig.mutate({ salonMasterId: staff.salonMasterId, data: { schemeType: scheme, percentBps: Math.round(p * 100) } })
    } else {
      const r = Number(salary)
      if (!Number.isFinite(r) || r < 0) return
      setConfig.mutate({ salonMasterId: staff.salonMasterId, data: { schemeType: scheme, salaryKopecks: Math.round((r + Number.EPSILON) * 100) } })
    }
  }

  const hasConfig = staff.config != null

  return (
    <Card asChild variant="flat" padding="sm">
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{staff.displayName}{!staff.active && <span className="ml-2 text-xs text-text-muted">(неактивен)</span>}</h2>
        {hasConfig && (
          <span className="text-xs text-text-muted">
            {SCHEME_LABELS[staff.config!.schemeType]}
            {staff.config!.schemeType === 'PERCENT_OF_REVENUE' && staff.config!.percentBps != null ? ` · ${staff.config!.percentBps / 100}%` : ''}
            {staff.config!.schemeType === 'SALARY' && staff.config!.salaryKopecks != null ? ` · ${formatKopecks(staff.config!.salaryKopecks)}` : ''}
          </span>
        )}
      </div>

      {/* Scheme editor */}
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <Select value={scheme} onValueChange={(v) => setScheme(v as PayrollSchemeType)}>
          <SelectTrigger size="sm" aria-label="Схема оплаты" className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PERCENT_OF_REVENUE">% от выручки</SelectItem>
            <SelectItem value="SALARY">Оклад</SelectItem>
          </SelectContent>
        </Select>
        {scheme === 'PERCENT_OF_REVENUE' ? (
          <input
            type="number" inputMode="decimal" min="0" max="100" step="0.01"
            aria-label="Процент от выручки" placeholder="%"
            value={percent} onChange={(e) => setPercent(e.target.value)}
            className="h-9 w-24 rounded-lg border border-border-rest px-2 text-sm"
          />
        ) : (
          <input
            type="number" inputMode="decimal" min="0" step="0.01"
            aria-label="Оклад, ₽" placeholder="Оклад, ₽"
            value={salary} onChange={(e) => setSalary(e.target.value)}
            className="h-9 w-32 rounded-lg border border-border-rest px-2 text-sm"
          />
        )}
        <button
          type="button" onClick={save} disabled={setConfig.isPending}
          className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50"
        >
          Сохранить
        </button>
      </div>

      {/* Generate statement */}
      <div className="mb-3">
        <button
          type="button"
          onClick={() => generate.mutate({ salonMasterId: staff.salonMasterId, from, to })}
          disabled={!hasConfig || generate.isPending}
          title={hasConfig ? undefined : 'Сначала задайте схему оплаты'}
          className="inline-flex items-center gap-1 rounded-lg border border-border-rest px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-surface-tinted disabled:opacity-40"
        >
          <FileText size={15} /> Сформировать ведомость за период
        </button>
      </div>

      {/* Statements history */}
      {statements && statements.length > 0 && (
        <ul className="divide-y divide-border-rest border-t border-border-rest pt-1">
          {statements.map((st) => (
            <li key={st.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <span className="text-text-muted">{formatDateShort(st.periodFrom)} — {formatDateShort(st.periodTo)}</span>
                <span className="ml-2 text-xs text-text-muted">{st.completedBookings} записей · выручка {formatKopecks(st.serviceRevenueKopecks)}</span>
              </div>
              <span className="font-semibold text-foreground">{formatKopecks(st.earnedKopecks)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
    </Card>
  )
}

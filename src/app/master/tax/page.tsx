'use client'

import { useState } from 'react'
import { notFound } from 'next/navigation'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import { PiggyBank, CalendarClock, TrendingUp, Info, AlertTriangle } from 'lucide-react'
import { isTaxEnabled } from '@/lib/features'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { useTaxReserve, useUpdateTaxSettings } from '@/hooks/useTax'
import { PageHeader } from '@/components/layout/PageHeader'
import { Field, FormInput } from '@/components/master/MasterForm'
import type { TaxReserve } from '@/lib/api'

const fmtRub = (n: number) => n.toLocaleString('ru-RU')

export default function MasterTaxPage() {
  // Build-time flag guard — mirrors the backend app.tax.enabled 404 so a deep link doesn't render
  // a half-feature when the surface is off. The tax pocket is money-domain, so it also stays hidden
  // until the payments rail is live (gated behind the payments flag, like payouts/«Мой налог»).
  if (!isTaxEnabled() || !isPaymentsEnabled()) notFound()

  return (
    <div className="space-y-6">
      <PageHeader title="Налоги" description="Налоговая копилка — сколько отложить на НПД" />
      <TaxContent />
    </div>
  )
}

function TaxContent() {
  const { data, isLoading, isError } = useTaxReserve()

  if (isLoading) {
    return <div className="space-y-3">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-28 w-full rounded-2xl motion-shimmer" />)}</div>
  }
  if (isError || !data) {
    return (
      <p className="rounded-2xl border border-state-error/20 bg-state-error/5 px-4 py-3 text-[13px] text-state-error">
        Не удалось загрузить налоговую копилку. Обновите страницу.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {data.npdEnabled ? <ReserveCard data={data} /> : <OnboardingCard />}
      {data.npdEnabled && <CeilingCard data={data} />}
      <SettingsCard data={data} />
      <p className="flex items-start gap-2 px-1 text-[12px] text-foreground/50">
        <Info size={14} className="mt-0.5 shrink-0" />
        Оценка по записям на платформе. Точная сумма — в приложении «Мой налог»; там же платёж до 28-го числа.
      </p>
    </div>
  )
}

function ReserveCard({ data }: { data: TaxReserve }) {
  return (
    <div data-testid="master-tax-reserve" className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-[13px] font-medium text-primary">
        <PiggyBank size={16} /> Отложите на налог
      </div>
      <p className="mt-2 font-display text-[32px] font-bold leading-none text-foreground">
        {fmtRub(data.currentMonthReserveRubles)} ₽
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-foreground/60">
        <span className="inline-flex items-center gap-1">
          <CalendarClock size={14} /> до {format(parseISO(data.nextPaymentDeadline), 'd MMMM', { locale: ru })}
        </span>
        <span className="inline-flex items-center gap-1">
          <TrendingUp size={14} /> доход за месяц: {fmtRub(data.currentMonthIncomeRubles)} ₽
        </span>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[12px] font-medium text-primary">
          НПД {data.effectiveRatePercent}%
        </span>
      </div>
    </div>
  )
}

function CeilingCard({ data }: { data: TaxReserve }) {
  const over = data.overCeiling
  return (
    <div data-testid="master-tax-ceiling" className="rounded-2xl border border-border-rest bg-white p-4 sm:p-5 space-y-2">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-medium text-foreground">Годовой доход (лимит НПД)</span>
        <span className={over ? 'font-semibold text-state-error' : 'text-foreground/60'}>
          {fmtRub(data.ytdIncomeRubles)} / {fmtRub(data.annualCeilingRubles)} ₽
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-tinted">
        <div
          className={`h-full rounded-full ${over ? 'bg-state-error' : data.ceilingUsedPercent >= 80 ? 'bg-amber-500' : 'bg-primary'}`}
          style={{ width: `${Math.min(100, Math.max(2, data.ceilingUsedPercent))}%` }}
        />
      </div>
      {over ? (
        <p className="flex items-center gap-1.5 text-[12px] text-state-error">
          <AlertTriangle size={13} /> Лимит 2,4 млн ₽ превышен — статус НПД может быть утрачен.
        </p>
      ) : data.ceilingUsedPercent >= 80 ? (
        <p className="text-[12px] text-amber-700">Близко к лимиту 2,4 млн ₽ — следите за доходом.</p>
      ) : null}
    </div>
  )
}

function OnboardingCard() {
  return (
    <div data-testid="master-tax-onboarding" className="rounded-2xl border border-border-rest bg-white p-5 text-center">
      <PiggyBank size={28} className="mx-auto text-primary/40" />
      <p className="mt-3 font-display text-[15px] font-semibold text-foreground">Вы самозанятый?</p>
      <p className="mx-auto mt-1 max-w-sm text-[13px] text-muted-foreground">
        Включите налоговую копилку — будем показывать, сколько отложить на НПД с дохода по записям.
      </p>
    </div>
  )
}

function SettingsCard({ data }: { data: TaxReserve }) {
  const update = useUpdateTaxSettings()
  const [deduction, setDeduction] = useState('')

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[14px] font-semibold text-foreground">Я самозанятый (НПД)</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">Включает расчёт налоговой копилки</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={data.npdEnabled}
          aria-label="Я самозанятый (НПД)"
          data-testid="master-tax-npd-toggle"
          disabled={update.isPending}
          onClick={() => update.mutate({ npdEnabled: !data.npdEnabled })}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${data.npdEnabled ? 'bg-primary' : 'bg-border-rest'}`}
        >
          <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${data.npdEnabled ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
        </button>
      </div>

      {data.npdEnabled && (
        <div className="border-t border-border-rest pt-4">
          <Field label="Остаток налогового бонуса" hint="Из «Мой налог». Пусто — рассчитаем сами по доходу.">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <FormInput
                  data-testid="master-tax-deduction-input"
                  type="number" inputMode="numeric" min={0} max={10000} step={1}
                  value={deduction}
                  onChange={(e) => setDeduction(e.target.value)}
                  placeholder={String(data.deductionRemainingRubles)}
                  className="pr-8"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">₽</span>
              </div>
              <button
                type="button"
                disabled={update.isPending || deduction === '' || Number(deduction) < 0 || Number(deduction) > 10000}
                onClick={() => { update.mutate({ deductionRemainingRubles: Math.round(Number(deduction)) }); setDeduction('') }}
                className="rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50"
              >
                Сохранить
              </button>
            </div>
          </Field>
        </div>
      )}
    </div>
  )
}

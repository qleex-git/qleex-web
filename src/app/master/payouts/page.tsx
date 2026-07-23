'use client'

import { Suspense, useState } from 'react'
import { Card } from '@/components/ui/card'
import { useFilterParams, numberCodec } from '@/hooks/useFilterParams'
import { usePayouts, usePayoutSummary, usePayoutSettings, useUpdatePayoutSettings } from '@/hooks/usePayouts'
import { Section, Field, FormInput } from '@/components/master/MasterForm'
import { PageHeader } from '@/components/layout/PageHeader'
import { Wallet, ArrowRight, AlertCircle, Check, Clock, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDateShort, formatKopecks } from '@/lib/format'
import type { UpdatePayoutSettings, PayoutSettingsDto } from '@/types/api'

/* ── Status config ────────────────────────────────────────────────── */

const STATUS_META: Record<string, { label: string; color: string }> = {
  SUCCEEDED: { label: 'Выплачено', color: 'bg-state-success/10 text-state-success' },
  PENDING: { label: 'Ожидает', color: 'bg-state-warning/10 text-state-warning' },
  PROCESSING: { label: 'Обработка', color: 'bg-state-info/10 text-state-info' },
  FAILED: { label: 'Ошибка', color: 'bg-state-error/10 text-state-error' },
}

const METHOD_OPTIONS = [
  { value: 'CARD', label: 'Банковская карта' },
  { value: 'BANK_ACCOUNT', label: 'Расчётный счёт' },
  { value: 'SBP', label: 'СБП (по телефону)' },
]

/* ── Page ─────────────────────────────────────────────────────────── */

function PayoutsContent() {
  // Pagination lives in the URL so it survives back / reload and is shareable.
  const { filters, setFilter } = useFilterParams({ codecs: { page: numberCodec(0) } })
  const page = filters.page
  const { data: payoutsPage, isLoading } = usePayouts(page)
  const { data: summary } = usePayoutSummary()
  const { data: settings } = usePayoutSettings()

  const payouts = payoutsPage?.content ?? []
  const totalPages = payoutsPage?.totalPages ?? 0

  return (
    <div className="space-y-6">
      <PageHeader title="Выплаты" description="История выплат и настройки реквизитов" />

      {/* ═══ SUMMARY ═══ */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Выплачено"
          value={summary ? formatKopecks(summary.paidAmountKopecks ?? 0) : '—'}
          icon={<Check size={16} />}
          color="text-state-success"
        />
        <SummaryCard
          label="Ожидает"
          value={summary ? formatKopecks(summary.pendingAmountKopecks ?? 0) : '—'}
          icon={<Clock size={16} />}
          color="text-state-warning"
        />
        <SummaryCard
          label="Следующая выплата"
          value={summary?.nextEligibleAt ? formatDateShort(summary.nextEligibleAt) : 'Не запланирована'}
          icon={<ArrowRight size={16} />}
          color="text-primary"
        />
      </div>

      {/* ═══ SETTINGS ═══ */}
      <PayoutSettingsForm settings={settings ?? null} />

      {/* ═══ HISTORY ═══ */}
      <Section title="История выплат">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : payouts.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <Wallet size={28} className="mb-2 text-foreground/20" />
            <p className="text-sm text-foreground/50">Выплат пока нет</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {payouts.map(p => {
                const meta = STATUS_META[p.status] ?? { label: p.status, color: 'bg-muted text-foreground/50' }
                return (
                  <Card key={p.id} variant="flat" padding="none" className="flex-row items-center justify-between rounded-xl p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {formatKopecks(p.netAmountKopecks)}
                      </p>
                      <p className="text-xs text-foreground/50">
                        Брутто {formatKopecks(p.grossAmountKopecks)} · Комиссия {formatKopecks(p.platformFeeKopecks)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', meta.color)}>
                        {meta.label}
                      </span>
                      <span className="text-xs text-foreground/40">{formatDateShort(p.createdAt)}</span>
                    </div>
                  </Card>
                )
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  disabled={page === 0}
                  onClick={() => setFilter('page', Math.max(0, page - 1))}
                  className="rounded-lg border border-border-rest px-3 py-1.5 text-sm font-medium text-foreground disabled:opacity-30"
                >
                  Назад
                </button>
                <span className="text-sm text-foreground/50">{page + 1} / {totalPages}</span>
                <button
                  disabled={page + 1 >= totalPages}
                  onClick={() => setFilter('page', page + 1)}
                  className="rounded-lg border border-border-rest px-3 py-1.5 text-sm font-medium text-foreground disabled:opacity-30"
                >
                  Далее
                </button>
              </div>
            )}
          </>
        )}
      </Section>
    </div>
  )
}

export default function PayoutsPage() {
  // useFilterParams reads useSearchParams — needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="p-4" />}>
      <PayoutsContent />
    </Suspense>
  )
}

/* ── Summary Card ─────────────────────────────────────────────────── */

function SummaryCard({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <Card variant="flat" padding="sm">
      <div className="flex items-center gap-2">
        <span className={color}>{icon}</span>
        <p className="text-sm font-medium text-foreground/70">{label}</p>
      </div>
      <p className="mt-1.5 text-xl font-bold text-foreground">{value}</p>
    </Card>
  )
}

/* ── Settings Form ────────────────────────────────────────────────── */

function PayoutSettingsForm({ settings }: { settings: PayoutSettingsDto | null }) {
  const update = useUpdatePayoutSettings()
  const [method, setMethod] = useState(settings?.method ?? 'CARD')
  const [cardNumber, setCardNumber] = useState('')
  const [bankAccount, setBankAccount] = useState('')
  const [bik, setBik] = useState('')
  const [phone, setPhone] = useState('')
  const [inn, setInn] = useState('')
  const [isSelfEmployed, setIsSelfEmployed] = useState(settings?.selfEmployed ?? false)
  // Validation messages are per-field but used to render as one banner far from
  // the offending input. Tagging the field lets the message sit on (and be
  // programmatically bound to) the control it is about; `field: null` stays the
  // form-level banner for backend errors.
  const [error, setError] = useState<{ field: string | null; message: string } | null>(null)
  const fieldError = (f: string) => (error?.field === f ? error.message : undefined)

  function handleMethodChange(m: typeof method) {
    setMethod(m)
    // Clear all conditional fields on switch — safety rule
    setCardNumber('')
    setBankAccount('')
    setBik('')
    setPhone('')
    setError(null)
  }

  function handleSubmit() {
    setError(null)
    // Client-side validation for a clearer message than the raw backend 400.
    if (method === 'BANK_ACCOUNT') {
      if (bankAccount.length !== 20) { setError({ field: 'bankAccount', message: 'Расчётный счёт — 20 цифр' }); return }
      if (bik.length !== 9) { setError({ field: 'bik', message: 'БИК — 9 цифр' }); return }
    }
    if (method === 'SBP' && !/^\+?7\d{10}$/.test(phone.replace(/\s/g, ''))) {
      setError({ field: 'phone', message: 'Телефон в формате +7XXXXXXXXXX' }); return
    }
    if (inn && inn.length !== 10 && inn.length !== 12) { setError({ field: 'inn', message: 'ИНН — 10 или 12 цифр' }); return }
    const data: UpdatePayoutSettings = {
      method: method as UpdatePayoutSettings['method'],
      selfEmployed: isSelfEmployed,
      ...(method === 'CARD' ? { cardNumber: cardNumber.replace(/\s/g, '') } : {}),
      ...(method === 'BANK_ACCOUNT' ? { bankAccount, bik } : {}),
      ...(method === 'SBP' ? { phone } : {}),
      ...(inn ? { inn } : {}),
    }
    update.mutate(data, {
      onError: (err: unknown) => {
        const axiosErr = err as { response?: { data?: { message?: string; error?: string } } }
        const msg = axiosErr?.response?.data?.message ?? axiosErr?.response?.data?.error ?? 'Проверьте данные'
        setError({ field: null, message: msg })
      },
    })
  }

  return (
    <Section title="Реквизиты" description="Куда перечислять заработок">
      {/* Current settings display */}
      {settings && (
        <div className="mb-4 flex items-center gap-3 rounded-xl bg-surface-tinted px-4 py-3">
          <Check size={16} className="text-state-success shrink-0" />
          <div className="text-sm">
            <span className="font-medium text-foreground">
              {settings.method === 'CARD' && `Карта ****${settings.maskedCard ?? ''}`}
              {settings.method === 'BANK_ACCOUNT' && `Счёт ****${settings.maskedAccount ?? ''}`}
              {settings.method === 'SBP' && `СБП ${settings.maskedPhone ?? ''}`}
            </span>
            {settings.verificationStatus === 'VERIFIED' && (
              <span className="ml-2 text-state-success">✓ Подтверждено</span>
            )}
            {settings.verificationStatus === 'PENDING_REVIEW' && (
              <span className="ml-2 text-state-warning">⏳ На проверке</span>
            )}
          </div>
        </div>
      )}

      {/* Method selector */}
      <Field label="Способ получения">
        <div className="flex gap-2">
          {METHOD_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleMethodChange(opt.value as typeof method)}
              className={cn(
                'flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors',
                method === opt.value
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border-rest text-foreground/60 hover:bg-surface-tinted',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Field>

      {/* Conditional fields */}
      {method === 'CARD' && (
        <Field label="Номер карты" hint="16 цифр, без пробелов">
          <FormInput
            type="password"
            value={cardNumber}
            onChange={e => setCardNumber(e.target.value)}
            placeholder="0000 0000 0000 0000"
            maxLength={19}
            autoComplete="off"
          />
        </Field>
      )}

      {method === 'BANK_ACCOUNT' && (
        <>
          <Field label="Расчётный счёт" hint="20 цифр" error={fieldError('bankAccount')}>
            <FormInput type="password" digitsOnly value={bankAccount} onChange={e => setBankAccount(e.target.value)} placeholder="00000000000000000000" maxLength={20} autoComplete="off" />
          </Field>
          <Field label="БИК банка" hint="9 цифр" error={fieldError('bik')}>
            <FormInput digitsOnly value={bik} onChange={e => setBik(e.target.value)} placeholder="000000000" maxLength={9} />
          </Field>
        </>
      )}

      {method === 'SBP' && (
        <Field label="Номер телефона (СБП)" hint="В формате +7XXXXXXXXXX" error={fieldError('phone')}>
          <FormInput value={phone} onChange={e => setPhone(e.target.value)} placeholder="+79001234567" maxLength={12} />
        </Field>
      )}

      <Field label="ИНН" hint="10 или 12 цифр (необязательно для физлиц)" error={fieldError('inn')}>
        <FormInput digitsOnly value={inn} onChange={e => setInn(e.target.value)} placeholder="1234567890" maxLength={12} />
      </Field>

      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label className="flex items-center gap-2.5 rounded-xl px-1 py-2">
        <input
          type="checkbox"
          aria-label="Я самозанятый"
          checked={isSelfEmployed}
          onChange={e => setIsSelfEmployed(e.target.checked)}
          className="h-4 w-4 rounded border-border-rest accent-primary"
        />
        <span className="text-sm text-foreground">Я самозанятый</span>
      </label>

      {/* Form-level (backend) errors only — field-scoped ones now render on
          their own Field, which also wires aria-invalid/aria-describedby. */}
      {error && !error.field && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-state-error/10 px-3 py-2.5 text-sm text-state-error">
          <AlertCircle size={14} className="shrink-0" />
          {error.message}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={update.isPending}
        className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50"
      >
        {update.isPending ? <Loader2 size={16} className="mx-auto animate-spin" /> : 'Сохранить реквизиты'}
      </button>
    </Section>
  )
}

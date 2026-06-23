'use client'

import { useState } from 'react'
import { notFound } from 'next/navigation'
import { Plus, Trash2, TrendingUp, Wallet, Package, Receipt } from 'lucide-react'
import { isFinanceEnabled, isInventoryEnabled } from '@/lib/features'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { KPICard } from '@/components/admin/analytics/KPICard'
import {
  useFinancePnl, useFinanceJournal, useExpenses, useCreateExpense, useDeleteExpense,
} from '@/hooks/useMasterFinance'
import { formatKopecks, formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ExpenseCategory, FinanceJournalEntry } from '@/types/api'

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  MATERIALS: 'Материалы',
  RENT: 'Аренда',
  EDUCATION: 'Обучение',
  MARKETING: 'Реклама',
  TAX: 'Налоги',
  OTHER: 'Прочее',
}

export default function MasterFinancePage() {
  // Build-time flag guard — mirrors the backend app.finance.expenses.enabled 404 gate.
  if (!isFinanceEnabled()) notFound()

  const range = useDateRange('30d')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-bold text-foreground">Финансы</h1>
          <p className="text-sm text-text-muted">Доходы, расходы и чистая прибыль за период</p>
        </div>
        <DateRangePicker {...range} />
      </div>

      <PnlSection from={range.from} to={range.to} />
      <ExpensesSection from={range.from} to={range.to} />
      <JournalSection from={range.from} to={range.to} />
    </div>
  )
}

/* ── P&L summary (Фаза 3/7) ─────────────────────────────────────────────────── */

function PnlSection({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError } = useFinancePnl(from, to)

  if (isLoading) return <CardGridSkeleton count={4} />
  if (isError || !data) return <ErrorCard />

  const income = data.incomeKopecks + data.retailIncomeKopecks
  return (
    <div className="space-y-3">
      {/* Waterfall «откуда прибыль» — the visual bridge Доход → −Себест → −Расходы → Чистыми that a
          flat KPI grid (or YCLIENTS' P&L table) doesn't show. Beauty/mobile-first edge. */}
      <PnlWaterfall income={income} cogs={data.materialCostKopecks} expenses={data.expensesKopecks} net={data.netProfitKopecks} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Доход/Чистая прибыль: рост = хорошо = зелёный. Расходы: invertColor → рост = плохо = красный. */}
        <KPICard title="Доход" value={formatKopecks(income)} delta={data.deltaIncomePercent} icon={<TrendingUp size={16} />} />
        <KPICard title="Себестоимость" value={formatKopecks(data.materialCostKopecks)} icon={<Package size={16} />} />
        <KPICard title="Расходы" value={formatKopecks(data.expensesKopecks)} delta={data.deltaExpensesPercent} invertColor icon={<Receipt size={16} />} />
        <KPICard title="Чистая прибыль" value={formatKopecks(data.netProfitKopecks)} delta={data.deltaNetProfitPercent} icon={<Wallet size={16} />} />
      </div>
    </div>
  )
}

/** Horizontal waterfall: each bar's width is its share of Доход; deductions in red, net in violet/red. */
function PnlWaterfall({ income, cogs, expenses, net }: { income: number; cogs: number; expenses: number; net: number }) {
  const base = Math.max(income, 1)
  const rows = [
    { label: 'Доход', value: income, kind: 'in' as const },
    { label: 'Себестоимость', value: cogs, kind: 'out' as const },
    { label: 'Расходы', value: expenses, kind: 'out' as const },
    { label: 'Чистыми', value: net, kind: 'net' as const },
  ]
  return (
    <section className="rounded-2xl border bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold text-foreground">Откуда прибыль</h2>
      <div className="space-y-2">
        {rows.map((r) => {
          const pct = Math.min(100, (Math.abs(r.value) / base) * 100)
          const color = r.kind === 'in' ? 'bg-emerald-500' : r.kind === 'out' ? 'bg-red-400' : net >= 0 ? 'bg-violet-500' : 'bg-red-500'
          const strong = r.kind === 'net'
          return (
            <div key={r.label} className="flex items-center gap-3">
              <span className={cn('w-28 shrink-0 text-xs', strong ? 'font-semibold text-foreground' : 'text-text-muted')}>{r.label}</span>
              <div className="h-5 flex-1 overflow-hidden rounded bg-surface-tinted/40">
                <div className={cn('h-5 rounded', color)} style={{ width: `${pct}%` }} />
              </div>
              <span className={cn('w-24 shrink-0 text-right text-xs tabular-nums', strong ? 'font-semibold text-foreground' : 'text-text-muted')}>
                {r.kind === 'out' ? '−' : ''}{formatKopecks(Math.abs(r.value))}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/* ── Расходы (CRUD) ──────────────────────────────────────────────────────────── */

function ExpensesSection({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useExpenses(from, to)
  const create = useCreateExpense()
  const remove = useDeleteExpense()

  const [category, setCategory] = useState<ExpenseCategory>('RENT')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')

  // MATERIALS lives in the warehouse (COGS) when inventory is on — hide it here to avoid the 409.
  const categories = (Object.keys(CATEGORY_LABELS) as ExpenseCategory[])
    .filter((c) => !(isInventoryEnabled() && c === 'MATERIALS'))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const rub = Number(amount)
    if (!Number.isFinite(rub) || rub <= 0) return
    create.mutate(
      {
        category,
        // + EPSILON guards the binary-float multiply (1.005 * 100 = 100.4999… → 100 without it).
        amountKopecks: Math.round((rub + Number.EPSILON) * 100),
        incurredAt: new Date().toISOString(),
        note: note.trim() || null,
      },
      { onSuccess: () => { setAmount(''); setNote('') } },
    )
  }

  return (
    <section className="rounded-2xl border bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold text-foreground">Расходы</h2>

      <form onSubmit={submit} className="mb-4 flex flex-wrap items-end gap-2">
        <select
          aria-label="Категория расхода"
          value={category}
          onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          className="h-9 rounded-lg border border-border-rest bg-white px-2 text-sm"
        >
          {categories.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        <input
          type="number"
          inputMode="decimal"
          aria-label="Сумма расхода, ₽"
          min="0"
          step="0.01"
          placeholder="Сумма, ₽"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="h-9 w-28 rounded-lg border border-border-rest px-2 text-sm"
        />
        <input
          type="text"
          aria-label="Комментарий к расходу"
          placeholder="Комментарий"
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded-lg border border-border-rest px-2 text-sm"
        />
        <button
          type="submit"
          disabled={create.isPending || !amount}
          className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-medium text-white disabled:opacity-50"
        >
          <Plus size={16} /> Добавить
        </button>
      </form>

      {isLoading ? (
        <p className="text-sm text-text-muted">Загрузка…</p>
      ) : !data || data.length === 0 ? (
        <p className="text-sm text-text-muted">Нет расходов за выбранный период</p>
      ) : (
        <ul className="divide-y divide-border-rest">
          {data.map((ex) => (
            <li key={ex.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <span className="font-medium text-foreground">{CATEGORY_LABELS[ex.category]}</span>
                {ex.note && <span className="ml-2 text-text-muted">{ex.note}</span>}
                <span className="ml-2 text-xs text-text-muted">{formatDateTime(ex.incurredAt)}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium text-state-error">−{formatKopecks(ex.amountKopecks)}</span>
                <button
                  type="button"
                  onClick={() => remove.mutate(ex.id)}
                  disabled={remove.isPending}
                  aria-label="Удалить расход"
                  className="text-text-muted hover:text-state-error disabled:opacity-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ── Касса / журнал операций (Фаза 6) ────────────────────────────────────────── */

function JournalSection({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError } = useFinanceJournal(from, to)

  if (isLoading) return <SectionShell title="Касса"><p className="text-sm text-text-muted">Загрузка…</p></SectionShell>
  if (isError || !data) return <SectionShell title="Касса"><ErrorCard /></SectionShell>

  return (
    <SectionShell title="Касса">
      <div className="mb-3 flex flex-wrap gap-4 text-sm">
        <span className="text-state-success">Приход {formatKopecks(data.totalInKopecks)}</span>
        <span className="text-state-error">Расход {formatKopecks(data.totalOutKopecks)}</span>
        <span className="font-semibold text-foreground">Итого {formatKopecks(data.netKopecks)}</span>
      </div>
      {data.entries.length === 0 ? (
        <p className="text-sm text-text-muted">Нет операций за выбранный период</p>
      ) : (
        <ul className="divide-y divide-border-rest">
          {data.entries.map((e, i) => (
            <JournalRow key={`${e.refId ?? 'na'}-${i}`} entry={e} />
          ))}
        </ul>
      )}
    </SectionShell>
  )
}

function JournalRow({ entry }: { entry: FinanceJournalEntry }) {
  const isIn = entry.direction === 'IN'
  return (
    <li className="flex items-center justify-between gap-2 py-2 text-sm">
      <div className="min-w-0">
        <span className="font-medium text-foreground">{entry.label}</span>
        <span className="ml-2 text-xs text-text-muted">{formatDateTime(entry.occurredAt)}</span>
      </div>
      <span className={cn('font-medium', isIn ? 'text-state-success' : 'text-state-error')}>
        {isIn ? '+' : '−'}{formatKopecks(entry.amountKopecks)}
      </span>
    </li>
  )
}

/* ── shared bits ─────────────────────────────────────────────────────────────── */

function SectionShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-white p-4">
      <h2 className="mb-3 text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

function CardGridSkeleton({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl border bg-muted" />
      ))}
    </div>
  )
}

function ErrorCard() {
  return <p className="text-sm text-text-muted">Не удалось загрузить данные. Попробуйте обновить страницу.</p>
}

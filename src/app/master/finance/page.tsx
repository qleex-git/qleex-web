'use client'

import { useState } from 'react'
import { notFound } from 'next/navigation'
import { Plus, Trash2, TrendingUp, Wallet, Package, Receipt, X, Download, Wallet2 } from 'lucide-react'
import { isFinanceEnabled, isInventoryEnabled } from '@/lib/features'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { KPICard } from '@/components/admin/analytics/KPICard'
import {
  useFinancePnl, useFinanceJournal, useExpenses, useCreateExpense, useDeleteExpense, useFinancePnlMonthly,
} from '@/hooks/useMasterFinance'
import { formatKopecks, formatDateTime } from '@/lib/format'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { ExpenseCategory, FinanceJournalEntry, JournalEntryType } from '@/types/api'

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  MATERIALS: 'Материалы',
  RENT: 'Аренда',
  EDUCATION: 'Обучение',
  MARKETING: 'Реклама',
  TAX: 'Налоги',
  OTHER: 'Прочее',
}

/** Drill-down filter — a tapped P&L line maps to the Касса entry types behind it (null = all). */
type JournalFilter = 'ALL' | 'INCOME' | 'COGS' | 'EXPENSE'
const FILTER_TYPES: Record<JournalFilter, JournalEntryType[] | null> = {
  ALL: null,
  INCOME: ['SERVICE_INCOME', 'RETAIL_INCOME'],
  COGS: ['MATERIAL_COST'],
  EXPENSE: ['EXPENSE'],
}
const FILTER_LABELS: Record<JournalFilter, string> = {
  ALL: 'Все операции', INCOME: 'Доход', COGS: 'Себестоимость', EXPENSE: 'Расходы',
}

function scrollToKassa() {
  if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return
  requestAnimationFrame(() => {
    const el = document.getElementById('kassa')
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

/** CSV-quote a cell if it contains the delimiter, a quote, or a newline. */
function csvCell(v: string): string {
  return /[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** Download the period's Касса as a `;`-delimited, BOM-prefixed CSV (Excel-RU + accountant friendly). */
function exportJournalCsv(entries: FinanceJournalEntry[], from: string, to: string) {
  const rub = (k: number) => (k / 100).toFixed(2).replace('.', ',')
  const rows = [
    ['Дата', 'Операция', 'Приход, ₽', 'Расход, ₽'],
    ...entries.map((e) => [
      formatDateTime(e.occurredAt),
      journalLabel(e),
      e.direction === 'IN' ? rub(e.amountKopecks) : '',
      e.direction === 'OUT' ? rub(e.amountKopecks) : '',
    ]),
  ]
  const csv = rows.map((r) => r.map(csvCell).join(';')).join('\r\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }) // BOM → Excel-RU reads Cyrillic
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kassa_${from}_${to}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function MasterFinancePage() {
  // Build-time flag guard — mirrors the backend app.finance.expenses.enabled 404 gate.
  if (!isFinanceEnabled()) notFound()

  const range = useDateRange('30d')
  const [filter, setFilter] = useState<JournalFilter>('ALL')

  // Drill-down: tapping a P&L line filters the Касса to its operations and scrolls there — YCLIENTS'
  // killer "click a number → see the transactions behind it", but in a tap, mobile-first.
  function drill(f: JournalFilter) {
    setFilter(f)
    scrollToKassa()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Финансы</h1>
          <p className="text-sm text-text-muted">Доходы, расходы и чистая прибыль за период</p>
        </div>
        <DateRangePicker {...range} />
      </div>

      <PnlSection from={range.from} to={range.to} active={filter} onDrill={drill} />
      <TrendSection />
      <ExpensesSection from={range.from} to={range.to} />
      <JournalSection from={range.from} to={range.to} filter={filter} onClear={() => setFilter('ALL')} />
    </div>
  )
}

/* ── P&L summary (Фаза 3/7) ─────────────────────────────────────────────────── */

function PnlSection({ from, to, active, onDrill }: { from: string; to: string; active: JournalFilter; onDrill: (f: JournalFilter) => void }) {
  const { data, isLoading, isError } = useFinancePnl(from, to)

  if (isLoading) return <CardGridSkeleton count={4} />
  if (isError || !data) return <ErrorCard />

  const income = data.incomeKopecks + data.retailIncomeKopecks
  return (
    <div className="space-y-3">
      {/* Waterfall «откуда прибыль» — the visual bridge Доход → −Себест → −Расходы → Чистыми that a
          flat KPI grid (or YCLIENTS' P&L table) doesn't show. Each bar drills into the Касса. */}
      <PnlWaterfall
        income={income} cogs={data.materialCostKopecks} expenses={data.expensesKopecks} net={data.netProfitKopecks}
        active={active} onDrill={onDrill}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Tap a card → drill the Касса. Доход/Чистая прибыль: рост=зелёный. Расходы: invertColor (рост=красный). */}
        <DrillCard active={active === 'INCOME'} onClick={() => onDrill('INCOME')}>
          <KPICard title="Доход" value={formatKopecks(income)} delta={data.deltaIncomePercent} icon={<TrendingUp size={16} />} />
        </DrillCard>
        <DrillCard active={active === 'COGS'} onClick={() => onDrill('COGS')}>
          <KPICard title="Себестоимость" value={formatKopecks(data.materialCostKopecks)} icon={<Package size={16} />} />
        </DrillCard>
        <DrillCard active={active === 'EXPENSE'} onClick={() => onDrill('EXPENSE')}>
          <KPICard title="Расходы" value={formatKopecks(data.expensesKopecks)} delta={data.deltaExpensesPercent} invertColor icon={<Receipt size={16} />} />
        </DrillCard>
        <DrillCard active={active === 'ALL'} onClick={() => onDrill('ALL')}>
          <KPICard title="Чистая прибыль" value={formatKopecks(data.netProfitKopecks)} delta={data.deltaNetProfitPercent} icon={<Wallet size={16} />} />
        </DrillCard>
      </div>
    </div>
  )
}

/** Wraps a KPICard in a tappable button that drills the Касса; highlights with a ring when active. */
function DrillCard({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn('w-full rounded-2xl text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary', active && 'ring-2 ring-primary')}
    >
      {children}
    </button>
  )
}

/** Horizontal waterfall: each bar's width is its share of Доход; deductions in red, net in violet/red. */
function PnlWaterfall(
  { income, cogs, expenses, net, active, onDrill }:
  { income: number; cogs: number; expenses: number; net: number; active: JournalFilter; onDrill: (f: JournalFilter) => void },
) {
  // Scale bars by the largest magnitude in the bridge, not just income: in a loss
  // (cogs + expenses > income) the deductions must not overflow/misrepresent the bar widths.
  const base = Math.max(income, cogs + expenses, 1)
  const rows = [
    { label: 'Доход', value: income, kind: 'in', filter: 'INCOME' },
    { label: 'Себестоимость', value: cogs, kind: 'out', filter: 'COGS' },
    { label: 'Расходы', value: expenses, kind: 'out', filter: 'EXPENSE' },
    { label: 'Чистыми', value: net, kind: 'net', filter: 'ALL' },
  ] as const
  return (
    <Card asChild padding="sm">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Откуда прибыль</h2>
        <div className="space-y-1">
          {rows.map((r) => {
            const pct = Math.min(100, (Math.abs(r.value) / base) * 100)
            const color = r.kind === 'in' ? 'bg-[var(--color-state-success)]' : r.kind === 'out' ? 'bg-[var(--color-state-error)]' : net >= 0 ? 'bg-[var(--q-primary)]' : 'bg-[var(--color-state-error)]'
            const strong = r.kind === 'net'
            return (
              <button
                key={r.label}
                type="button"
                onClick={() => onDrill(r.filter)}
                aria-pressed={active === r.filter}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-1 py-1 text-left transition hover:bg-surface-tinted/40',
                  active === r.filter && 'bg-surface-tinted/60',
                )}
              >
                <span className={cn('w-28 shrink-0 text-xs', strong ? 'font-semibold text-foreground' : 'text-text-muted')}>{r.label}</span>
                <div className="h-5 flex-1 overflow-hidden rounded bg-surface-tinted/40">
                  <div className={cn('h-5 rounded', color)} style={{ width: `${pct}%` }} />
                </div>
                <span className={cn('w-24 shrink-0 text-right text-xs tabular-nums', strong ? 'font-semibold text-foreground' : 'text-text-muted')}>
                  {r.kind === 'out' ? '−' : ''}{formatKopecks(Math.abs(r.value))}
                </span>
              </button>
            )
          })}
        </div>
      </section>
    </Card>
  )
}

/* ── Чистая прибыль · тренд (Фаза 7 sparkline) ───────────────────────────────── */

const monthLabel = (m: string) => {
  const [y, mo] = m.split('-')
  return `${mo}.${(y ?? '').slice(2)}`
}

/** 12-month net-profit sparkline — «растёт ли бизнес» on the finance page, no separate report (vs YCLIENTS). */
function TrendSection() {
  const { data, isLoading } = useFinancePnlMonthly(12)
  if (isLoading || !data || data.length === 0) return null

  const maxAbs = Math.max(1, ...data.map((p) => Math.abs(p.netProfitKopecks)))
  const first = data[0]
  const last = data[data.length - 1]
  return (
    <Card asChild padding="sm">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Чистая прибыль · {data.length} мес</h2>
        <div className="flex h-24 items-end gap-1">
          {data.map((p) => {
            const h = Math.max(2, Math.round((Math.abs(p.netProfitKopecks) / maxAbs) * 100))
            const pos = p.netProfitKopecks >= 0
            return (
              <div
                key={p.month}
                className="flex flex-1 flex-col justify-end"
                title={`${monthLabel(p.month)}: ${formatKopecks(p.netProfitKopecks)}`}
              >
                <div className={cn('w-full rounded-t', pos ? 'bg-[var(--color-state-success)]' : 'bg-[var(--color-state-error)]')} style={{ height: `${h}%` }} />
              </div>
            )
          })}
        </div>
        <div className="mt-1 flex justify-between text-2xs text-text-muted">
          <span>{first ? monthLabel(first.month) : ''}</span>
          <span className="font-medium text-foreground">{last ? formatKopecks(last.netProfitKopecks) : ''}</span>
        </div>
      </section>
    </Card>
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
        note: note.trim() || undefined,
      },
      { onSuccess: () => { setAmount(''); setNote('') } },
    )
  }

  return (
    <Card asChild variant="flat" padding="sm">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Расходы</h2>

        <form onSubmit={submit} className="mb-4 flex flex-wrap items-end gap-2">
          <Select value={category} onValueChange={(v) => setCategory(v as ExpenseCategory)}>
            <SelectTrigger aria-label="Категория расхода" className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input
            type="number"
            inputMode="decimal"
            aria-label="Сумма расхода, ₽"
            min="0"
            step="0.01"
            placeholder="Сумма, ₽"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-11 w-28 rounded-lg border border-border-rest px-2 text-sm"
          />
          <input
            type="text"
            aria-label="Комментарий к расходу"
            placeholder="Комментарий"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-lg border border-border-rest px-2 text-sm"
          />
          <button
            type="submit"
            disabled={create.isPending || !amount}
            className="inline-flex h-11 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-medium text-white disabled:opacity-50"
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
                  {/* Destructive + previously a bare ~16px hit box (M4). The
                      canonical icon-sm button keeps the desktop footprint (32px)
                      and applies the 44px floor on coarse pointers. */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => remove.mutate(ex.id)}
                    disabled={remove.isPending}
                    aria-label="Удалить расход"
                    className="shrink-0 text-text-muted hover:text-state-error"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  )
}

/* ── Касса / журнал операций (Фаза 6) ────────────────────────────────────────── */

function JournalSection({ from, to, filter, onClear }: { from: string; to: string; filter: JournalFilter; onClear: () => void }) {
  const { data, isLoading, isError } = useFinanceJournal(from, to)

  if (isLoading) return <SectionShell title="Касса" id="kassa"><p className="text-sm text-text-muted">Загрузка…</p></SectionShell>
  if (isError || !data) return <SectionShell title="Касса" id="kassa"><ErrorCard /></SectionShell>

  // Client-side drill: the journal for the period is already loaded — filter to the tapped P&L line's
  // entry types and recompute the shown totals (recompute over all types == the DTO totals).
  const allowed = FILTER_TYPES[filter]
  const entries = allowed ? data.entries.filter((e) => allowed.includes(e.type)) : data.entries
  const totalIn = entries.filter((e) => e.direction === 'IN').reduce((s, e) => s + e.amountKopecks, 0)
  const totalOut = entries.filter((e) => e.direction === 'OUT').reduce((s, e) => s + e.amountKopecks, 0)

  const exportBtn = (
    <button
      type="button"
      onClick={() => exportJournalCsv(entries, from, to)}
      disabled={entries.length === 0}
      className="inline-flex items-center gap-1 rounded-lg border border-border-rest px-2.5 py-1 text-xs font-medium text-text-secondary hover:bg-surface-tinted disabled:opacity-40"
    >
      <Download size={14} /> CSV
    </button>
  )

  return (
    <SectionShell title="Касса" id="kassa" action={exportBtn}>
      {filter !== 'ALL' && (
        <button
          type="button"
          onClick={onClear}
          className="mb-3 inline-flex items-center gap-1 rounded-full bg-surface-tinted px-3 py-1 text-xs font-medium text-foreground"
        >
          {FILTER_LABELS[filter]} <X size={12} />
        </button>
      )}
      <div className="mb-3 flex flex-wrap gap-4 text-sm">
        <span className="text-state-success">Приход {formatKopecks(totalIn)}</span>
        <span className="text-state-error">Расход {formatKopecks(totalOut)}</span>
        <span className="font-semibold text-foreground">Итого {formatKopecks(totalIn - totalOut)}</span>
      </div>
      {entries.length === 0 ? (
        <EmptyState
          size="inline"
          className="py-8"
          icon={<Wallet2 size={28} className="text-foreground/20" />}
          title={filter === 'ALL' ? 'Пока нет операций' : 'Нет операций по этому фильтру'}
          titleClassName="text-sm font-medium text-foreground/60"
          description={
            filter === 'ALL'
              ? 'Завершите запись или добавьте расход — операции появятся здесь'
              : 'Сбросьте фильтр, чтобы увидеть все операции'
          }
          descriptionClassName="mt-1 text-xs text-text-muted"
        />
      ) : (
        <ul className="divide-y divide-border-rest">
          {entries.map((e, i) => (
            <JournalRow key={`${e.type}-${e.refId ?? e.occurredAt}-${e.amountKopecks}-${i}`} entry={e} />
          ))}
        </ul>
      )}
    </SectionShell>
  )
}

function journalLabel(entry: FinanceJournalEntry): string {
  // Backend labels EXPENSE rows with the raw category enum (RENT/MARKETING/…) — show the RU name.
  if (entry.type === 'EXPENSE' && entry.label in CATEGORY_LABELS) {
    return CATEGORY_LABELS[entry.label as ExpenseCategory]
  }
  return entry.label
}

function JournalRow({ entry }: { entry: FinanceJournalEntry }) {
  const isIn = entry.direction === 'IN'
  return (
    <li className="flex items-center justify-between gap-2 py-2 text-sm">
      <div className="min-w-0">
        <span className="font-medium text-foreground">{journalLabel(entry)}</span>
        <span className="ml-2 text-xs text-text-muted">{formatDateTime(entry.occurredAt)}</span>
      </div>
      <span className={cn('font-medium', isIn ? 'text-state-success' : 'text-state-error')}>
        {isIn ? '+' : '−'}{formatKopecks(entry.amountKopecks)}
      </span>
    </li>
  )
}

/* ── shared bits ─────────────────────────────────────────────────────────────── */

function SectionShell({ title, children, id, action }: { title: string; children: React.ReactNode; id?: string; action?: React.ReactNode }) {
  return (
    <Card asChild variant="flat" padding="sm" className="scroll-mt-4">
      <section id={id}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {action}
        </div>
        {children}
      </section>
    </Card>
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

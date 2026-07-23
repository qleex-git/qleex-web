'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { notFound } from 'next/navigation'
import { mastersApi } from '@/lib/api'
import { isInventoryEnabled } from '@/lib/features'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/card'
import { Field, FormInput, FormSelect } from '@/components/master/MasterForm'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState } from '@/components/shared/EmptyState'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash2, X, Boxes, AlertTriangle, Scissors } from 'lucide-react'
import {
  useInventoryItems, useCreateInventoryItem, useUpdateInventoryItem, useDeleteInventoryItem,
  useServiceMaterials, useSetServiceMaterials, useInventoryMovements,
  useReceiveStock, useSuppliers, useCreateSupplier, useDeleteSupplier,
} from '@/hooks/useInventory'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/format'
import type { InventoryItem, MasterService } from '@/types/api'

/** Radix forbids an empty-string item value; this stands in for "no supplier". */
const NO_SUPPLIER = '__none__'

/* ── kopecks ↔ ₽ and milliunits ↔ unit conversions (integer-precise wire format) ── */
const KOPECKS = 100
const MILLI = 1000
const fmtRub = (kopecks: number) => (kopecks / KOPECKS).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const fmtUnits = (milliunits: number) => (milliunits / MILLI).toLocaleString('ru-RU', { maximumFractionDigits: 3 })
// + EPSILON guards the binary-float multiply (1.005 * 100 = 100.4999… → 100 without it).
const rubToKopecks = (rub: number) => Math.round(rub * KOPECKS + Number.EPSILON)
const unitsToMilli = (units: number) => Math.round(units * MILLI)

const itemSchema = z.object({
  name: z.string().min(1, 'Введите название').max(100, 'Максимум 100 символов'),
  unit: z.string().min(1, 'Ед. изм.').max(20, 'Максимум 20 символов'),
  costRub: z.number({ error: 'Укажите стоимость' }).min(0, 'Не может быть отрицательной'),
  stockUnits: z.number({ error: 'Укажите остаток' }).min(0, 'Не может быть отрицательным'),
  // Optional threshold. The input's setValueAs maps empty/NaN → undefined, so the
  // schema stays a plain optional number (no z.preprocess → keeps the RHF resolver types aligned).
  lowStockUnits: z.number().min(0, 'Не может быть отрицательным').optional(),
})

// Empty / non-numeric optional field → undefined (so `z.number().optional()` accepts it).
const optionalNumber = (v: unknown): number | undefined => {
  if (v === '' || v == null) return undefined
  const n = Number(v)
  return Number.isNaN(n) ? undefined : n
}

type ItemForm = z.infer<typeof itemSchema>

type StockTab = 'stock' | 'receive' | 'movements' | 'suppliers'

const STOCK_TABS: ReadonlyArray<readonly [StockTab, string]> = [
  ['stock', 'Остатки'], ['receive', 'Приёмка'], ['movements', 'Движения'], ['suppliers', 'Поставщики'],
]

export default function MasterInventoryPage() {
  // Build-time flag guard — mirrors the backend app.inventory.enabled 404 gate so a
  // deep-linked URL doesn't render a half-feature when the surface is off.
  if (!isInventoryEnabled()) notFound()

  const [tab, setTab] = useState<StockTab>('stock')

  return (
    <div className="space-y-6">
      <PageHeader title="Склад" description="Материалы, приёмка, движения остатков и поставщики" />

      {/* Фаза 4 — четыре фиксированных таба-контрола: перенос по строкам вместо
          горизонтального скролла (на 360px «Поставщики» уезжал за край без
          подсказки), `basis` держит сегментированный вид в 2×2. Плюс 44px-floor
          для пальца — тем же приёмом, что в ui/button.tsx. */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-surface-tinted/50 p-1">
        {STOCK_TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={cn(
              'flex-1 basis-[calc(50%-0.25rem)] whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition sm:basis-0 [@media(pointer:coarse)]:min-h-11',
              tab === key ? 'bg-card text-foreground shadow-sm' : 'text-text-muted hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <>
          <ItemsSection />
          <ServicesBomSection />
        </>
      )}
      {tab === 'receive' && <ReceiveSection />}
      {tab === 'movements' && <MovementsSection />}
      {tab === 'suppliers' && <SuppliersSection />}
    </div>
  )
}

/* ── Приёмка (receive stock) ───────────────────────────────────────────────── */

function ReceiveSection() {
  const { data: items } = useInventoryItems()
  const { data: suppliers } = useSuppliers()
  const receive = useReceiveStock()

  const [itemId, setItemId] = useState('')
  const [qty, setQty] = useState('')
  const [cost, setCost] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [note, setNote] = useState('')

  const activeItems = (items ?? []).filter((i) => i.isActive)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const q = Number(qty)
    if (!itemId || !Number.isFinite(q) || q <= 0) return
    const c = Number(cost)
    receive.mutate(
      {
        itemId,
        data: {
          quantityMilliunits: unitsToMilli(q),
          unitCostKopecks: cost.trim() && Number.isFinite(c) && c >= 0 ? rubToKopecks(c) : undefined,
          supplierId: supplierId || undefined,
          note: note.trim() || undefined,
        },
      },
      { onSuccess: () => { setQty(''); setCost(''); setNote('') } },
    )
  }

  return (
    <Card asChild variant="flat" padding="sm">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Приёмка материалов</h2>
        {activeItems.length === 0 ? (
          <p className="text-sm text-text-muted">Сначала добавьте материалы во вкладке «Остатки»</p>
        ) : (
          <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
            <Select value={itemId} onValueChange={setItemId}>
              <SelectTrigger aria-label="Материал" className="h-11 min-w-40">
                <SelectValue placeholder="Материал…" />
              </SelectTrigger>
              <SelectContent>
                {activeItems.map((i) => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <input type="number" inputMode="decimal" min="0" step="0.001" aria-label="Количество" placeholder="Кол-во" value={qty} onChange={(e) => setQty(e.target.value)} className="h-11 w-24 rounded-lg border border-border-rest px-2 text-sm" />
            <input type="number" inputMode="decimal" min="0" step="0.01" aria-label="Цена за единицу, ₽" placeholder="Цена/ед, ₽" value={cost} onChange={(e) => setCost(e.target.value)} className="h-11 w-28 rounded-lg border border-border-rest px-2 text-sm" />
            {/* "Без поставщика" is a re-selectable choice, not just a placeholder, so it
                needs a non-empty sentinel — Radix rejects <SelectItem value="">. The
                sentinel is mapped back to '' at the boundary so state stays identical. */}
            <Select value={supplierId || NO_SUPPLIER} onValueChange={(v) => setSupplierId(v === NO_SUPPLIER ? '' : v)}>
              <SelectTrigger aria-label="Поставщик" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_SUPPLIER}>Без поставщика</SelectItem>
                {(suppliers ?? []).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <input type="text" aria-label="Комментарий" placeholder="Комментарий" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border border-border-rest px-2 text-sm" />
            <button type="submit" disabled={receive.isPending || !itemId || !qty} className="inline-flex h-11 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-medium text-white disabled:opacity-50">
              <Plus size={16} /> Принять
            </button>
          </form>
        )}
        <p className="mt-2 text-xs text-text-muted">Приёмка обновляет остаток и пересчитывает среднюю себестоимость (weighted-average).</p>
      </section>
    </Card>
  )
}

/* ── Поставщики (suppliers CRUD) ───────────────────────────────────────────── */

function SuppliersSection() {
  const { data, isLoading } = useSuppliers()
  const create = useCreateSupplier()
  const remove = useDeleteSupplier()

  const [name, setName] = useState('')
  const [contact, setContact] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    create.mutate(
      { name: name.trim(), contact: contact.trim() || undefined },
      { onSuccess: () => { setName(''); setContact('') } },
    )
  }

  return (
    <Card asChild variant="flat" padding="sm">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Поставщики</h2>
        <form onSubmit={submit} className="mb-4 flex flex-wrap items-end gap-2">
          <input type="text" aria-label="Название поставщика" placeholder="Название" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="h-11 min-w-40 rounded-lg border border-border-rest px-2 text-sm" />
          <input type="text" aria-label="Контакт" placeholder="Контакт (тел./e-mail)" value={contact} maxLength={200} onChange={(e) => setContact(e.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border border-border-rest px-2 text-sm" />
          <button type="submit" disabled={create.isPending || !name.trim()} className="inline-flex h-11 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-medium text-white disabled:opacity-50">
            <Plus size={16} /> Добавить
          </button>
        </form>
        {isLoading ? (
          <p className="text-sm text-text-muted">Загрузка…</p>
        ) : !data || data.length === 0 ? (
          <p className="text-sm text-text-muted">Пока нет поставщиков</p>
        ) : (
          <ul className="divide-y divide-border-rest">
            {data.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0">
                  <span className="font-medium text-foreground">{s.name}</span>
                  {s.contact && <span className="ml-2 text-text-muted">{s.contact}</span>}
                </div>
                <button type="button" onClick={() => remove.mutate(s.id)} disabled={remove.isPending} aria-label="Удалить поставщика" className="text-text-muted hover:text-state-error disabled:opacity-50">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  )
}

/* ── Движения остатков (Склад · Движения) ─────────────────────────────────────── */

const MOVEMENT_LABELS: Record<string, string> = {
  RECEIPT: 'Приёмка',
  CONSUMPTION: 'Списание',
  ADJUSTMENT: 'Корректировка',
  SALE: 'Продажа',
}

function MovementsSection() {
  const { data, isLoading, isError } = useInventoryMovements()
  return (
    <Card asChild variant="flat" padding="sm">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Движения остатков</h2>
        {isLoading ? (
          <p className="text-sm text-text-muted">Загрузка…</p>
        ) : isError ? (
          <p className="text-sm text-text-muted">Не удалось загрузить движения</p>
        ) : !data || data.length === 0 ? (
          <p className="text-sm text-text-muted">Пока нет движений по складу</p>
        ) : (
          <ul className="divide-y divide-border-rest">
            {data.map((m) => {
              const up = m.quantityDeltaMilliunits >= 0
              return (
                <li key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-foreground">{m.itemName}</span>
                    <span className="ml-2 text-xs text-text-muted">
                      {MOVEMENT_LABELS[m.type] ?? m.type} · {formatDateTime(m.createdAt)}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                    <span className={cn('font-medium', up ? 'text-state-success' : 'text-state-error')}>
                      {up ? '+' : '−'}{fmtUnits(Math.abs(m.quantityDeltaMilliunits))}
                    </span>
                    <span className="text-text-muted">ост. {fmtUnits(m.balanceAfterMilliunits)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </Card>
  )
}

/* ── Материалы (inventory items CRUD) ──────────────────────────────────────── */

function ItemsSection() {
  const { data, isLoading, isError } = useInventoryItems()
  const items = data ?? []

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<InventoryItem | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<InventoryItem | null>(null)

  const create = useCreateInventoryItem()
  const update = useUpdateInventoryItem()
  const remove = useDeleteInventoryItem()

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ItemForm>({
    resolver: zodResolver(itemSchema),
  })

  function openAdd() {
    setEditing(null)
    reset({ name: '', unit: '', costRub: 0, stockUnits: 0, lowStockUnits: undefined })
    setShowForm(true)
  }

  function openEdit(it: InventoryItem) {
    setEditing(it)
    reset({
      name: it.name,
      unit: it.unit,
      costRub: it.unitCostKopecks / KOPECKS,
      stockUnits: it.stockMilliunits / MILLI,
      lowStockUnits: it.lowStockThresholdMilliunits != null ? it.lowStockThresholdMilliunits / MILLI : undefined,
    })
    setShowForm(true)
  }

  function closeForm() { setShowForm(false); setEditing(null) }

  function onSubmit(d: ItemForm) {
    const payload = {
      name: d.name.trim(),
      unit: d.unit.trim(),
      unitCostKopecks: rubToKopecks(d.costRub),
      stockMilliunits: unitsToMilli(d.stockUnits),
      // Omit (undefined) to clear — matches the generated schema (number | undefined); the backend's
      // updateItem assigns the field unconditionally and the Kotlin DTO default is null, so an omitted
      // field clears the threshold exactly like an explicit null did.
      lowStockThresholdMilliunits: d.lowStockUnits != null ? unitsToMilli(d.lowStockUnits) : undefined,
    }
    if (editing) {
      update.mutate({ id: editing.id, data: payload }, { onSuccess: closeForm })
    } else {
      create.mutate(payload, { onSuccess: closeForm })
    }
  }

  const saving = create.isPending || update.isPending

  return (
    <Card padding="sm" className="sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Материалы</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{items.length} позиций</p>
        </div>
        <button data-testid="master-inventory-add-btn" onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98]">
          <Plus size={16} /> Добавить
        </button>
      </div>

      {showForm && (
        <div data-testid="master-inventory-form" className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">{editing ? 'Редактировать материал' : 'Новый материал'}</h3>
            <button onClick={closeForm} aria-label="Закрыть" className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground hover:bg-surface-tinted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Название" htmlFor="inventory-name" error={errors.name?.message} required className="sm:col-span-2">
                <FormInput id="inventory-name" data-testid="master-inventory-name-input" {...register('name')} placeholder="Лак для ногтей" error={!!errors.name} />
              </Field>
              <Field label="Ед. изм." htmlFor="inventory-unit" error={errors.unit?.message} required hint="мл, шт, г">
                <FormInput id="inventory-unit" data-testid="master-inventory-unit-input" {...register('unit')} placeholder="мл" error={!!errors.unit} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Стоимость за единицу" htmlFor="inventory-cost" error={errors.costRub?.message} required>
                <div className="relative">
                  <FormInput id="inventory-cost" data-testid="master-inventory-cost-input" {...register('costRub', { valueAsNumber: true })} type="number" inputMode="decimal" step="0.01" min={0} placeholder="150" error={!!errors.costRub} className="pr-14" />
                  <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₽</span>
                </div>
              </Field>
              <Field label="Остаток" htmlFor="inventory-stock" error={errors.stockUnits?.message} required>
                <FormInput id="inventory-stock" data-testid="master-inventory-stock-input" {...register('stockUnits', { valueAsNumber: true })} type="number" inputMode="decimal" step="0.001" min={0} placeholder="500" error={!!errors.stockUnits} />
              </Field>
              <Field label="Порог низкого запаса" htmlFor="inventory-lowstock" error={errors.lowStockUnits?.message} hint="Необязательно">
                <FormInput id="inventory-lowstock" data-testid="master-inventory-lowstock-input" {...register('lowStockUnits', { setValueAs: optionalNumber })} type="number" inputMode="decimal" step="0.001" min={0} placeholder="50" />
              </Field>
            </div>
            <div className="flex gap-2 pt-1">
              <button data-testid="master-inventory-save-btn" type="submit" disabled={saving}
                className="flex-1 rounded-full bg-primary py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Сохраняем...' : 'Сохранить'}
              </button>
              <button type="button" onClick={closeForm}
                className="rounded-full border border-border-rest px-5 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted">
                Отмена
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 w-full rounded-2xl motion-shimmer" />)}
        </div>
      ) : isError ? (
        // Most likely a flag-drift 404 (FE on / BE off during a deploy window) or a 5xx —
        // surface it instead of an infinite shimmer.
        <p className="rounded-2xl border border-state-error/20 bg-state-error/5 px-4 py-3 text-sm text-state-error">
          Не удалось загрузить материалы. Обновите страницу.
        </p>
      ) : items.length === 0 ? (
        <EmptyState icon={<Boxes size={24} />} title="Нет материалов"
          description="Добавьте материалы, чтобы видеть себестоимость и маржу по услугам"
          primaryAction={{ label: 'Добавить материал', onClick: openAdd }}
          data-testid="master-inventory-empty" />
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <Card key={it.id} variant="flat" padding="sm" data-testid={`master-inventory-item-${it.id}`}
              className="flex-row items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-display text-sm font-semibold text-foreground truncate">{it.name}</p>
                  {it.lowStock && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-state-warning/10 px-2 py-0.5 text-2xs font-medium text-state-warning">
                      <AlertTriangle className="!w-3 !h-3" /> Мало
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-foreground/50">
                  <span>{fmtRub(it.unitCostKopecks)} ₽ / {it.unit}</span>
                  <span>Остаток: {fmtUnits(it.stockMilliunits)} {it.unit}</span>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button onClick={() => openEdit(it)} aria-label="Редактировать"
                  className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-tinted hover:text-foreground">
                  <Pencil size={16} />
                </button>
                <button onClick={() => setDeleteConfirm(it)} disabled={remove.isPending} aria-label="Удалить"
                  className="flex size-11 items-center justify-center rounded-lg text-state-error transition-colors hover:bg-state-error/10 disabled:opacity-50">
                  <Trash2 size={16} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => { if (!open) setDeleteConfirm(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить материал?</AlertDialogTitle>
            <AlertDialogDescription>
              «{deleteConfirm?.name}» больше не будет списываться. Прошлые записи о расходе сохранятся.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-state-error-solid text-white hover:bg-state-error-solid/90"
              onClick={() => deleteConfirm && remove.mutate(deleteConfirm.id, { onSuccess: () => setDeleteConfirm(null) })}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Удаляем...' : 'Удалить'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

/* ── Состав услуг (per-service BOM) ────────────────────────────────────────── */

function ServicesBomSection() {
  const { data: profile, isLoading } = useQuery({
    // Shared ['master','me'] cache (same key as the rest of the master shell); this view does not
    // own it and relies on the shell's invalidation. 30s staleTime matches the app convention.
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })
  const { data: itemsData } = useInventoryItems()
  const items = itemsData ?? []
  const services = profile?.services ?? []
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <Card padding="sm" className="sm:p-6 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Состав услуг</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Какие материалы и сколько списывается за услугу</p>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-14 w-full rounded-2xl motion-shimmer" />)}
        </div>
      ) : services.length === 0 ? (
        <EmptyState icon={<Scissors size={24} />} title="Нет услуг"
          description="Сначала добавьте услуги, затем задайте их состав"
          primaryAction={{ label: 'Добавить услугу', href: '/master/services' }} />
      ) : (
        <div className="space-y-2">
          {services.map((s) => (
            <div key={s.id} className="rounded-2xl border border-border-rest">
              <button type="button" onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-surface-tinted/40">
                <span className="font-display text-sm font-semibold text-foreground truncate">{s.title}</span>
                <span className="shrink-0 text-xs font-medium text-primary">{expanded === s.id ? 'Свернуть' : 'Состав'}</span>
              </button>
              {expanded === s.id && <ServiceBomEditor service={s} items={items} />}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

type BomLine = { inventoryItemId: string; name: string; unit: string; qty: string }

function ServiceBomEditor({ service, items }: { service: MasterService; items: InventoryItem[] }) {
  const { data: materials, isLoading, isError } = useServiceMaterials(service.id)
  const save = useSetServiceMaterials()
  const [lines, setLines] = useState<BomLine[] | null>(null)
  const [pickId, setPickId] = useState('')
  const [pickQty, setPickQty] = useState('')

  // Hydrate the editable list once the BOM query resolves (component remounts on
  // collapse/expand, so this re-reads fresh server state each open). `lines` is read
  // only through the once-guard, so it is intentionally omitted from the deps.
  useEffect(() => {
    if (materials && lines === null) {
      setLines(materials.map((m) => ({ inventoryItemId: m.inventoryItemId, name: m.name, unit: m.unit, qty: String(m.quantityMilliunits / MILLI) })))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [materials])

  const current = lines ?? []
  // listItems returns active items only (backend filter), so no active-check needed here —
  // just hide items already in this BOM.
  const available = items.filter((i) => !current.some((l) => l.inventoryItemId === i.id))

  function addLine() {
    const it = items.find((i) => i.id === pickId)
    const qty = Number(pickQty)
    if (!it || !Number.isFinite(qty) || qty <= 0) return
    setLines([...current, { inventoryItemId: it.id, name: it.name, unit: it.unit, qty: pickQty }])
    setPickId(''); setPickQty('')
  }

  function removeLine(id: string) { setLines(current.filter((l) => l.inventoryItemId !== id)) }
  function setQty(id: string, qty: string) { setLines(current.map((l) => (l.inventoryItemId === id ? { ...l, qty } : l))) }

  function handleSave() {
    const payload = current.map((l) => ({
      inventoryItemId: l.inventoryItemId,
      quantityMilliunits: unitsToMilli(Number(l.qty)),
    }))
    // Block instead of silently dropping a line the master left empty/zero — an unintended
    // BOM edit is data loss. Removing a material is the explicit trash button, not a blank qty.
    if (payload.some((l) => !Number.isFinite(l.quantityMilliunits) || l.quantityMilliunits <= 0)) {
      toast.error('Укажите количество для каждого материала или удалите строку')
      return
    }
    save.mutate({ serviceId: service.id, materials: payload })
  }

  if (isLoading && lines === null) {
    return <div className="border-t border-border-rest p-4"><div className="h-10 w-full rounded-xl motion-shimmer" /></div>
  }

  // BOM load failed → don't render an empty editor (looks like "no materials"); saving from it would
  // overwrite the real, unseen BOM. Block until a reload succeeds.
  if (isError && lines === null) {
    return (
      <div className="border-t border-border-rest p-4">
        <p className="text-xs text-state-error">Не удалось загрузить состав. Обновите страницу перед изменением — иначе сохранение перезапишет материалы.</p>
      </div>
    )
  }

  return (
    <div className="border-t border-border-rest p-4 space-y-3">
      {current.length === 0 && (
        <p className="text-xs text-foreground/40">Материалы не заданы — себестоимость этой услуги будет нулевой.</p>
      )}

      {current.map((l) => (
        <div key={l.inventoryItemId} className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{l.name}</p>
          </div>
          <div className="relative w-28 shrink-0">
            <FormInput aria-label={`Количество, ${l.name}`} type="number" inputMode="decimal" step="0.001" min={0} value={l.qty}
              onChange={(e) => setQty(l.inventoryItemId, e.target.value)} className="pr-12 h-11" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{l.unit}</span>
          </div>
          <button type="button" onClick={() => removeLine(l.inventoryItemId)} aria-label="Убрать"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-state-error/60 hover:bg-state-error/10 hover:text-state-error">
            <Trash2 size={14} />
          </button>
        </div>
      ))}

      {/* Add a material line */}
      {available.length > 0 ? (
        <div className="flex items-center gap-2 pt-1">
          <div className="flex-1 min-w-0">
            <FormSelect aria-label="Материал" value={pickId} onChange={(e) => setPickId(e.target.value)} placeholder="Выберите материал"
              options={available.map((i) => ({ value: i.id, label: `${i.name} (${i.unit})` }))} className="h-11" />
          </div>
          <div className="w-24 shrink-0">
            <FormInput aria-label="Количество" type="number" inputMode="decimal" step="0.001" min={0} value={pickQty}
              onChange={(e) => setPickQty(e.target.value)} placeholder="кол-во" className="h-11" />
          </div>
          <button type="button" onClick={addLine} disabled={!pickId || !(Number(pickQty) > 0)} aria-label="Добавить материал"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-40">
            <Plus size={16} />
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-xs text-foreground/40">Сначала добавьте материалы выше.</p>
      ) : null}

      <button type="button" onClick={handleSave} disabled={save.isPending}
        className="w-full rounded-full bg-primary py-2 text-sm font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50">
        {save.isPending ? 'Сохраняем...' : 'Сохранить состав'}
      </button>
    </div>
  )
}

'use client'

/* eslint-disable react-hooks/incompatible-library --
 * react-hook-form uses ref patterns the React Compiler can't analyze. Warning
 * reports "Compilation Skipped" for the affected component — expected, not a bug.
 */

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { Plus, Pencil, Trash2, X, Clock, BadgeRussianRuble, Scissors, GripVertical } from 'lucide-react'
import { Field, FormInput, FormTextarea, ToggleRow } from '@/components/master/MasterForm'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useCreateVariant, useUpdateVariant, useDeleteVariant } from '@/hooks/useServiceVariants'
import { cn } from '@/lib/utils'
import { EmptyState } from '@/components/shared/EmptyState'
import { ServiceShareButton } from '@/components/master/ServiceShareButton'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { MasterService, MasterProfile, ServiceCategory } from '@/types/api'
import { CATEGORY_OPTIONS, CategoryIcon, SERVICE_CATEGORY_VALUES, isServiceCategory } from '@/lib/categories'

const schema = z.object({
  title: z.string().min(1, 'Введите название'),
  price: z.number().min(0, 'Цена не может быть отрицательной'),
  durationMinutes: z.number().min(5, 'Минимум 5 минут').max(480, 'Максимум 8 часов'),
  description: z.string().max(500, 'Максимум 500 символов').optional().or(z.literal('')),
  // Категория обязательна (модель Booksy «Service Type»): по ней клиенты находят
  // услугу в каталоге И из неё автоматически выводятся специализации мастера.
  // Кастомное сообщение вместо сырой англ. ошибки «Invalid option: expected one
  // of …». Значение приходит из CategoryDropdown (undefined, не «»), поэтому
  // preprocess не нужен — required enum роняет это сообщение и на undefined.
  category: z.enum(SERVICE_CATEGORY_VALUES, { error: 'Выберите категорию' }),
  autoConfirm: z.boolean().optional(),
  aftercareText: z.string().max(1000, 'Максимум 1000 символов').optional().or(z.literal('')),
  // Интервал перезаписи в ДНЯХ. Необязателен: пусто = «не задан», бэкенд не
  // подставляет догадку. Нужен ретеншн-движку как запасной вариант для клиентов
  // без собственной истории визитов (первый визит).
  // Пустой input нормализуется в undefined через setValueAs при register (не
  // valueAsNumber, который на пустой строке даёт NaN и роняет валидацию).
  rebookIntervalDays: z.number().int().min(1, 'Минимум 1 день').max(365, 'Максимум 365 дней').optional(),
})

type FormData = z.infer<typeof schema>

export default function MasterServicesPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<MasterService | null>(null)
  const [showForm, setShowForm] = useState(false)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  function openAdd() {
    setEditing(null)
    reset({ title: '', price: 0, durationMinutes: 60, description: '', category: undefined, autoConfirm: false, aftercareText: '', rebookIntervalDays: undefined })
    setShowForm(true)
  }

  function openEdit(s: MasterService) {
    setEditing(s)
    reset({ title: s.title, price: s.price, durationMinutes: s.durationMinutes, description: s.description ?? '', category: isServiceCategory(s.category) ? s.category : undefined, autoConfirm: s.autoConfirm, aftercareText: s.aftercareText ?? '', rebookIntervalDays: s.rebookIntervalDays ?? undefined })
    setShowForm(true)
  }

  function closeForm() { setShowForm(false); setEditing(null) }

  const save = useMutation({
    mutationFn: (data: FormData) => {
      const payload = { ...data, description: data.description?.trim() || undefined, category: data.category || undefined, aftercareText: data.aftercareText?.trim() || undefined, rebookIntervalDays: data.rebookIntervalDays ?? undefined }
      return editing ? mastersApi.updateService(editing.id, payload) : mastersApi.addService(payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success(editing ? 'Услуга обновлена' : 'Услуга добавлена'); closeForm() },
    onError: (err) => handleMutationError(err),
  })

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; message: string } | null>(null)
  // The initial (non-force) soft-delete fires outside the `remove` mutation, so track its in-flight
  // id here to disable that card's trash button → no double-click sending two DELETEs.
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const remove = useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) => mastersApi.deleteService(id, force),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Услуга скрыта'); setDeleteConfirm(null) },
    onError: (err) => handleMutationError(err),
  })

  function handleDelete(id: string) {
    if (deletingId) return
    setDeletingId(id)
    mastersApi.deleteService(id, false).then(() => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Услуга скрыта')
    }).catch((err) => {
      if (err?.response?.status === 409) {
        const msg = err?.response?.data?.message ?? err?.response?.data?.error ?? 'Есть предстоящие записи'
        setDeleteConfirm({ id, message: msg })
      } else { toast.error('Ошибка') }
    }).finally(() => setDeletingId(null))
  }

  const reorder = useMutation({
    mutationFn: (ids: string[]) => mastersApi.reorderServices(ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ['master', 'me'] })
      const prev = qc.getQueryData<MasterProfile>(['master', 'me'])
      qc.setQueryData<MasterProfile | undefined>(['master', 'me'], (old) => {
        if (!old?.services) return old
        const map = new Map(old.services.map((s) => [s.id, s]))
        // A concurrent delete can drop an id from the cache between drag-start and drop —
        // bail rather than crash on `map.get(id)!` (mirrors the portfolio reorder guard).
        if (!ids.every((id) => map.has(id))) return old
        return { ...old, services: ids.map((id, i) => ({ ...map.get(id)!, sortOrder: i })) }
      })
      return { prev }
    },
    onError: (_err: unknown, _ids: string[], ctx: { prev?: MasterProfile } | undefined) => {
      if (ctx?.prev) qc.setQueryData(['master', 'me'], ctx.prev); toast.error('Ошибка сортировки')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['master', 'me'] }),
  })

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = services.findIndex(s => s.id === active.id)
    const newIndex = services.findIndex(s => s.id === over.id)
    reorder.mutate(arrayMove(services, oldIndex, newIndex).map(s => s.id))
  }

  const services = profile?.services ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Услуги"
        description={`${services.length} услуг`}
        actions={
          <button data-testid="master-services-add-btn" onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98]">
            <Plus size={16} /> Добавить
          </button>
        }
      />

      {/* Form */}
      {showForm && (
        <Card data-testid="master-services-form" variant="flat" padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-foreground">{editing ? 'Редактировать услугу' : 'Новая услуга'}</h2>
            <button onClick={closeForm} aria-label="Закрыть" className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground hover:bg-surface-tinted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-4">
            <Field label="Название" error={errors.title?.message} required>
              <FormInput data-testid="master-services-title-input" {...register('title')} placeholder="Стрижка" error={!!errors.title} />
            </Field>
            <Field label="Категория" error={errors.category?.message} required hint="Помогает клиентам найти вас в каталоге">
              <CategoryDropdown value={watch('category') as ServiceCategory | undefined} onChange={(v) => {
                setValue('category', v as FormData['category'], { shouldValidate: true })
              }} />
            </Field>
            <Field label="Описание" error={errors.description?.message}>
              <FormTextarea data-testid="master-services-description-input" {...register('description')} placeholder="Подробнее об услуге" rows={2} maxLength={500} />
              <p className="text-xs text-muted-foreground text-right">{(watch('description') ?? '').length}/500</p>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Цена" error={errors.price?.message} required>
                <div className="relative">
                  <FormInput data-testid="master-services-price-input" {...register('price', { valueAsNumber: true })} type="number" inputMode="numeric" digitsOnly min={0} placeholder="1500" error={!!errors.price} className="pr-14" />
                  <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₽</span>
                </div>
              </Field>
              <Field label="Длительность" error={errors.durationMinutes?.message} required>
                <div className="relative">
                  <FormInput data-testid="master-services-duration-input" {...register('durationMinutes', { valueAsNumber: true })} type="number" inputMode="numeric" digitsOnly min={5} placeholder="60" error={!!errors.durationMinutes} className="pr-16" />
                  <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">мин</span>
                </div>
              </Field>
            </div>
            <ToggleRow label="Автоподтверждение" description="Записи будут подтверждены автоматически" checked={!!watch('autoConfirm')} onChange={(v) => setValue('autoConfirm', v, { shouldValidate: true })} />
            <Field label="Рекомендации после визита" error={errors.aftercareText?.message} hint="Клиент получит сообщение через 30 мин после завершения">
              <FormTextarea {...register('aftercareText')} placeholder="Инструкции для клиента после визита" rows={3} maxLength={1000} />
              <p className="text-xs text-muted-foreground text-right">{(watch('aftercareText') ?? '').length}/1000</p>
            </Field>
            <Field label="Интервал перезаписи" error={errors.rebookIntervalDays?.message}
              hint="Через сколько дней клиенту обычно пора повторить. Необязательно — напомним и новичкам после первого визита">
              <div className="relative">
                <FormInput data-testid="master-services-rebook-interval-input" {...register('rebookIntervalDays', { setValueAs: (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)) })}
                  type="number" inputMode="numeric" digitsOnly min={1} max={365} placeholder="напр. 21"
                  error={!!errors.rebookIntervalDays} className="pr-16" />
                <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">дн.</span>
              </div>
            </Field>
            {/* Variants — only for existing services. Derive from the live cache, not the `editing`
                snapshot taken at open-time, so create/update/delete reflect immediately. */}
            {editing && (
              <VariantsSection serviceId={editing.id} variants={profile?.services.find((s) => s.id === editing.id)?.variants ?? []} />
            )}

            <div className="flex gap-2 pt-1">
              <button data-testid="master-services-save-btn" type="submit" disabled={save.isPending}
                className="flex-1 rounded-full bg-primary py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50">
                {save.isPending ? 'Сохраняем...' : 'Сохранить'}
              </button>
              <button type="button" onClick={closeForm}
                className="rounded-full border border-border-rest px-5 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted">
                Отмена
              </button>
            </div>
          </form>
        </Card>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 w-full rounded-2xl motion-shimmer" />)}
        </div>
      ) : services.length === 0 ? (
        <EmptyState icon={<Scissors size={24} />} title="Нет услуг"
          description="Добавьте первую услугу, чтобы клиенты могли записываться"
          primaryAction={{ label: 'Добавить услугу', onClick: openAdd }}
          page="master_services" data-testid="master-services-empty" />
      ) : (
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={services.map(s => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {services.map((s) => (
                <SortableServiceCard key={s.id} s={s} slug={profile?.slug} onEdit={openEdit} onDelete={handleDelete} isDeleting={deletingId === s.id || (remove.isPending && remove.variables?.id === s.id)} showHandle={!showForm} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => { if (!open) setDeleteConfirm(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить услугу?</AlertDialogTitle>
            <AlertDialogDescription>{deleteConfirm?.message} Все предстоящие записи будут отменены.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-state-error-solid text-white hover:bg-state-error-solid/90"
              onClick={() => deleteConfirm && remove.mutate({ id: deleteConfirm.id, force: true })}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Удаляем...' : 'Удалить и отменить записи'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function SortableServiceCard({ s, slug, onEdit, onDelete, isDeleting, showHandle }: {
  s: MasterService; slug?: string | null; onEdit: (s: MasterService) => void; onDelete: (id: string) => void; isDeleting: boolean; showHandle: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: s.id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  return (
    <Card ref={setNodeRef} style={style} data-testid={`master-service-${s.id}`}
      variant="flat" padding="sm" className="flex-row items-center gap-3">
      {showHandle && (
        <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground hover:text-foreground" aria-label="Перетащить">
          <GripVertical size={16} />
        </button>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p data-testid="master-service-title" className="font-display text-sm font-semibold text-foreground truncate">{s.title}</p>
          {isServiceCategory(s.category) && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface-tinted px-2 py-0.5 text-2xs font-medium text-foreground/60">
              <CategoryIcon category={s.category} className="!w-3 !h-3" />
              {CATEGORY_OPTIONS.find(c => c.value === s.category)?.label}
            </span>
          )}
        </div>
        {s.description && <p className="mt-0.5 text-xs text-foreground/50 line-clamp-2">{s.description}</p>}
        <div className="mt-1 flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs text-foreground/50"><Clock size={11} /> {s.durationMinutes} мин</span>
          {s.price > 0 && <span className="flex items-center gap-1 text-sm font-semibold text-primary"><BadgeRussianRuble size={12} /> {s.price} ₽</span>}
        </div>
      </div>
      <div className="flex gap-1 shrink-0">
        <ServiceShareButton slug={slug} serviceId={s.id} serviceTitle={s.title} />
        <button onClick={() => onEdit(s)} aria-label="Редактировать"
          className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-tinted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <Pencil size={16} />
        </button>
        <button onClick={() => onDelete(s.id)} disabled={isDeleting} aria-label="Удалить"
          className="flex size-11 items-center justify-center rounded-lg text-state-error transition-colors hover:bg-state-error/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-error disabled:opacity-50">
          <Trash2 size={16} />
        </button>
      </div>
    </Card>
  )
}

/* ── Category dropdown ───────────────────────────────────────────── */

function CategoryDropdown({ value, onChange }: { value?: ServiceCategory; onChange: (v: ServiceCategory | undefined) => void }) {
  const [open, setOpen] = useState(false)
  const selected = CATEGORY_OPTIONS.find(c => c.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-11 w-full items-center gap-2.5 rounded-xl border bg-surface-base px-3 text-sm transition-colors',
            'hover:border-border-focus',
            open ? 'border-primary ring-2 ring-primary/10' : 'border-border-rest',
          )}
        >
          {selected ? (
            <>
              <CategoryIcon category={selected.value} className="shrink-0 text-primary" />
              <span className="flex-1 text-left font-medium text-foreground">{selected.label}</span>
            </>
          ) : (
            <span className="flex-1 text-left text-foreground/40">Выберите категорию</span>
          )}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn('shrink-0 text-foreground/30 transition-transform', open && 'rotate-180')}>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={4} className="w-[var(--radix-popover-trigger-width)] rounded-xl border border-border-rest p-1 shadow-lg">
        {CATEGORY_OPTIONS.map(c => (
          <button
            key={c.value}
            type="button"
            onClick={() => { onChange(c.value); setOpen(false) }}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
              value === c.value
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-foreground hover:bg-surface-tinted',
            )}
          >
            <CategoryIcon category={c.value} className={value === c.value ? 'text-primary' : 'text-foreground/40'} />
            {c.label}
          </button>
        ))}
        {value && (
          <button
            type="button"
            onClick={() => { onChange(undefined); setOpen(false) }}
            className="flex w-full items-center justify-center rounded-lg px-3 py-2 text-xs text-foreground/40 transition-colors hover:text-foreground/60"
          >
            Сбросить
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

/* ── Variants Section ────────────────────────────────────────────── */

function VariantsSection({ serviceId, variants }: { serviceId: string; variants: Array<{ id: string; name: string; price: number; durationMinutes: number }> }) {
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [duration, setDuration] = useState('')

  const create = useCreateVariant()
  const update = useUpdateVariant()
  const del = useDeleteVariant()

  function startAdd() {
    setAdding(true); setEditingId(null); setName(''); setPrice(''); setDuration('')
  }
  function startEdit(v: typeof variants[0]) {
    setEditingId(v.id); setAdding(false); setName(v.name); setPrice(String(v.price)); setDuration(String(v.durationMinutes))
  }
  function cancel() { setAdding(false); setEditingId(null) }

  function handleSave() {
    if (!name.trim()) { toast.error('Введите название варианта'); return }
    if (!(Number(price) > 0)) { toast.error('Укажите цену варианта'); return }
    if (!(Number(duration) >= 5)) { toast.error('Длительность — минимум 5 минут'); return }
    const data = { name: name.trim(), price: Number(price), durationMinutes: Number(duration) }
    if (editingId) {
      update.mutate({ serviceId, variantId: editingId, data }, { onSuccess: cancel })
    } else {
      create.mutate({ serviceId, data }, { onSuccess: cancel })
    }
  }

  return (
    <div className="border-t border-border-rest pt-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">Варианты</p>
        {!adding && !editingId && (
          <button type="button" onClick={startAdd} className="text-xs font-medium text-primary hover:underline">
            + Добавить
          </button>
        )}
      </div>

      {variants.length === 0 && !adding && (
        <p className="text-xs text-foreground/40">Варианты позволяют предложить разные опции (например: Классический / VIP)</p>
      )}

      {/* List */}
      {variants.map(v => (
        <div key={v.id} className={cn('flex items-center justify-between rounded-xl border border-border-rest px-3 py-2.5', editingId === v.id && 'hidden')}>
          <div>
            <p className="text-sm font-medium text-foreground">{v.name}</p>
            <p className="text-xs text-foreground/50">{v.price} ₽ · {v.durationMinutes} мин</p>
          </div>
          <div className="flex gap-1">
            <button type="button" onClick={() => startEdit(v)} aria-label="Редактировать вариант" className="flex size-11 items-center justify-center rounded-lg text-foreground/40 hover:bg-surface-tinted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <Pencil size={14} />
            </button>
            <button type="button" onClick={() => del.mutate({ serviceId, variantId: v.id })} disabled={del.isPending} aria-label="Удалить вариант"
              className="flex size-11 items-center justify-center rounded-lg text-state-error/50 hover:bg-state-error/10 hover:text-state-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-error">
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}

      {/* Add/Edit form */}
      {(adding || editingId) && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2">
          <FormInput value={name} onChange={e => setName(e.target.value)} placeholder="Название варианта" />
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <FormInput type="number" digitsOnly value={price} onChange={e => setPrice(e.target.value)} placeholder="1500" min={1} className="pr-12" />
              <span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₽</span>
            </div>
            <div className="relative">
              <FormInput type="number" digitsOnly value={duration} onChange={e => setDuration(e.target.value)} placeholder="60" min={5} className="pr-14" />
              <span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">мин</span>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleSave} disabled={create.isPending || update.isPending}
              className="flex-1 rounded-lg bg-primary py-2 text-sm font-bold text-white disabled:opacity-50">
              {editingId ? 'Сохранить' : 'Добавить'}
            </button>
            <button type="button" onClick={cancel} className="rounded-lg border border-border-rest px-4 py-2 text-sm text-foreground/60">
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

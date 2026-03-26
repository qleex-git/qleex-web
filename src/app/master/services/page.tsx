'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { Plus, Pencil, Trash2, X, Clock, BadgeRussianRuble, Scissors, GripVertical } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { MasterService, MasterProfile } from '@/types/api'

const schema = z.object({
  title: z.string().min(1, 'Введите название'),
  price: z.number().min(0, 'Цена не может быть отрицательной'),
  durationMinutes: z.number().min(5, 'Минимум 5 минут').max(480, 'Максимум 8 часов'),
  description: z.string().max(500, 'Максимум 500 символов').optional().or(z.literal('')),
  autoConfirm: z.boolean().optional(),
  aftercareText: z.string().max(1000, 'Максимум 1000 символов').optional().or(z.literal('')),
})

type FormData = z.infer<typeof schema>

export default function MasterServicesPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<MasterService | null>(null)
  const [showForm, setShowForm] = useState(false)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
  })

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  function openAdd() {
    setEditing(null)
    reset({ title: '', price: 0, durationMinutes: 60, description: '', autoConfirm: false, aftercareText: '' })
    setShowForm(true)
  }

  function openEdit(s: MasterService) {
    setEditing(s)
    reset({ title: s.title, price: s.price, durationMinutes: s.durationMinutes, description: s.description ?? '', autoConfirm: s.autoConfirm, aftercareText: s.aftercareText ?? '' })
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditing(null)
  }

  const save = useMutation({
    mutationFn: (data: FormData) => {
      const payload = {
        ...data,
        description: data.description?.trim() || undefined,
        aftercareText: data.aftercareText?.trim() || undefined,
      }
      return editing
        ? mastersApi.updateService(editing.id, payload)
        : mastersApi.addService(payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success(editing ? 'Услуга обновлена' : 'Услуга добавлена')
      closeForm()
    },
    onError: (err) => handleMutationError(err),
  })

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; message: string } | null>(null)

  const remove = useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) => mastersApi.deleteService(id, force),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Услуга скрыта')
      setDeleteConfirm(null)
    },
    onError: (err) => handleMutationError(err),
  })

  function handleDelete(id: string) {
    mastersApi.deleteService(id, false).then(() => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Услуга скрыта')
    }).catch((err) => {
      if (err?.response?.status === 409) {
        const msg = err?.response?.data?.message ?? err?.response?.data?.error ?? 'Есть предстоящие записи'
        setDeleteConfirm({ id, message: msg })
      } else {
        toast.error('Ошибка')
      }
    })
  }

  const reorder = useMutation({
    mutationFn: (ids: string[]) => mastersApi.reorderServices(ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ['master', 'me'] })
      const prev = qc.getQueryData<MasterProfile>(['master', 'me'])
      qc.setQueryData<MasterProfile | undefined>(['master', 'me'], (old) => {
        if (!old?.services) return old
        const map = new Map(old.services.map((s) => [s.id, s]))
        return { ...old, services: ids.map((id, i) => ({ ...map.get(id)!, sortOrder: i })) }
      })
      return { prev }
    },
    onError: (_err: unknown, _ids: string[], ctx: { prev?: MasterProfile } | undefined) => {
      if (ctx?.prev) qc.setQueryData(['master', 'me'], ctx.prev)
      toast.error('Ошибка сортировки')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['master', 'me'] }),
  })

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = services.findIndex(s => s.id === active.id)
    const newIndex = services.findIndex(s => s.id === over.id)
    const reordered = arrayMove(services, oldIndex, newIndex)
    reorder.mutate(reordered.map(s => s.id))
  }

  const services = profile?.services ?? []

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader
        title="Услуги"
        description={`${services.length} услуг`}
        actions={
          <Button data-testid="master-services-add-btn" onClick={openAdd} className="rounded-xl gap-1.5">
            <Plus size={16} /> Добавить
          </Button>
        }
      />

      {/* Form */}
      {showForm && (
        <div data-testid="master-services-form" className="rounded-2xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{editing ? 'Редактировать услугу' : 'Новая услуга'}</h2>
            <button onClick={closeForm} aria-label="Закрыть" className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-[--duration-micro]">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-3">
            <Field label="Название" error={errors.title?.message}>
              <Input data-testid="master-services-title-input" {...register('title')} placeholder="Стрижка" className="rounded-xl" />
            </Field>
            <Field label="Описание" error={errors.description?.message}>
              <Textarea
                data-testid="master-services-description-input"
                {...register('description')}
                placeholder="Подробнее об услуге"
                rows={2}
                maxLength={500}
                className="rounded-xl resize-none"
              />
              {/* eslint-disable-next-line react-hooks/incompatible-library */}
              <p className="text-xs text-muted-foreground text-right">{(watch('description') ?? '').length}/500</p>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Цена (₽)" error={errors.price?.message}>
                <Input data-testid="master-services-price-input" {...register('price', { valueAsNumber: true })} type="number" inputMode="numeric" min={0} placeholder="1500" className="rounded-xl" />
              </Field>
              <Field label="Длительность (мин)" error={errors.durationMinutes?.message}>
                <Input data-testid="master-services-duration-input" {...register('durationMinutes', { valueAsNumber: true })} type="number" inputMode="numeric" min={5} placeholder="60" className="rounded-xl" />
              </Field>
            </div>
            <label className="flex items-center gap-2 px-1">
              <input type="checkbox" {...register('autoConfirm')} className="h-4 w-4 rounded border-muted-foreground/30" />
              <span className="text-sm text-muted-foreground">Автоподтверждение записей на эту услугу</span>
            </label>
            <Field label="Рекомендации после визита" error={errors.aftercareText?.message}>
              <Textarea
                {...register('aftercareText')}
                placeholder="Инструкции для клиента после завершения визита"
                rows={3}
                maxLength={1000}
                className="rounded-xl resize-none"
              />
              <p className="text-xs text-muted-foreground text-right">{(watch('aftercareText') ?? '').length}/1000</p>
            </Field>
            <p className="text-xs text-muted-foreground -mt-2">Клиент получит это сообщение через 30 мин после завершения записи</p>
            <div className="flex gap-2 pt-1">
              <Button data-testid="master-services-save-btn" type="submit" className="flex-1 rounded-xl" disabled={save.isPending}>
                {save.isPending ? 'Сохраняем...' : 'Сохранить'}
              </Button>
              <Button type="button" variant="outline" className="rounded-xl" onClick={closeForm}>
                Отмена
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)}
        </div>
      ) : services.length === 0 ? (
        <EmptyState
          icon={<Scissors size={24} />}
          title="Нет услуг"
          description="Добавьте первую услугу, чтобы клиенты могли записываться"
          page="master_services"
          data-testid="master-services-empty"
        />
      ) : (
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={services.map(s => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {services.map((s) => (
                <SortableServiceCard key={s.id} s={s} onEdit={openEdit} onDelete={handleDelete} isDeleting={remove.isPending} showHandle={!showForm} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => { if (!open) setDeleteConfirm(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить услугу?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteConfirm?.message} Все предстоящие записи будут отменены, клиенты получат уведомление.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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

function SortableServiceCard({ s, onEdit, onDelete, isDeleting, showHandle }: {
  s: MasterService; onEdit: (s: MasterService) => void; onDelete: (id: string) => void; isDeleting: boolean; showHandle: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: s.id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  return (
    <div ref={setNodeRef} style={style} data-testid={`master-service-${s.id}`} className="rounded-2xl border bg-card p-4 flex items-center gap-3">
      {showHandle && (
        <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground hover:text-foreground" aria-label="Перетащить">
          <GripVertical size={16} />
        </button>
      )}
      <div className="flex-1 min-w-0">
        <p data-testid="master-service-title" className="font-medium truncate">{s.title}</p>
        {s.description && (
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{s.description}</p>
        )}
        <div className="flex items-center gap-3 mt-1">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock size={11} /> {s.durationMinutes} мин
          </span>
          {s.price > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <BadgeRussianRuble size={11} /> {s.price} ₽
            </span>
          )}
        </div>
      </div>
      <div className="flex gap-1 shrink-0">
        <Button size="icon" variant="ghost" className="size-11 rounded-lg" aria-label="Редактировать" onClick={() => onEdit(s)}>
          <Pencil size={14} />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="size-11 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10"
          aria-label="Удалить"
          onClick={() => onDelete(s.id)}
          disabled={isDeleting}
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

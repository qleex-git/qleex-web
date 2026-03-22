'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { mastersApi } from '@/lib/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { Plus, Pencil, Trash2, X, Clock, BadgeRussianRuble, Scissors } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import type { MasterService } from '@/types/api'

const schema = z.object({
  title: z.string().min(1, 'Введите название'),
  price: z.number().min(0, 'Цена не может быть отрицательной'),
  durationMinutes: z.number().min(5, 'Минимум 5 минут').max(480, 'Максимум 8 часов'),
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

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  function openAdd() {
    setEditing(null)
    reset({ title: '', price: 0, durationMinutes: 60 })
    setShowForm(true)
  }

  function openEdit(s: MasterService) {
    setEditing(s)
    reset({ title: s.title, price: s.price, durationMinutes: s.durationMinutes })
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditing(null)
  }

  const save = useMutation({
    mutationFn: (data: FormData) =>
      editing
        ? mastersApi.updateService(editing.id, data)
        : mastersApi.addService(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success(editing ? 'Услуга обновлена' : 'Услуга добавлена')
      closeForm()
    },
    onError: () => toast.error('Ошибка сохранения'),
  })

  const remove = useMutation({
    mutationFn: (id: string) => mastersApi.deleteService(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Услуга скрыта')
    },
    onError: () => toast.error('Ошибка'),
  })

  const services = profile?.services ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 data-testid="master-services-heading" className="text-2xl font-bold">Услуги</h1>
          <p className="text-sm text-muted-foreground mt-1">{services.length} услуг</p>
        </div>
        <Button data-testid="master-services-add-btn" onClick={openAdd} className="rounded-xl gap-1.5">
          <Plus size={16} /> Добавить
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <div data-testid="master-services-form" className="rounded-2xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{editing ? 'Редактировать услугу' : 'Новая услуга'}</h2>
            <button onClick={closeForm} aria-label="Закрыть" className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-3">
            <Field label="Название" error={errors.title?.message}>
              <Input data-testid="master-services-title-input" {...register('title')} placeholder="Стрижка" className="rounded-xl" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Цена (₽)" error={errors.price?.message}>
                <Input data-testid="master-services-price-input" {...register('price', { valueAsNumber: true })} type="number" min={0} placeholder="1500" className="rounded-xl" />
              </Field>
              <Field label="Длительность (мин)" error={errors.durationMinutes?.message}>
                <Input data-testid="master-services-duration-input" {...register('durationMinutes', { valueAsNumber: true })} type="number" min={5} placeholder="60" className="rounded-xl" />
              </Field>
            </div>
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
        <div className="space-y-2">
          {services.map((s) => (
            <div key={s.id} data-testid={`master-service-${s.id}`} className="rounded-2xl border bg-card p-4 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p data-testid="master-service-title" className="font-medium truncate">{s.title}</p>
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
                <Button size="icon" variant="ghost" className="size-11 rounded-lg" aria-label="Редактировать" onClick={() => openEdit(s)}>
                  <Pencil size={14} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-11 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10"
                  aria-label="Удалить"
                  onClick={() => remove.mutate(s.id)}
                  disabled={remove.isPending}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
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

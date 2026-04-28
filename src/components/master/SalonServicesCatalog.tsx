'use client'

import { useState, useEffect } from 'react'
import { Plus, Pencil, Trash2, Clock, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section, Field, FormInput } from '@/components/master/MasterForm'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useSalonServices, useCreateSalonService, useUpdateSalonService, useDeleteSalonService } from '@/hooks/useSalonServices'

import type { SalonServiceData } from '@/lib/api'

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'HAIR', label: 'Волосы' },
  { value: 'NAILS', label: 'Ногти' },
  { value: 'BROWS_LASHES', label: 'Брови и ресницы' },
  { value: 'MASSAGE', label: 'Массаж' },
  { value: 'SKINCARE', label: 'Уход за кожей' },
  { value: 'MAKEUP', label: 'Макияж' },
  { value: 'HAIR_REMOVAL', label: 'Депиляция' },
  { value: 'OTHER', label: 'Другое' },
]

export function SalonServicesCatalog() {
  const { data: services = [], isLoading } = useSalonServices()
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<SalonServiceData | null>(null)

  function handleAdd() {
    setEditing(null)
    setEditOpen(true)
  }

  function handleEdit(svc: SalonServiceData) {
    setEditing(svc)
    setEditOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    )
  }

  const active = services.filter(s => s.active)
  const inactive = services.filter(s => !s.active)

  return (
    <div className="space-y-4">
      <Section
        title="Каталог услуг"
        description="Единый каталог для всего салона. Назначайте услуги мастерам с возможностью переопределения цены."
      >
        {active.length === 0 && (
          <p className="text-[13px] text-muted-foreground py-4 text-center">
            Добавьте первую услугу в каталог салона
          </p>
        )}

        <div className="space-y-2">
          {active.map((svc) => (
            <ServiceCard key={svc.id} service={svc} onEdit={() => handleEdit(svc)} />
          ))}
        </div>

        <button
          onClick={handleAdd}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-rest py-3 text-[13px] font-medium text-muted-foreground hover:border-primary/30 hover:text-foreground transition-colors mt-2"
        >
          <Plus size={15} /> Добавить услугу
        </button>
      </Section>

      {inactive.length > 0 && (
        <Section title="Архив" description="Деактивированные услуги">
          <div className="space-y-2 opacity-60">
            {inactive.map((svc) => (
              <ServiceCard key={svc.id} service={svc} onEdit={() => handleEdit(svc)} />
            ))}
          </div>
        </Section>
      )}

      <ServiceFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        service={editing}
      />
    </div>
  )
}

/* ── Service card ──────────────────────────────────────────────────── */

function ServiceCard({ service, onEdit }: { service: SalonServiceData; onEdit: () => void }) {
  const category = CATEGORIES.find(c => c.value === service.category)

  return (
    <div className="rounded-xl border border-border-rest bg-white px-4 py-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[14px] font-semibold text-foreground truncate">{service.title}</p>
          {category && (
            <span className="rounded-md bg-surface-tinted px-2 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
              {category.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1 text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground">{service.price.toLocaleString('ru-RU')} ₽</span>
          <span className="flex items-center gap-1"><Clock size={11} />{service.durationMinutes} мин</span>
          {service.autoConfirm && <span className="text-emerald-600">Автоподтв.</span>}
        </div>
      </div>
      <button
        onClick={onEdit}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-tinted hover:text-foreground transition-colors"
        aria-label="Редактировать"
      >
        <Pencil size={14} />
      </button>
    </div>
  )
}

/* ── Service form sheet ────────────────────────────────────────────── */

function ServiceFormSheet({
  open,
  onOpenChange,
  service,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  service: SalonServiceData | null
}) {
  const isEdit = service != null
  const create = useCreateSalonService()
  const update = useUpdateSalonService()
  const remove = useDeleteSalonService()

  const [title, setTitle] = useState('')
  const [price, setPrice] = useState(0)
  const [duration, setDuration] = useState(60)
  const [category, setCategory] = useState<string>('')
  const [description, setDescription] = useState('')
  const [autoConfirm, setAutoConfirm] = useState(false)

  // Sync form state when sheet opens
  /* eslint-disable react-hooks/set-state-in-effect -- sheet-open form hydration from server or defaults */
  useEffect(() => {
    if (!open) return
    if (service) {
      setTitle(service.title)
      setPrice(service.price)
      setDuration(service.durationMinutes)
      setCategory(service.category ?? '')
      setDescription(service.description ?? '')
      setAutoConfirm(service.autoConfirm)
    } else {
      setTitle('')
      setPrice(0)
      setDuration(60)
      setCategory('')
      setDescription('')
      setAutoConfirm(false)
    }
  }, [open, service])
  /* eslint-enable react-hooks/set-state-in-effect */

  const canSave = title.trim().length > 0 && price > 0 && duration >= 5
  const isPending = create.isPending || update.isPending

  function handleSave() {
    if (!canSave) return
    const data = {
      title: title.trim(),
      price,
      durationMinutes: duration,
      category: category || undefined,
      description: description.trim() || undefined,
      autoConfirm,
    }
    if (isEdit) {
      update.mutate({ id: service.id, ...data }, { onSuccess: () => onOpenChange(false) })
    } else {
      create.mutate(data, { onSuccess: () => onOpenChange(false) })
    }
  }

  function handleDelete() {
    if (!service) return
    remove.mutate(service.id, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Редактировать услугу' : 'Новая услуга'}
      context="salon-service-form"
    >
      <div className="space-y-4 px-1">
        <Field label="Название" required>
          <FormInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Маникюр" maxLength={200} />
        </Field>

        <div className="flex gap-3">
          <Field label="Цена (₽)" required className="flex-1">
            <FormInput type="number" min={0} value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} placeholder="1500" />
          </Field>
          <Field label="Длит. (мин)" required className="flex-1">
            <FormInput type="number" min={5} step={5} value={duration || ''} onChange={(e) => setDuration(Number(e.target.value))} placeholder="60" />
          </Field>
        </div>

        <Field label="Категория" htmlFor="salon-service-category">
          <select
            id="salon-service-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-border-rest bg-transparent px-3 py-2.5 text-sm"
          >
            <option value="">Без категории</option>
            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>

        <Field label="Описание" htmlFor="salon-service-description">
          <textarea
            id="salon-service-description"
            aria-label="Описание услуги"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Описание услуги..."
            rows={3}
            maxLength={1000}
            className="w-full rounded-xl border border-border-rest bg-transparent px-3 py-2.5 text-sm resize-none"
          />
        </Field>

        <label htmlFor="salon-service-autoconfirm" className="flex items-center gap-2 cursor-pointer">
          <input id="salon-service-autoconfirm" aria-label="Автоподтверждение записи" type="checkbox" checked={autoConfirm} onChange={(e) => setAutoConfirm(e.target.checked)} className="rounded" />
          <span className="text-[13px] text-foreground">Автоподтверждение записи</span>
        </label>

        <Button className="w-full rounded-xl h-11 font-semibold" onClick={handleSave} disabled={!canSave || isPending}>
          {isPending ? 'Сохраняем...' : isEdit ? 'Сохранить' : 'Добавить'}
        </Button>

        {isEdit && (
          <button
            onClick={handleDelete}
            disabled={remove.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-medium text-red-500 hover:bg-red-50 transition-colors"
          >
            <Trash2 size={14} />
            {remove.isPending ? 'Удаляем...' : 'Деактивировать услугу'}
          </button>
        )}
      </div>
    </ResponsiveSheet>
  )
}

'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useMasterPackages, useCreatePackage, useUpdatePackage, useDeletePackage } from '@/hooks/useMasterPackages'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section, Field, FormInput, FormTextarea } from '@/components/master/MasterForm'
import { EmptyState } from '@/components/shared/EmptyState'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Package, Plus, Pencil, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { ServicePackage } from '@/types/api'

export default function PackagesPage() {
  const { data: packages, isLoading } = useMasterPackages()
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
  })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<ServicePackage | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [sessions, setSessions] = useState('5')
  const [price, setPrice] = useState('')
  const [validDays, setValidDays] = useState('90')

  const create = useCreatePackage()
  const update = useUpdatePackage()
  const del = useDeletePackage()

  const services = profile?.services?.filter(s => s.active) ?? []

  function openAdd() {
    setEditing(null)
    setName(''); setDescription(''); setServiceId(services[0]?.id ?? ''); setSessions('5'); setPrice(''); setValidDays('90')
    setShowForm(true)
  }

  function openEdit(pkg: ServicePackage) {
    setEditing(pkg)
    setName(pkg.name); setDescription(pkg.description ?? ''); setServiceId(pkg.serviceId); setSessions(String(pkg.sessionsTotal)); setPrice(String(pkg.price)); setValidDays(String(pkg.validDays))
    setShowForm(true)
  }

  function closeForm() { setShowForm(false); setEditing(null) }

  function handleSave() {
    const data = {
      serviceId,
      name: name.trim(),
      description: description.trim() || undefined,
      sessionsTotal: Number(sessions),
      price: Number(price),
      validDays: Number(validDays),
    }
    if (!data.name || !data.serviceId || !data.price) {
      toast.error('Заполните все обязательные поля: название, услуга и цена')
      return
    }
    // Empty fields become NaN via Number(''); the backend requires ≥2 sessions / ≥7 days, so
    // catch it here with a clear message instead of a raw 400 toast.
    if (Number.isNaN(data.sessionsTotal) || data.sessionsTotal < 2) {
      toast.error('Количество сеансов — минимум 2')
      return
    }
    if (Number.isNaN(data.validDays) || data.validDays < 7) {
      toast.error('Срок действия — минимум 7 дней')
      return
    }

    if (editing) {
      update.mutate({ id: editing.id, data }, { onSuccess: closeForm })
    } else {
      create.mutate(data, { onSuccess: closeForm })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Пакеты услуг"
        description="Предложите клиентам выгодные пакеты"
        actions={
          <button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90">
            <Plus size={16} /> Создать пакет
          </button>
        }
      />

      {/* Form */}
      {showForm && (
        <Section title={editing ? 'Редактировать пакет' : 'Новый пакет'}>
          <div className="flex justify-end -mt-2 -mr-2">
            <button onClick={closeForm} aria-label="Закрыть" className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-tinted">
              <X size={16} />
            </button>
          </div>
          <Field label="Услуга" required>
            {/* Empty string stays the "nothing picked yet" state — Radix renders the
                placeholder for it (an <SelectItem value=""> is illegal), and the field
                is required so there is no need to re-select "nothing". */}
            <Select value={serviceId} onValueChange={setServiceId}>
              <SelectTrigger aria-label="Услуга" className="h-11 w-full">
                <SelectValue placeholder="Выберите услугу" />
              </SelectTrigger>
              <SelectContent>
                {services.map(s => <SelectItem key={s.id} value={s.id}>{s.title} — {s.price} ₽</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Название пакета" required>
            <FormInput value={name} onChange={e => setName(e.target.value)} placeholder="Абонемент на маникюр" />
          </Field>
          <Field label="Описание">
            <FormTextarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Выгодное предложение..." rows={2} />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Сеансов" required>
              <FormInput type="number" value={sessions} onChange={e => setSessions(e.target.value)} min={2} max={50} />
            </Field>
            <Field label="Цена" required>
              <div className="relative">
                <FormInput type="number" value={price} onChange={e => setPrice(e.target.value)} min={1} placeholder="5000" className="pr-12" />
                <span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₽</span>
              </div>
            </Field>
            <Field label="Срок" required>
              <div className="relative">
                <FormInput type="number" value={validDays} onChange={e => setValidDays(e.target.value)} min={7} max={365} className="pr-12" />
                <span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">дн</span>
              </div>
            </Field>
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={create.isPending || update.isPending}
              className="flex-1 rounded-full bg-primary py-2.5 text-sm font-bold text-white disabled:opacity-50">
              {create.isPending || update.isPending ? 'Сохраняем...' : editing ? 'Сохранить' : 'Создать'}
            </button>
            <button onClick={closeForm} className="rounded-full border border-border-rest px-5 py-2.5 text-sm font-medium text-foreground/60">
              Отмена
            </button>
          </div>
        </Section>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />)}
        </div>
      ) : !packages || packages.length === 0 ? (
        /* A package is built on top of a service, so with no active services the
           honest next step is «Добавить услугу», not «Создать пакет» (openAdd
           would open a form with an empty service picker). */
        services.length === 0 ? (
          <EmptyState icon={<Package size={24} />} title="Нет пакетов"
            description="Пакет собирается из услуги — сначала добавьте хотя бы одну услугу"
            primaryAction={{ label: 'Добавить услугу', href: '/master/services' }}
            page="master_packages" />
        ) : (
          <EmptyState icon={<Package size={24} />} title="Нет пакетов"
            description="Создайте пакет, чтобы предложить клиентам выгодные условия"
            primaryAction={{ label: 'Создать пакет', onClick: openAdd }}
            page="master_packages" />
        )
      ) : (
        <div className="space-y-3">
          {packages.map(pkg => (
            <Card key={pkg.id} variant="flat" padding="sm" className="flex-row items-center justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground truncate">{pkg.name}</p>
                  <span className={cn('rounded-full px-2 py-0.5 text-2xs font-medium', pkg.active ? 'bg-state-success/10 text-state-success' : 'bg-muted text-foreground/40')}>
                    {pkg.active ? 'Активен' : 'Неактивен'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-foreground/50">
                  {pkg.serviceTitle} · {pkg.sessionsTotal} сеансов · {pkg.validDays} дней · <strong className="text-primary">{pkg.price} ₽</strong>
                </p>
                {pkg.description && <p className="mt-0.5 text-xs text-foreground/40 line-clamp-1">{pkg.description}</p>}
              </div>
              <div className="flex gap-1 shrink-0 ml-3">
                <button onClick={() => openEdit(pkg)} className="flex size-11 items-center justify-center rounded-lg text-foreground/40 hover:bg-surface-tinted hover:text-foreground">
                  <Pencil size={16} />
                </button>
                <button onClick={() => setDeleteId(pkg.id)} className="flex size-11 items-center justify-center rounded-lg text-state-error/50 hover:bg-state-error/10 hover:text-state-error">
                  <Trash2 size={16} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={open => { if (!open) setDeleteId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить пакет?</AlertDialogTitle>
            <AlertDialogDescription>Клиенты с активными пакетами смогут их использовать до окончания срока.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction className="bg-state-error-solid text-white hover:bg-state-error-solid/90" onClick={() => { if (deleteId) del.mutate(deleteId); setDeleteId(null) }}>
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

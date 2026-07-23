'use client'

import { useState, useEffect } from 'react'
import { Plus, Pencil, Trash2, DoorOpen, Wrench, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Section, Field, FormInput } from '@/components/master/MasterForm'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import {
  useSalonResources,
  useCreateSalonResource,
  useUpdateSalonResource,
  useDeleteSalonResource,
} from '@/hooks/useSalonResources'
import type { SalonResourceDto, SalonResourceKind } from '@/lib/api'

const KIND_LABEL: Record<SalonResourceKind, string> = {
  ROOM: 'Кабинет',
  EQUIPMENT: 'Оборудование',
}

export function SalonResourcesCatalog() {
  const { data: resources = [], isLoading } = useSalonResources()
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<SalonResourceDto | null>(null)

  function handleAdd() {
    setEditing(null)
    setEditOpen(true)
  }

  function handleEdit(resource: SalonResourceDto) {
    setEditing(resource)
    setEditOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="animate-spin text-muted-foreground" size={24} />
      </div>
    )
  }

  const active = resources.filter((r) => r.active)
  const inactive = resources.filter((r) => !r.active)

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Кабинеты и оборудование салона. Назначайте их на записи в календаре, чтобы два мастера
        не заняли одну комнату в одно время. Клиенты ресурсы не видят.
      </p>

      {active.length === 0 && inactive.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-tinted mb-3">
            <DoorOpen size={24} className="text-muted-foreground/50" />
          </div>
          <p className="text-sm text-muted-foreground">
            Пока нет ни одного кабинета или единицы оборудования
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {active.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} onEdit={() => handleEdit(resource)} />
          ))}
        </div>
      )}

      <button
        onClick={handleAdd}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-rest py-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/30 hover:bg-surface-tinted/50 hover:text-foreground"
      >
        <Plus size={16} /> Добавить ресурс
      </button>

      {inactive.length > 0 && (
        <Section title="Архив" description="Деактивированные ресурсы не назначаются на записи">
          <div className="space-y-3 opacity-60">
            {inactive.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} onEdit={() => handleEdit(resource)} />
            ))}
          </div>
        </Section>
      )}

      <ResourceFormSheet open={editOpen} onOpenChange={setEditOpen} resource={editing} />
    </div>
  )
}

/* ── Resource card ─────────────────────────────────────────────────── */

function ResourceCard({ resource, onEdit }: { resource: SalonResourceDto; onEdit: () => void }) {
  const Icon = resource.kind === 'EQUIPMENT' ? Wrench : DoorOpen
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tinted">
        <Icon size={18} className="text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{resource.name}</p>
        <p className="text-xs text-muted-foreground">{KIND_LABEL[resource.kind]}</p>
      </div>
      <button
        onClick={onEdit}
        aria-label={`Изменить ${resource.name}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-tinted hover:text-foreground"
      >
        <Pencil size={16} />
      </button>
    </Card>
  )
}

/* ── Resource form sheet ───────────────────────────────────────────── */

function ResourceFormSheet({
  open,
  onOpenChange,
  resource,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  resource: SalonResourceDto | null
}) {
  const isEdit = resource != null
  const create = useCreateSalonResource()
  const update = useUpdateSalonResource()
  const remove = useDeleteSalonResource()

  const [name, setName] = useState('')
  const [kind, setKind] = useState<SalonResourceKind>('ROOM')

  /* eslint-disable react-hooks/set-state-in-effect -- sheet-open form hydration from server or defaults */
  useEffect(() => {
    if (!open) return
    if (resource) {
      setName(resource.name)
      setKind(resource.kind)
    } else {
      setName('')
      setKind('ROOM')
    }
  }, [open, resource])
  /* eslint-enable react-hooks/set-state-in-effect */

  const canSave = name.trim().length > 0
  const isPending = create.isPending || update.isPending

  function handleSave() {
    if (!canSave) return
    const trimmed = name.trim()
    if (isEdit) {
      update.mutate({ id: resource.id, name: trimmed, kind }, { onSuccess: () => onOpenChange(false) })
    } else {
      create.mutate({ name: trimmed, kind }, { onSuccess: () => onOpenChange(false) })
    }
  }

  function handleDelete() {
    if (!resource) return
    remove.mutate(resource.id, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Изменить ресурс' : 'Новый ресурс'}
      context="salon-resource-form"
    >
      <div className="space-y-4 py-2">
        <Field label="Название" required>
          <FormInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Кабинет 1"
            maxLength={100}
          />
        </Field>

        <Field label="Тип" htmlFor="salon-resource-kind">
          <select
            id="salon-resource-kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as SalonResourceKind)}
            className="min-h-11 w-full rounded-xl border border-border-rest bg-transparent px-3 py-2.5 text-sm"
          >
            <option value="ROOM">Кабинет</option>
            <option value="EQUIPMENT">Оборудование</option>
          </select>
        </Field>

        <Button className="w-full rounded-xl h-11 font-semibold" onClick={handleSave} disabled={!canSave || isPending}>
          {isPending ? 'Сохраняем...' : isEdit ? 'Сохранить' : 'Добавить'}
        </Button>

        {isEdit && (
          <button
            onClick={handleDelete}
            disabled={remove.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium text-state-error transition-colors hover:bg-state-error/10"
          >
            <Trash2 size={14} />
            {remove.isPending ? 'Удаляем...' : 'Деактивировать ресурс'}
          </button>
        )}
      </div>
    </ResponsiveSheet>
  )
}

'use client'

import { useState } from 'react'
import Image from 'next/image'
import {
  DndContext, closestCenter, DragEndEvent, PointerSensor, KeyboardSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import {
  SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Trash2, GripVertical, Pencil, ShieldX, Award, ExternalLink, Check, X } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { PageHeader } from '@/components/layout/PageHeader'
import { ImageUpload } from '@/components/ui/ImageUpload'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import { useUpload } from '@/hooks/useUpload'
import { useMasterCredentials } from '@/hooks/useMasterCredentials'
import { handleMutationError } from '@/lib/handle-mutation-error'
import type { MasterCredentialDto, MasterCredentialKind } from '@/types/api'

const MAX_CREDENTIALS = 20

export const KIND_OPTIONS: ReadonlyArray<{ value: MasterCredentialKind; label: string }> = [
  { value: 'DIPLOMA', label: 'Диплом' },
  { value: 'CERTIFICATE', label: 'Сертификат' },
  { value: 'LICENSE', label: 'Лицензия' },
  { value: 'AWARD', label: 'Награда' },
  { value: 'OTHER', label: 'Другое' },
]

export function kindLabel(kind: MasterCredentialKind): string {
  return KIND_OPTIONS.find((o) => o.value === kind)?.label ?? 'Документ'
}

/** '' / out-of-range → undefined; otherwise the parsed year. */
function parseYear(raw: string): number | undefined {
  const n = Number(raw)
  if (!raw.trim() || !Number.isInteger(n)) return undefined
  if (n < 1950 || n > new Date().getFullYear()) return undefined
  return n
}

export default function MasterCredentialsPage() {
  const { credentials, isLoading, isError, refetch, create, update, remove, reorder } = useMasterCredentials()
  const { upload, isUploading, error: uploadError } = useUpload()

  // Draft for the "add" form. The image is uploaded to S3 the moment it is
  // picked (same as portfolio) — we hold its url+key until the master submits
  // the metadata, so a credential is only ever created with a real image.
  const [pending, setPending] = useState<{ url: string; storageKey: string } | null>(null)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<MasterCredentialKind>('CERTIFICATE')
  const [issuer, setIssuer] = useState('')
  const [year, setYear] = useState('')

  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<MasterCredentialDto | null>(null)

  const canAdd = credentials.length < MAX_CREDENTIALS
  const canReorder = credentials.length > 1

  const resetForm = () => {
    setPending(null); setTitle(''); setKind('CERTIFICATE'); setIssuer(''); setYear('')
  }

  const handlePick = async (file: File) => {
    try {
      const { publicUrl, key } = await upload(file)
      setPending({ url: publicUrl, storageKey: key })
    } catch (err) {
      handleMutationError(err)
    }
  }

  const handleCreate = () => {
    if (!pending || !title.trim()) return
    create.mutate(
      {
        title: title.trim(),
        kind,
        url: pending.url,
        storageKey: pending.storageKey,
        issuer: issuer.trim() || undefined,
        issuedYear: parseYear(year),
      },
      { onSuccess: resetForm },
    )
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    if (remove.isPending || reorder.isPending) return // don't race parallel reorders
    const oldIndex = credentials.findIndex((c) => c.id === active.id)
    const newIndex = credentials.findIndex((c) => c.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    reorder.mutate(arrayMove(credentials, oldIndex, newIndex).map((c) => c.id))
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Документы" description={`${credentials.length} / ${MAX_CREDENTIALS} — дипломы, сертификаты, лицензии`} />

      <p className="text-sm text-muted-foreground">
        Загрузите дипломы, сертификаты и лицензии — клиенты видят их на вашей странице и доверяют вам больше.
      </p>

      {/* Add form */}
      {canAdd && (
        <Card variant="flat" padding="md" className="space-y-4">
          <h2 className="text-sm font-medium text-foreground">Добавить документ</h2>

          {pending ? (
            <div className="flex items-start gap-3">
              <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-surface-tinted">
                <Image src={pending.url} alt="Загруженный документ" fill sizes="80px" className="object-cover" />
              </div>
              <button
                type="button"
                onClick={() => setPending(null)}
                className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm text-text-secondary transition-colors hover:bg-surface-tinted"
              >
                <X size={15} /> Заменить фото
              </button>
            </div>
          ) : (
            <ImageUpload
              onUpload={handlePick}
              isUploading={isUploading}
              error={uploadError}
              disabled={isUploading}
            />
          )}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cred-title">Название</Label>
              <Input
                id="cred-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например: Диплом об окончании курса"
                maxLength={200}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cred-kind">Тип</Label>
                <Select value={kind} onValueChange={(v) => setKind(v as MasterCredentialKind)}>
                  <SelectTrigger id="cred-kind" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KIND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cred-year">Год (необязательно)</Label>
                <Input
                  id="cred-year"
                  inputMode="numeric"
                  value={year}
                  onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="2024"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cred-issuer">Кем выдан (необязательно)</Label>
              <Input
                id="cred-issuer"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="Например: Учебный центр «Красота»"
                maxLength={200}
              />
            </div>
          </div>

          <Button
            onClick={handleCreate}
            disabled={!pending || !title.trim() || create.isPending}
            className="w-full sm:w-auto"
          >
            {create.isPending ? 'Добавляем…' : 'Добавить документ'}
          </Button>
        </Card>
      )}

      {!canAdd && (
        <p className="text-sm text-muted-foreground">
          Достигнут лимит {MAX_CREDENTIALS} документов. Удалите один, чтобы добавить новый.
        </p>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl motion-shimmer" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm text-muted-foreground">Не удалось загрузить документы.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Повторить</Button>
        </div>
      ) : credentials.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
            <Award size={24} className="text-primary" />
          </div>
          <p className="font-display text-xl font-semibold text-foreground">Пока нет документов</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Добавьте первый диплом или сертификат</p>
        </div>
      ) : (
        <>
          {canReorder && (
            <p className="text-xs text-muted-foreground">Перетащите за уголок, чтобы изменить порядок отображения.</p>
          )}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={credentials.map((c) => c.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-2">
                {credentials.map((c) => (
                  <SortableCredential
                    key={c.id}
                    credential={c}
                    showHandle={canReorder}
                    isEditing={editingId === c.id}
                    onEdit={() => setEditingId(c.id)}
                    onCancelEdit={() => setEditingId(null)}
                    onSave={(data) => update.mutate({ id: c.id, data }, { onSuccess: () => setEditingId(null) })}
                    saving={update.isPending}
                    onDelete={() => setDeleteTarget(c)}
                    deleting={remove.isPending && remove.variables === c.id}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </>
      )}

      <ConfirmDestructiveDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Удалить документ?"
        description="Документ будет удалён из вашего профиля без возможности восстановления."
        confirmLabel="Удалить"
        pendingLabel="Удаляем…"
        pending={remove.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            remove.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) })
          }
        }}
        testId="credential-delete-confirm"
      />
    </div>
  )
}

interface EditData { title: string; kind: MasterCredentialKind; issuer?: string; issuedYear?: number }

function SortableCredential({
  credential, showHandle, isEditing, onEdit, onCancelEdit, onSave, saving, onDelete, deleting,
}: {
  credential: MasterCredentialDto
  showHandle: boolean
  isEditing: boolean
  onEdit: () => void
  onCancelEdit: () => void
  onSave: (data: EditData) => void
  saving: boolean
  onDelete: () => void
  deleting: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: credential.id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  const [eTitle, setETitle] = useState(credential.title)
  const [eKind, setEKind] = useState<MasterCredentialKind>(credential.kind)
  const [eIssuer, setEIssuer] = useState(credential.issuer ?? '')
  const [eYear, setEYear] = useState(credential.issuedYear ? String(credential.issuedYear) : '')

  const rejected = credential.moderationStatus === 'REJECTED'
  const metaParts = [credential.issuer, credential.issuedYear ? `${credential.issuedYear}` : null].filter(Boolean)

  const handleSave = () => {
    if (!eTitle.trim()) return
    onSave({
      title: eTitle.trim(),
      kind: eKind,
      issuer: eIssuer.trim() || undefined,
      issuedYear: parseYear(eYear),
    })
  }

  return (
    <li ref={setNodeRef} style={style} data-testid={`credential-${credential.id}`}>
      <Card
        variant="flat"
        padding="sm"
        className={isDragging ? 'ring-2 ring-primary' : ''}
      >
        <div className="flex items-start gap-3">
          {showHandle && !isEditing && (
            <button
              {...attributes}
              {...listeners}
              aria-label="Перетащить документ"
              className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-tinted active:cursor-grabbing"
            >
              <GripVertical size={16} />
            </button>
          )}

          <a
            href={credential.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Открыть «${credential.title}»`}
            className="group relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-tinted"
          >
            <Image src={credential.url} alt={credential.title} fill sizes="64px" className="object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-opacity group-hover:bg-black/40 group-hover:opacity-100">
              <ExternalLink size={16} />
            </span>
          </a>

          {isEditing ? (
            <div className="min-w-0 flex-1 space-y-2.5">
              <Input value={eTitle} onChange={(e) => setETitle(e.target.value)} maxLength={200} aria-label="Название" />
              <div className="grid grid-cols-2 gap-2">
                <Select value={eKind} onValueChange={(v) => setEKind(v as MasterCredentialKind)}>
                  <SelectTrigger aria-label="Тип" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {KIND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  inputMode="numeric"
                  value={eYear}
                  onChange={(e) => setEYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Год"
                  aria-label="Год"
                />
              </div>
              <Input value={eIssuer} onChange={(e) => setEIssuer(e.target.value)} placeholder="Кем выдан" maxLength={200} aria-label="Кем выдан" />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} disabled={!eTitle.trim() || saving}>
                  <Check size={15} /> {saving ? 'Сохраняем…' : 'Сохранить'}
                </Button>
                <Button size="sm" variant="ghost" onClick={onCancelEdit} disabled={saving}>Отмена</Button>
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-foreground">{credential.title}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{kindLabel(credential.kind)}</p>
              {metaParts.length > 0 && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{metaParts.join(' · ')}</p>
              )}
              {rejected && (
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-state-error/15 px-2 py-0.5 text-2xs font-medium text-state-error">
                  <ShieldX size={11} /> Отклонено модерацией
                </span>
              )}
            </div>
          )}

          {!isEditing && (
            <div className="flex shrink-0 flex-col gap-1">
              <button
                aria-label="Изменить"
                onClick={onEdit}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-surface-tinted"
              >
                <Pencil size={16} />
              </button>
              <button
                aria-label="Удалить"
                onClick={onDelete}
                disabled={deleting}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-state-error/10 hover:text-state-error disabled:opacity-50"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </Card>
    </li>
  )
}

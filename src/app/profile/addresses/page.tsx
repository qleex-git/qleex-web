'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, Plus, Pencil, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import {
  useSavedAddresses,
  useCreateSavedAddress,
  useUpdateSavedAddress,
  useDeleteSavedAddress,
  type SavedAddressApi,
  type UpsertSavedAddressInput,
} from '@/hooks/useSavedAddresses'
import { SavedAddressChip } from '@/components/location/SavedAddressChip'
import { LocationPicker } from '@/components/location/LocationPicker'
import { AddressPicker } from '@/components/location/AddressPicker'
import { isUnifiedAddressPickerEnabled } from '@/lib/features'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import type { Location } from '@/lib/location/types'
import { normalizeGeoSourceForBackend as normalizeSource } from '@/lib/location/geo-source'

/**
 * `/profile/addresses` — CRUD for the client's saved Home/Work/Other
 * addresses. API + hooks pre-existed (Phase 0); this page finally wires
 * them to UI. Uses `LocationPicker` for add + edit so the picker's
 * DaData/drag/geolocate flow is consistent with every other address
 * surface.
 *
 * Privacy copy (152-ФЗ) is explicit at the bottom so the client knows
 * the data never leaves their session.
 */

type EditorMode =
  | { kind: 'closed' }
  | { kind: 'create'; initialLabel: SavedAddressApi['label'] }
  | { kind: 'edit'; row: SavedAddressApi }

export default function ProfileAddressesPage() {
  useRequireAuth()
  const list = useSavedAddresses()
  const create = useCreateSavedAddress()
  const update = useUpdateSavedAddress()
  const del = useDeleteSavedAddress()

  const [editor, setEditor] = useState<EditorMode>({ kind: 'closed' })
  const [deleteTarget, setDeleteTarget] = useState<SavedAddressApi | null>(null)

  const addresses = list.data ?? []
  const hasHome = addresses.some((a) => a.label === 'HOME')
  const hasWork = addresses.some((a) => a.label === 'WORK')

  const openAdd = (label: SavedAddressApi['label']) =>
    setEditor({ kind: 'create', initialLabel: label })

  const openEdit = (row: SavedAddressApi) => setEditor({ kind: 'edit', row })

  const close = () => setEditor({ kind: 'closed' })

  const handleConfirm = async (location: Location) => {
    // Reject a coordinate-less save instead of defaulting to (0,0) (Gulf of
    // Guinea), which would poison nearby search (a HOME row drives the catalog
    // DISTANCE origin).
    if (location.lat == null || location.lng == null) {
      toast.error('Не удалось определить координаты адреса. Уточните адрес на карте.')
      return
    }
    // The picker doesn't know which label we're saving — editor state
    // carries that. HOME/WORK rows are unique per user at the DB level,
    // so a duplicate triggers a BusinessRuleException surfaced as 409.
    const input: UpsertSavedAddressInput = {
      label:
        editor.kind === 'create'
          ? editor.initialLabel
          : editor.kind === 'edit'
            ? editor.row.label
            : 'OTHER',
      title: location.placeLabel === 'OTHER' ? location.shortAddress : undefined,
      address: location.displayAddress,
      shortAddress: location.shortAddress,
      latitude: location.lat,
      longitude: location.lng,
      precisionLevel: location.precisionLevel,
      geoSource: normalizeSource(location.geoSource),
      accessNotes: location.accessNotes as Record<string, string> | undefined,
      fiasId: location.fiasId,
      kladrId: location.kladrId,
    }

    try {
      if (editor.kind === 'edit') {
        await update.mutateAsync({ id: editor.row.id, input })
        toast.success('Адрес обновлён')
      } else {
        await create.mutateAsync(input)
        toast.success('Адрес сохранён')
      }
      close()
    } catch (err: unknown) {
      const message = extractMessage(err) ?? 'Не удалось сохранить адрес'
      toast.error(message)
    }
  }

  // Phase A2 — Radix AlertDialog replaces window.confirm. Caller sets
  // deleteTarget on click; dialog renders with the row's label; confirm
  // runs the mutation and resets target on success.
  const handleDelete = (row: SavedAddressApi) => {
    setDeleteTarget(row)
  }

  const confirmDelete = async () => {
    const row = deleteTarget
    if (!row) return
    try {
      await del.mutateAsync({ id: row.id, label: row.label })
      toast.success('Адрес удалён')
      setDeleteTarget(null)
    } catch (err: unknown) {
      const message = extractMessage(err) ?? 'Не удалось удалить адрес'
      toast.error(message)
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-xl bg-surface-default px-4 pb-20 pt-4">
      <header className="mb-6 flex items-center gap-3">
        <Link
          href="/profile"
          aria-label="Назад к профилю"
          className="rounded-full p-1.5 hover:bg-surface-tinted"
        >
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-lg font-semibold">Мои адреса</h1>
      </header>

      {!hasHome && !hasWork && addresses.length === 0 && !list.isLoading && (
        <EmptyState onAddHome={() => openAdd('HOME')} />
      )}

      <div className="space-y-2">
        {addresses.map((row) => (
          <AddressRow
            key={row.id}
            row={row}
            onEdit={() => openEdit(row)}
            onDelete={() => handleDelete(row)}
            deleting={del.isPending}
          />
        ))}
      </div>

      <div className="mt-6 grid gap-2">
        {!hasHome && (
          <button
            type="button"
            onClick={() => openAdd('HOME')}
            className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border-rest bg-white px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-surface-tinted"
          >
            <Plus size={16} /> Добавить дом
          </button>
        )}
        {!hasWork && (
          <button
            type="button"
            onClick={() => openAdd('WORK')}
            className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border-rest bg-white px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-surface-tinted"
          >
            <Plus size={16} /> Добавить работу
          </button>
        )}
        <button
          type="button"
          onClick={() => openAdd('OTHER')}
          className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border-rest bg-white px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-surface-tinted"
        >
          <Plus size={16} /> Другой адрес
        </button>
      </div>

      <PrivacyCopy />

      <Dialog open={editor.kind !== 'closed'} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editor.kind === 'edit'
                ? `Редактировать «${labelText(editor.row.label, editor.row.title)}»`
                : 'Новый адрес'}
            </DialogTitle>
          </DialogHeader>
          {editor.kind !== 'closed' &&
            (isUnifiedAddressPickerEnabled() ? (
              <AddressPicker
                mode="client"
                initial={
                  editor.kind === 'edit'
                    ? apiRowToLocation(editor.row)
                    : { placeLabel: editor.initialLabel === 'HOME' ? 'HOME' : editor.initialLabel === 'WORK' ? 'WORK' : 'OTHER' }
                }
                onConfirm={handleConfirm}
                onCancel={close}
              />
            ) : (
              <LocationPicker
                context="client_saved_addresses"
                askArrivalNotes
                arrivalIntent="at_home"
                initial={
                  editor.kind === 'edit'
                    ? apiRowToLocation(editor.row)
                    : { placeLabel: editor.initialLabel === 'HOME' ? 'HOME' : editor.initialLabel === 'WORK' ? 'WORK' : 'OTHER' }
                }
                onConfirm={handleConfirm}
                onCancel={close}
              />
            ))}
        </DialogContent>
      </Dialog>
      <ConfirmDestructiveDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Удалить адрес?"
        description={
          deleteTarget != null
            ? `Адрес «${labelText(deleteTarget.label, deleteTarget.title)}» будет удалён без возможности восстановления.`
            : ''
        }
        confirmLabel="Удалить"
        pendingLabel="Удаляем…"
        pending={del.isPending}
        onConfirm={confirmDelete}
        testId="address-delete-confirm"
      />
    </div>
  )
}

/** ─── Pieces ───────────────────────────────────────────────────────── */

function EmptyState({ onAddHome }: { onAddHome: () => void }) {
  return (
    <div className="mt-8 rounded-2xl border border-border-rest bg-white p-6 text-center">
      <h2 className="text-base font-semibold">Сохраните часто используемые адреса</h2>
      <p className="mt-2 text-sm text-text-muted">
        Дом, работа и любимые студии — быстрый доступ в каталоге и при записи.
      </p>
      <button
        type="button"
        onClick={onAddHome}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <Plus size={16} /> Добавить дом
      </button>
    </div>
  )
}

function AddressRow({
  row,
  onEdit,
  onDelete,
  deleting,
}: {
  row: SavedAddressApi
  onEdit: () => void
  onDelete: () => void
  deleting: boolean
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border-rest bg-white p-3">
      <SavedAddressChip
        variant="row"
        label={row.label}
        title={row.title ?? undefined}
        address={row.address}
        onClick={onEdit}
        className="flex-1 border-none bg-transparent p-0"
      />
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onEdit}
          aria-label="Редактировать"
          className="rounded-full p-2 text-text-muted transition-colors hover:bg-surface-tinted hover:text-primary"
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          aria-label="Удалить"
          className="rounded-full p-2 text-text-muted transition-colors hover:bg-surface-tinted hover:text-state-error disabled:opacity-50"
        >
          {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
        </button>
      </div>
    </div>
  )
}

function PrivacyCopy() {
  return (
    <p className="mt-8 text-[12px] leading-relaxed text-text-muted">
      Адреса хранятся только в вашем аккаунте. Вы можете удалить их в любой момент.
      Мы не передаём адреса третьим лицам, не показываем мастерам и не используем для рекламы.
    </p>
  )
}

/** ─── Mapping helpers ──────────────────────────────────────────────── */

function labelText(label: SavedAddressApi['label'], title?: string | null): string {
  if (title) return title
  switch (label) {
    case 'HOME':
      return 'Дом'
    case 'WORK':
      return 'Работа'
    case 'OTHER':
      return 'Другой адрес'
  }
}

function apiRowToLocation(row: SavedAddressApi): Partial<Location> {
  return {
    displayAddress: row.address,
    shortAddress: row.shortAddress ?? undefined,
    lat: row.latitude,
    lng: row.longitude,
    precisionLevel: row.precisionLevel,
    placeLabel: row.label,
    // The picker doesn't round-trip geoSource; we re-mark edits as
    // DADATA when the user re-picks from DaData (saved via
    // `normalizeSource` above), so the default here is MANUAL.
    geoSource: 'MANUAL',
    accessNotes: (row.accessNotes ?? undefined) as Location['accessNotes'],
    // Landmark is shipped by the backend (Phase 1 column) — pass it
    // through so the picker's Step 3 preview can show the "Рядом с
    // м. Тверская" fallback when confidence is low.
    landmarkFallback: row.landmark ?? undefined,
    fiasId: row.fiasId ?? undefined,
    kladrId: row.kladrId ?? undefined,
    isRouteSafeToOpen: true,
    isPubliclyVisible: false,
  }
}

function extractMessage(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null) return undefined
  const e = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
  return e.response?.data?.message ?? e.response?.data?.error ?? e.message
}

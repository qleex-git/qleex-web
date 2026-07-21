'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AxiosError } from 'axios'
import { mastersApi } from '@/lib/api'
import { isClientImportEnabled } from '@/lib/features'
import { isContactPickerSupported, pickContactsAsFile } from '@/lib/contacts-picker'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Upload, Loader2, ArrowLeft, CheckCircle2, Undo2, Download, Smartphone } from 'lucide-react'
import type {
  ClientImportInspect, ClientImportPreview, ClientImportResult, ClientImportRow,
  ClientImportRowAction, ImportColumn, ImportMapping, ImportMode, ImportOptions,
} from '@/types/api'

// Matches the backend multipart cap (parser rejects >10MB; Spring rejects >11MB). Client-side check
// is UX-only — the backend is authoritative.
const MAX_BYTES = 10 * 1024 * 1024
const PREVIEW_ROW_LIMIT = 100 // the table can carry up to 10000 rows; show the first 100 to keep the DOM light

// Mirrors what ClientFileParser accepts — it routes on magic bytes, not on the extension, but the
// file picker still needs a list. Keep the two in sync when a parser is added.
const ACCEPT_ATTR = '.csv,.xlsx,.xls,.vcf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/vcard'
const ACCEPT_RE = /\.(csv|xlsx|xls|vcf)$/i

const NOT_IMPORTED = '' // the "Не импортировать" option value in the per-column select

const ACTION_META: Record<ClientImportRowAction, { label: string; cls: string }> = {
  CREATE: { label: 'Создать', cls: 'bg-state-success/10 text-state-success' },
  LINK_EXISTING: { label: 'Привязать', cls: 'bg-state-info/10 text-state-info' },
  DUPLICATE_IN_FILE: { label: 'Дубль в файле', cls: 'bg-state-warning/10 text-state-warning' },
  SKIP: { label: 'Пропустить', cls: 'bg-muted text-foreground/60' },
  VISIT_ADD: { label: 'Добавить визит', cls: 'bg-state-success/10 text-state-success' },
  VISIT_DUPLICATE: { label: 'Визит уже есть', cls: 'bg-muted text-foreground/60' },
}

/** The server's auto-guess as the initial per-column selection. */
function seedColumns(shape: ClientImportInspect): Record<number, ImportColumn | ''> {
  const seed: Record<number, ImportColumn | ''> = {}
  for (const c of shape.columns) seed[c.index] = c.autoMapped ?? NOT_IMPORTED
  return seed
}

function errMessage(e: unknown, fallback: string): string {
  if (e instanceof AxiosError) {
    return (e.response?.data as { message?: string; error?: string } | undefined)?.message
      ?? (e.response?.data as { error?: string } | undefined)?.error
      ?? fallback
  }
  return fallback
}

export default function ClientImportPage() {
  // Build-time flag guard — mirrors the backend app.clients.import.enabled gate so a deep-linked URL
  // doesn't render a half-feature when the surface is off. notFound() is valid inside a Client
  // Component (the App Router renders the nearest not-found boundary) — same pattern as the
  // calendar-sync page.
  if (!isClientImportEnabled()) notFound()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Импорт базы клиентов"
        description="Загрузите выгрузку из YCLIENTS / DIKIDI / Арники или контакты телефона — сопоставьте колонки — импортируйте"
      />
      <ImportWizard />
    </div>
  )
}

function ImportWizard() {
  // One idempotency key per wizard session → re-submitting the same upload dedups on the server.
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.round(Math.random() * 1e9)}`,
  )
  // Chosen before anything is read: VISITS classifies rows completely differently, so the mode has
  // to travel with the very first preview, not just with the commit.
  const [mode, setMode] = useState<ImportMode>('CLIENTS')
  const [file, setFile] = useState<File | null>(null)
  const [inspect, setInspect] = useState<ClientImportInspect | null>(null)
  // The master's column picks live HERE, not inside MappingStep. Going back from the preview swaps
  // which component renders, which unmounts MappingStep unconditionally (React destroys on a
  // component-type change, `key` or not) — local state there would silently revert every manual
  // correction to the auto-guess, and the master would re-approve a mapping they never chose.
  const [columns, setColumns] = useState<Record<number, ImportColumn | ''>>({})
  const [mapping, setMapping] = useState<ImportMapping | null>(null)
  const [preview, setPreview] = useState<ClientImportPreview | null>(null)
  const [result, setResult] = useState<ClientImportResult | null>(null)
  const [reverted, setReverted] = useState(false)
  const [pending, setPending] = useState(false)

  const pickFile = (f: File | null) => {
    if (!f) return
    if (!ACCEPT_RE.test(f.name)) {
      toast.error('Поддерживаются CSV, Excel (.xlsx / .xls) и визитки (.vcf)')
      return
    }
    if (f.size > MAX_BYTES) {
      toast.error('Файл слишком большой (макс 10 МБ)')
      return
    }
    setFile(f)
    setInspect(null)
    setColumns({})
    setMapping(null)
    setPreview(null)
    setResult(null)
    setReverted(false)
  }

  /** Step 1 → 2: read the file's shape. vCard has nothing to map, so it goes straight to preview. */
  const runInspect = async () => {
    if (!file) return
    setPending(true)
    try {
      const shape = await mastersApi.inspectClientImport(file, undefined, { mode })
      if (!shape.columnMappingSupported) {
        setPreview(await mastersApi.importClientsPreview(file, undefined, { mode }))
        return
      }
      setColumns(seedColumns(shape))
      setInspect(shape)
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось прочитать файл'))
    } finally {
      setPending(false)
    }
  }

  /**
   * Sheet / header-row changes alter which cells ARE the headers, so the column list and samples must
   * be re-read from the server rather than re-derived client-side. The column mapping resets to the
   * fresh auto-guess — keeping stale indices would silently point at the wrong columns.
   */
  const reinspect = async (next: ImportMapping) => {
    if (!file) return
    setPending(true)
    try {
      const shape = await mastersApi.inspectClientImport(file, next, { mode })
      // A new sheet / header row means new columns — the previous picks point at indices that no
      // longer mean the same thing, so they must be replaced by the fresh guess, not merged.
      setColumns(seedColumns(shape))
      setInspect(shape)
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось прочитать файл'))
    } finally {
      setPending(false)
    }
  }

  const runPreview = async (m: ImportMapping | null) => {
    if (!file) return
    setPending(true)
    try {
      setMapping(m)
      setPreview(await mastersApi.importClientsPreview(file, m ?? undefined, { mode }))
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось разобрать файл'))
    } finally {
      setPending(false)
    }
  }

  const runCommit = async (consentConfirmed: boolean, options: ImportOptions) => {
    if (!file) return
    setPending(true)
    try {
      const r = await mastersApi.importClientsCommit(
        file, idempotencyKey, consentConfirmed, mapping ?? undefined, { ...options, mode },
      )
      setResult(r)
      toast.success(`Импортировано клиентов: ${r.created}`)
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось импортировать'))
    } finally {
      setPending(false)
    }
  }

  const runRevert = async () => {
    if (!result) return
    setPending(true)
    try {
      const r = await mastersApi.importClientsRevert(result.batchId)
      setReverted(true)
      toast.success(r.alreadyReverted ? 'Импорт уже был отменён' : `Удалено: ${r.deleted}, оставлено (с активностью): ${r.skipped}`)
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось отменить импорт'))
    } finally {
      setPending(false)
    }
  }

  if (result) return <ResultStep result={result} reverted={reverted} pending={pending} onRevert={runRevert} />
  if (preview) {
    return (
      <PreviewStep
        preview={preview}
        pending={pending}
        onBack={() => setPreview(null)}
        onCommit={runCommit}
      />
    )
  }
  if (inspect) {
    return (
      <MappingStep
        inspect={inspect}
        columns={columns}
        onColumnsChange={setColumns}
        pending={pending}
        onReinspect={reinspect}
        onBack={() => {
          // Back to the upload step means "start over": leaving the file, mapping or columns behind
          // is how a mapping built for a DIFFERENT file could later reach commit.
          setInspect(null)
          setFile(null)
          setColumns({})
          setMapping(null)
        }}
        onContinue={runPreview}
      />
    )
  }
  return (
    <UploadStep
      file={file}
      mode={mode}
      onModeChange={m => {
        setMode(m)
        setFile(null)
        setInspect(null)
        setColumns({})
        setMapping(null)
        setPreview(null)
      }}
      pending={pending}
      onPick={pickFile}
      onInspect={runInspect}
    />
  )
}

/* ── Step 1: upload ─────────────────────────────────────────────────────────── */

function UploadStep({
  file, mode, onModeChange, pending, onPick, onInspect,
}: {
  file: File | null
  mode: ImportMode
  onModeChange: (m: ImportMode) => void
  pending: boolean
  onPick: (f: File | null) => void
  onInspect: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [downloading, setDownloading] = useState(false)
  // Feature-detected once on mount: touching `navigator.contacts` during render would differ between
  // server and client and hydrate badly.
  const [pickerAvailable, setPickerAvailable] = useState(false)
  useEffect(() => { setPickerAvailable(isContactPickerSupported()) }, [])

  const pickFromPhone = async () => {
    try {
      const picked = await pickContactsAsFile()
      // Nothing picked is a normal outcome — the master closed the sheet.
      if (picked) onPick(picked)
    } catch {
      toast.error('Не удалось открыть контакты — выберите файл')
    }
  }

  const downloadTemplate = async () => {
    setDownloading(true)
    try {
      const blob = await mastersApi.downloadClientImportTemplate('xlsx', mode)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = mode === 'VISITS' ? 'qleex-visits-template.xlsx' : 'qleex-clients-template.xlsx'
      // Some engines only fire a download for an anchor that is in the document, and revoking the
      // object URL in the same tick can cancel the download that click() only queued.
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось скачать шаблон'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* The primitive owns the radiogroup contract (one tab stop, arrows,
          Home/End) that this hand-rolled row declared but never implemented.
          The round pill look stays a local className override — a variant in
          the design system should come from repetition, not from one caller. */}
      <SegmentedControl
        aria-label="Что в файле"
        value={mode}
        onValueChange={onModeChange}
        className="gap-2"
      >
        {(['CLIENTS', 'VISITS'] as const).map(m => (
          <SegmentedControlItem
            key={m}
            value={m}
            data-testid={`import-mode-${m.toLowerCase()}`}
            // Written with the SAME `aria-checked:` prefixes the primitive uses,
            // so tailwind-merge — which resolves per variant, not by cascade —
            // recognises these as the same utilities and drops the defaults.
            // An unprefixed `bg-surface-tinted` would lose to the primitive's
            // `aria-checked:bg-primary` at runtime instead of replacing it.
            className="min-h-0 rounded-full border border-border-rest bg-transparent px-3 py-1.5 text-text-secondary aria-checked:border-transparent aria-checked:bg-surface-tinted aria-checked:font-medium aria-checked:text-foreground"
          >
            {m === 'CLIENTS' ? 'Клиенты' : 'История визитов'}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <p className="text-xs text-text-secondary">
        {mode === 'CLIENTS'
          ? 'Одна строка — один клиент.'
          : 'Одна строка — один визит. Клиенты должны быть импортированы заранее: этот файл никого не создаёт, только добавляет историю.'}
      </p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        data-testid="import-dropzone"
        className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border-rest p-8 text-center transition-colors hover:bg-surface-tinted"
      >
        <Upload size={24} className="text-text-secondary" />
        <span className="text-sm font-medium">{file ? file.name : 'Выберите файл'}</span>
        <span className="text-xs text-text-secondary">
          CSV, Excel (.xlsx / .xls) или контакты телефона (.vcf) — до 10 МБ
        </span>
        <span className="text-xs text-text-secondary">
          Подойдёт выгрузка из YCLIENTS, DIKIDI, Altegio, Арники или обычная таблица —
          колонки вы сопоставите на следующем шаге
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        aria-label="Файл с клиентами"
        className="hidden"
        onChange={e => {
          onPick(e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
      {pickerAvailable && mode === 'CLIENTS' ? (
        <Button variant="outline" onClick={pickFromPhone} data-testid="import-pick-contacts-btn" className="w-full">
          <Smartphone size={16} /> Выбрать контакты из телефона
        </Button>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={onInspect} disabled={!file || pending} data-testid="import-inspect-btn">
          {pending ? <Loader2 size={16} className="animate-spin" /> : null}
          Продолжить
        </Button>
        <Button
          variant="outline"
          onClick={downloadTemplate}
          disabled={downloading}
          data-testid="import-template-btn"
        >
          {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          Скачать шаблон
        </Button>
        <Button asChild variant="outline">
          <Link href="/master/clients">Отмена</Link>
        </Button>
      </div>
      <p className="text-xs text-text-secondary">
        Нет выгрузки? Скачайте шаблон, заполните его в Excel и загрузите обратно.{' '}
        <Link href="/master/clients/import/help" className="underline" data-testid="import-help-link">
          Как выгрузить базу из YCLIENTS, Арники, 1С или телефона
        </Link>
      </p>
    </div>
  )
}

/* ── Step 2: column mapping ─────────────────────────────────────────────────── */

/**
 * The step that makes the import survive an unfamiliar file. The automatic guess is pre-filled, but
 * every column — plus the sheet and the header row — stays overridable, because no Russian beauty CRM
 * documents the layout of its EXPORT and an unrecognised header is the normal case, not the failure
 * case. DIKIDI and YCLIENTS both ship this screen, so it is also the interaction masters already know.
 */
function MappingStep({
  inspect, columns, onColumnsChange, pending, onReinspect, onBack, onContinue,
}: {
  inspect: ClientImportInspect
  /** Owned by the wizard so back-navigation cannot silently discard the master's corrections. */
  columns: Record<number, ImportColumn | ''>
  onColumnsChange: (next: Record<number, ImportColumn | ''>) => void
  pending: boolean
  onReinspect: (m: ImportMapping) => void
  onBack: () => void
  onContinue: (m: ImportMapping) => void
}) {

  const chosen = Object.values(columns).filter(Boolean) as ImportColumn[]
  // VISITS ties a row to a client by PHONE only — the backend has no name lookup there, so a
  // name-only mapping would pass this gate and then skip every single row.
  const hasIdentity = inspect.mode === 'VISITS'
    ? chosen.includes('PHONE')
    : chosen.includes('NAME') || chosen.includes('PHONE')
  // The backend resolves a collision by taking the lowest column index; say so rather than let the
  // master discover it in the preview.
  const duplicated = chosen.filter((v, i) => chosen.indexOf(v) !== i)

  const buildMapping = (): ImportMapping => {
    // Object.entries yields STRING keys; convert explicitly rather than asserting a type TypeScript
    // could never produce. (JSON erases the distinction and Jackson coerces "0" → 0 server-side.)
    const picked: Record<number, ImportColumn> = {}
    for (const [idx, field] of Object.entries(columns)) {
      if (field !== NOT_IMPORTED) picked[Number(idx)] = field
    }
    return { sheetIndex: inspect.sheetIndex, headerRow: inspect.headerRow, columns: picked }
  }

  return (
    <div className="space-y-4">
      {!inspect.mappable ? (
        <p className="rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning" data-testid="import-mapping-required">
          Не удалось определить колонки автоматически. Укажите вручную, где имя и телефон клиента.
        </p>
      ) : (
        <p className="rounded-xl bg-surface-tinted px-3 py-2 text-xs text-text-secondary">
          Мы распознали колонки автоматически — проверьте и поправьте, если что-то не так.
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {inspect.sheets.length > 1 ? (
          <label htmlFor="import-sheet" className="text-xs text-text-secondary">
            Лист
            <select
              id="import-sheet"
              // h-11 on touch / h-9 from md up — the same floor the column-mapping
              // selects below already used. They disagreed inside one screen.
              className="ml-2 h-11 rounded-lg border border-border-rest px-2 text-sm text-text-primary md:h-9"
              value={inspect.sheetIndex}
              disabled={pending}
              data-testid="import-sheet-select"
              onChange={e => onReinspect({ sheetIndex: Number(e.target.value) })}
            >
              {inspect.sheets.map(s => (
                <option key={s.index} value={s.index}>{s.name} ({s.rowCount} строк)</option>
              ))}
            </select>
          </label>
        ) : null}

        <label htmlFor="import-headerrow" className="text-xs text-text-secondary">
          Строка заголовка
          <select
            id="import-headerrow"
            className="ml-2 h-11 rounded-lg border border-border-rest px-2 text-sm text-text-primary md:h-9"
            value={inspect.headerRow}
            disabled={pending}
            data-testid="import-headerrow-select"
            onChange={e => onReinspect({ sheetIndex: inspect.sheetIndex, headerRow: Number(e.target.value) })}
          >
            {/* Candidates first, then a plain window, so a file we guessed wrong is still recoverable. */}
            {Array.from(new Set([...inspect.headerRowCandidates, ...Array.from({ length: 10 }, (_, i) => i)]))
              .sort((a, b) => a - b)
              .map(r => <option key={r} value={r}>Строка {r + 1}</option>)}
          </select>
        </label>
      </div>

      {/*
        M5 — this used to be a `<table>` in an `overflow-x-auto`, which put the very
        selects the step exists for past the right edge of a phone.
        It is NOT converted into a cards/table PAIR (the «Записи» pattern) on purpose:
        this is a form, not a data list — one control per file column — and rendering
        two trees would mean two `<select>`s per column, where a master could set a
        mapping in the invisible one. Instead it is ONE record list that reflows: a
        stack of self-labelling cards on a phone, an aligned three-column grid from
        `md` up, so the desktop scanning affordance survives.
      */}
      <div className="space-y-2">
        <div className="hidden gap-3 px-4 text-xs font-medium text-text-secondary md:grid md:grid-cols-[1fr_1fr_minmax(11rem,1fr)]">
          <span>Колонка файла</span>
          <span>Примеры значений</span>
          <span>Поле в Qleex</span>
        </div>
        {inspect.columns.map(col => (
          <Card
            key={col.index}
            variant="flat"
            padding="sm"
            data-testid={`import-col-card-${col.index}`}
            className="grid gap-2 md:grid-cols-[1fr_1fr_minmax(11rem,1fr)] md:items-center md:gap-3"
          >
            <div className="text-sm font-medium">
              {col.header || <span className="text-text-secondary">Колонка {col.index + 1}</span>}
            </div>
            <p className="text-xs text-text-secondary">
              {col.samples.length ? col.samples.join(' · ') : '—'}
            </p>
            <select
              className="h-11 w-full rounded-lg border border-border-rest px-2 text-sm md:h-9"
              value={columns[col.index] ?? NOT_IMPORTED}
              aria-label={`Поле для колонки «${col.header || col.index + 1}»`}
              data-testid={`import-col-${col.index}`}
              onChange={e => onColumnsChange({ ...columns, [col.index]: e.target.value as ImportColumn | '' })}
            >
              <option value={NOT_IMPORTED}>Не импортировать</option>
              {inspect.fields.map(f => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </Card>
        ))}
      </div>

      {duplicated.length > 0 ? (
        <p className="rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning">
          Одно поле выбрано у нескольких колонок — будет использована первая слева.
        </p>
      ) : null}

      {!hasIdentity ? (
        <p className="text-xs text-text-secondary">
          {inspect.mode === 'VISITS'
            ? 'Укажите «Телефон» — визит привязывается к клиенту только по нему.'
            : 'Укажите хотя бы «Имя» или «Телефон» — без них клиента невозможно опознать.'}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button
          onClick={() => onContinue(buildMapping())}
          disabled={pending || !hasIdentity}
          data-testid="import-preview-btn"
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : null}
          Проверить файл
        </Button>
        <Button onClick={onBack} variant="outline" disabled={pending}>
          <ArrowLeft size={16} /> Другой файл
        </Button>
      </div>
    </div>
  )
}

/* ── Step 3: dry-run preview ────────────────────────────────────────────────── */

function PreviewStep({
  preview, pending, onBack, onCommit,
}: {
  preview: ClientImportPreview
  pending: boolean
  onBack: () => void
  onCommit: (consent: boolean, options: ImportOptions) => void
}) {
  // 152-ФЗ ч. 3 ст. 6 — the master is the оператор ПДн of this list and instructs Qleex to process it
  // on their behalf. Attested here (after they've seen exactly what will be imported), sent with the
  // commit, and recorded in the audit trail with the file's hash. The backend re-checks it.
  const [consent, setConsent] = useState(false)
  // Rows the master unticked. A phone book is not a client base — it also holds family, the dentist
  // and a taxi dispatcher, and importing those wholesale is the part of this feature that deserves
  // an explicit choice. YCLIENTS and Altegio solve it the same way; the server enforces it too.
  const [excluded, setExcluded] = useState<Set<number>>(new Set())
  // Defaults mirror the backend's ImportOptions: enrich existing clients, never overwrite what the
  // master wrote, never mint tags without being asked.
  const [createTags, setCreateTags] = useState(false)
  const [updateExisting, setUpdateExisting] = useState(true)
  const [overwriteExisting, setOverwriteExisting] = useState(false)
  // Rows that would actually change something — the only ones worth (un)ticking.
  const actionable = preview.rows.filter(
    r => r.action === 'CREATE' || r.action === 'LINK_EXISTING' || r.action === 'VISIT_ADD',
  )
  const selectedCount = actionable.filter(r => !excluded.has(r.rowNumber)).length
  const allSelected = selectedCount === actionable.length && actionable.length > 0

  const toggleRow = (rowNumber: number) => {
    setExcluded(prev => {
      const next = new Set(prev)
      if (next.has(rowNumber)) next.delete(rowNumber)
      else next.add(rowNumber)
      return next
    })
  }

  const toggleAll = () => {
    setExcluded(allSelected ? new Set(actionable.map(r => r.rowNumber)) : new Set())
  }

  const options: ImportOptions = {
    createTags,
    updateExisting,
    overwriteExisting,
    excludedRows: [...excluded],
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label={preview.mode === 'VISITS' ? 'Добавить визитов' : 'Создать'}
          value={actionable.filter(r => !excluded.has(r.rowNumber) && r.action !== 'LINK_EXISTING').length}
          cls="text-state-success"
        />
        {preview.mode === 'VISITS'
          ? <Stat label="С замечаниями" value={preview.degraded} cls="text-state-warning" />
          : <Stat
              label="Привязать"
              value={actionable.filter(r => !excluded.has(r.rowNumber) && r.action === 'LINK_EXISTING').length}
              cls="text-state-info"
            />}
        <Stat label="Пропустить" value={preview.toSkip + excluded.size} cls="text-foreground/60" />
        {preview.mode === 'VISITS'
          ? <Stat label="Всего строк" value={preview.totalRows} cls="text-text-secondary" />
          : <Stat label="С замечаниями" value={preview.degraded} cls="text-state-warning" />}
      </div>

      {preview.warnings.map(w => (
        <p key={w} className="rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning" data-testid="import-warning">
          {w}
        </p>
      ))}

      {preview.truncated ? (
        <p className="rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning">
          Файл большой — обработаны первые {preview.rows.length} из {preview.totalRows} строк.
        </p>
      ) : null}

      {/*
        M5 — the preview was a `min-w-[30rem]` table in an `overflow-x-auto`: on a phone
        the row checkboxes — the whole point of the step — sat past the right edge behind
        an invisible scroll. Now one record list: a card per row that stacks on a phone and
        lines up as a grid from `md` up. Single tree, so a row has exactly one checkbox.
      */}
      <div className="space-y-2">
        {/*
          NOT `asChild` here. Radix Slot CONCATENATES className across the boundary
          (react-slot/dist/index.mjs:79) — it does not run tailwind-merge — so the
          card's base `flex flex-col gap-0` would land on the label alongside its own
          `items-center gap-3`, and nothing would cancel `flex-col`: the row would
          stack vertically, and `gap-0` vs `gap-3` would be decided by stylesheet
          order. The card stays a plain <div> and the label does its own layout.
        */}
        <Card variant="tinted" padding="none">
          <label htmlFor="import-select-all" className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-xs font-medium text-text-secondary">
            <input
              id="import-select-all"
              type="checkbox"
              checked={allSelected}
              // Partial selection is neither checked nor unchecked; without this a screen
              // reader announces "не выбрано" while half the rows are in fact selected.
              ref={el => { if (el) el.indeterminate = !allSelected && selectedCount > 0 }}
              onChange={toggleAll}
              aria-label={allSelected ? 'Снять все' : 'Выбрать все'}
              data-testid="import-toggle-all"
              className="size-4 shrink-0"
            />
            <span>{allSelected ? 'Снять все' : 'Выбрать все'}</span>
            <span className="ml-auto">Выбрано: {selectedCount}</span>
          </label>
        </Card>

        {preview.rows.slice(0, PREVIEW_ROW_LIMIT).map(row => (
          <PreviewRow
            key={row.rowNumber}
            row={row}
            selectable={actionable.some(r => r.rowNumber === row.rowNumber)}
            selected={!excluded.has(row.rowNumber)}
            onToggle={() => toggleRow(row.rowNumber)}
          />
        ))}

        {preview.rows.length > PREVIEW_ROW_LIMIT ? (
          <p className="px-3 py-2 text-xs text-state-warning">
            Показаны первые {PREVIEW_ROW_LIMIT} строк из {preview.rows.length}. Остальные
            {' '}будут импортированы — по одной их здесь не отметить.
          </p>
        ) : null}
      </div>

      {preview.newTags.length > 0 ? (
        <label
          htmlFor="import-create-tags"
          className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border-rest p-3 text-xs text-text-secondary"
        >
          <input
            id="import-create-tags"
            type="checkbox"
            checked={createTags}
            onChange={e => setCreateTags(e.target.checked)}
            data-testid="import-create-tags"
            aria-label="Создать новые категории из файла"
            className="mt-0.5 size-4 shrink-0"
          />
          <span>
            Создать {preview.newTags.length} новых категорий из файла:{' '}
            <span className="text-text-primary">{preview.newTags.slice(0, 8).join(', ')}</span>
            {preview.newTags.length > 8 ? ` и ещё ${preview.newTags.length - 8}` : ''}
          </span>
        </label>
      ) : null}

      {preview.toLink > 0 ? (
        <div className="space-y-2 rounded-2xl border border-border-rest p-3 text-xs text-text-secondary">
          <label htmlFor="import-update-existing" className="flex cursor-pointer items-start gap-3">
            <input
              id="import-update-existing"
              type="checkbox"
              checked={updateExisting}
              onChange={e => setUpdateExisting(e.target.checked)}
              data-testid="import-update-existing"
              aria-label="Дополнять карточки клиентов, которые уже есть"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>Дополнять карточки клиентов, которые уже есть ({preview.toLink})</span>
          </label>
          {updateExisting ? (
            <label htmlFor="import-overwrite" className="flex cursor-pointer items-start gap-3 pl-7">
              <input
                id="import-overwrite"
                type="checkbox"
                checked={overwriteExisting}
                onChange={e => setOverwriteExisting(e.target.checked)}
                data-testid="import-overwrite"
                aria-label="Перезаписывать данные из файла"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>
                Перезаписывать то, что уже заполнено. По умолчанию выключено: файл обычно старше
                ваших собственных заметок.
              </span>
            </label>
          ) : null}
        </div>
      ) : null}

      <label
        htmlFor="import-consent"
        className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border-rest p-3 text-xs text-text-secondary"
      >
        <input
          id="import-consent"
          type="checkbox"
          checked={consent}
          onChange={e => setConsent(e.target.checked)}
          data-testid="import-consent-checkbox"
          aria-label="Подтверждаю законное основание на обработку данных этих клиентов"
          className="mt-0.5 size-4 shrink-0 accent-[var(--color-accent,#111)]"
        />
        <span>
          Подтверждаю, что являюсь оператором персональных данных этих клиентов, имею законное
          основание на их обработку и поручаю обработку Qleex. Qleex обрабатывает эти данные
          исключительно по моему поручению.
        </span>
      </label>

      <div className="flex gap-2">
        <Button
          onClick={() => onCommit(consent, options)}
          disabled={pending || !consent || selectedCount === 0}
          data-testid="import-commit-btn"
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : null}
          Импортировать{selectedCount > 0 ? ` (${selectedCount})` : ''}
        </Button>
        <Button onClick={onBack} variant="outline" disabled={pending}>
          <ArrowLeft size={16} /> Назад
        </Button>
      </div>
    </div>
  )
}

function PreviewRow({
  row, selectable, selected, onToggle,
}: { row: ClientImportRow; selectable: boolean; selected: boolean; onToggle: () => void }) {
  const meta = ACTION_META[row.action]
  return (
    <Card
      variant="flat"
      padding="sm"
      data-testid={`import-row-card-${row.rowNumber}`}
      // `gap-2`, not `gap-x-*`/`gap-y-*`: tailwind-merge only drops the card's own
      // `gap-0` when the override is in the SAME class group, so a longhand pair
      // would leave `gap:0` and `column-gap`/`row-gap` competing, decided by
      // stylesheet order rather than by this class string.
      className={`grid grid-cols-[auto_1fr] items-start gap-2 text-sm md:grid-cols-[auto_1fr_1fr_auto] md:items-center ${
        selectable && !selected ? 'opacity-45' : ''
      }`}
    >
      <div className="row-span-2 flex h-5 items-center text-xs text-text-secondary md:row-span-1">
        {selectable ? (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-label={`Импортировать строку ${row.rowNumber}${row.name ? `: ${row.name}` : ''}`}
            data-testid={`import-row-${row.rowNumber}`}
            className="size-4"
          />
        ) : (
          row.rowNumber
        )}
      </div>
      <div className="min-w-0 truncate font-medium">
        {row.name ?? <span className="font-normal text-text-secondary">—</span>}
      </div>
      <div className="min-w-0 truncate text-xs text-text-secondary md:text-sm">{row.phone ?? '—'}</div>
      <div className="col-start-2 flex flex-wrap items-center gap-x-2 gap-y-1 md:col-start-auto md:justify-end">
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${meta.cls}`}>{meta.label}</span>
        {row.issues.length > 0 ? (
          <span className="text-xs text-state-warning" title={row.issues.join('; ')}>⚠ {row.issues[0]}</span>
        ) : null}
        {row.similarClientName ? (
          <span className="text-xs text-text-secondary" data-testid="import-similar">
            похож на «{row.similarClientName}»
          </span>
        ) : null}
      </div>
    </Card>
  )
}

/* ── Step 4: result + revert ────────────────────────────────────────────────── */

function ResultStep({
  result, reverted, pending, onRevert,
}: { result: ClientImportResult; reverted: boolean; pending: boolean; onRevert: () => void }) {
  const skipped = result.skippedExistingAccount + result.skippedDuplicateInFile + result.skippedEmpty
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl border border-state-success/30 bg-state-success/10 px-4 py-3 text-state-success">
        <CheckCircle2 size={18} />
        <span className="text-sm font-medium">
          {reverted
            ? 'Импорт отменён'
            : result.mode === 'VISITS'
              ? `Импорт завершён — добавлено визитов: ${result.visitsCreated}`
              : `Импорт завершён — создано клиентов: ${result.created}`}
        </span>
      </div>

      {!reverted ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {result.mode === 'VISITS' ? (
              <>
                <Stat label="Добавлено визитов" value={result.visitsCreated} cls="text-state-success" />
                <Stat label="Уже были" value={result.skippedDuplicateInFile} cls="text-foreground/60" />
                <Stat label="Без клиента" value={result.skippedEmpty} cls="text-foreground/60" />
              </>
            ) : (
              <>
                <Stat label="Создано" value={result.created} cls="text-state-success" />
                <Stat label="Дополнено" value={result.updated} cls="text-state-info" />
                <Stat label="Пропущено" value={skipped} cls="text-foreground/60" />
                <Stat label="Уже на Qleex" value={result.skippedExistingAccount} cls="text-foreground/60" />
              </>
            )}
          </div>
          {result.tagsCreated > 0 || result.tagsAssigned > 0 ? (
            <p className="text-xs text-text-secondary">
              Создано категорий: {result.tagsCreated}, проставлено клиентам: {result.tagsAssigned}
            </p>
          ) : null}
          {result.excluded > 0 ? (
            <p className="text-xs text-text-secondary">
              Не импортировано по вашему выбору: {result.excluded}
            </p>
          ) : null}
          {result.tagsSkippedByCap.length > 0 ? (
            <p className="rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning">
              Не создано из-за лимита категорий: {result.tagsSkippedByCap.join(', ')}
            </p>
          ) : null}
        </>
      ) : null}

      <div className="flex gap-2">
        <Button asChild>
          <Link href="/master/clients" data-testid="import-done-btn">Готово</Link>
        </Button>
        {!reverted ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={pending} data-testid="import-revert-btn">
                <Undo2 size={16} /> Отменить импорт
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Отменить импорт?</AlertDialogTitle>
                <AlertDialogDescription>
                  Будут удалены только клиенты, созданные этим импортом и без активности с тех пор.
                  Клиенты, которым вы уже создали запись или заметку, останутся.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Назад</AlertDialogCancel>
                <AlertDialogAction onClick={onRevert}>Отменить импорт</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    </div>
  )
}

function Stat({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className="rounded-2xl border border-border-rest p-3">
      <div className={`text-2xl font-semibold ${cls}`}>{value}</div>
      <div className="text-xs text-text-secondary">{label}</div>
    </div>
  )
}

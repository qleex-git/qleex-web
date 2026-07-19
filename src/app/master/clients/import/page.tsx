'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AxiosError } from 'axios'
import { mastersApi } from '@/lib/api'
import { isClientImportEnabled } from '@/lib/features'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Upload, Loader2, ArrowLeft, CheckCircle2, Undo2 } from 'lucide-react'
import type { ClientImportPreview, ClientImportResult, ClientImportRow, ClientImportRowAction } from '@/types/api'

// Matches the backend multipart cap (parser rejects >10MB; Spring rejects >11MB). Client-side check
// is UX-only — the backend is authoritative.
const MAX_BYTES = 10 * 1024 * 1024
const PREVIEW_ROW_LIMIT = 100 // the table can carry up to 10000 rows; show the first 100 to keep the DOM light

// Mirrors what ClientFileParser accepts — it routes on magic bytes, not on the extension, but the
// file picker still needs a list. Keep the two in sync when a parser is added.
const ACCEPT_ATTR = '.csv,.xlsx,.xls,.vcf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/vcard'
const ACCEPT_RE = /\.(csv|xlsx|xls|vcf)$/i

const ACTION_META: Record<ClientImportRowAction, { label: string; cls: string }> = {
  CREATE: { label: 'Создать', cls: 'bg-emerald-50 text-emerald-700' },
  LINK_EXISTING: { label: 'Привязать', cls: 'bg-blue-50 text-blue-700' },
  DUPLICATE_IN_FILE: { label: 'Дубль в файле', cls: 'bg-amber-50 text-amber-700' },
  SKIP: { label: 'Пропустить', cls: 'bg-gray-100 text-gray-500' },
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
        description="Загрузите выгрузку из YCLIENTS / DIKIDI / Арники или контакты телефона — проверьте — импортируйте"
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
  const [file, setFile] = useState<File | null>(null)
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
    setPreview(null)
    setResult(null)
    setReverted(false)
  }

  const runPreview = async () => {
    if (!file) return
    setPending(true)
    try {
      setPreview(await mastersApi.importClientsPreview(file))
    } catch (e) {
      toast.error(errMessage(e, 'Не удалось разобрать файл'))
    } finally {
      setPending(false)
    }
  }

  const runCommit = async (consentConfirmed: boolean) => {
    if (!file) return
    setPending(true)
    try {
      const r = await mastersApi.importClientsCommit(file, idempotencyKey, consentConfirmed)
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
  if (preview) return <PreviewStep preview={preview} pending={pending} onBack={() => setPreview(null)} onCommit={runCommit} />
  return <UploadStep file={file} pending={pending} onPick={pickFile} onPreview={runPreview} />
}

/* ── Step 1: upload ─────────────────────────────────────────────────────────── */

function UploadStep({
  file, pending, onPick, onPreview,
}: { file: File | null; pending: boolean; onPick: (f: File | null) => void; onPreview: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        data-testid="import-dropzone"
        className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border-rest p-8 text-center transition-colors hover:bg-surface-tinted"
      >
        <Upload size={24} className="text-text-secondary" />
        <span className="text-sm font-medium">{file ? file.name : 'Выберите файл'}</span>
        <span className="text-xs text-text-secondary">
          CSV, Excel (.xlsx) или контакты телефона (.vcf) — до 10 МБ
        </span>
        <span className="text-xs text-text-secondary">
          Подойдёт выгрузка из YCLIENTS, DIKIDI, Altegio, Арники или обычная таблица.
          Колонки: Имя, Телефон, Email, Дата рождения, Комментарий (в любом порядке)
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
      <div className="flex gap-2">
        <Button onClick={onPreview} disabled={!file || pending} data-testid="import-preview-btn">
          {pending ? <Loader2 size={16} className="animate-spin" /> : null}
          Проверить файл
        </Button>
        <Button asChild variant="outline">
          <Link href="/master/clients">Отмена</Link>
        </Button>
      </div>
    </div>
  )
}

/* ── Step 2: dry-run preview ────────────────────────────────────────────────── */

function PreviewStep({
  preview, pending, onBack, onCommit,
}: { preview: ClientImportPreview; pending: boolean; onBack: () => void; onCommit: (consent: boolean) => void }) {
  // 152-ФЗ ч. 3 ст. 6 — the master is the оператор ПДн of this list and instructs Qleex to process it
  // on their behalf. Attested here (after they've seen exactly what will be imported), sent with the
  // commit, and recorded in the audit trail with the file's hash. The backend re-checks it.
  const [consent, setConsent] = useState(false)
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Создать" value={preview.toCreate} cls="text-emerald-700" />
        <Stat label="Привязать" value={preview.toLink} cls="text-blue-700" />
        <Stat label="Пропустить" value={preview.toSkip} cls="text-gray-500" />
        <Stat label="С замечаниями" value={preview.degraded} cls="text-amber-700" />
      </div>

      {preview.truncated ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
          Файл большой — обработаны первые {preview.rows.length} из {preview.totalRows} строк.
        </p>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border-rest">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-tinted text-xs text-text-secondary">
            <tr>
              <th className="px-3 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">Имя</th>
              <th className="px-3 py-2 font-medium">Телефон</th>
              <th className="px-3 py-2 font-medium">Действие</th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.slice(0, PREVIEW_ROW_LIMIT).map(row => (
              <PreviewRow key={row.rowNumber} row={row} />
            ))}
          </tbody>
        </table>
        {preview.rows.length > PREVIEW_ROW_LIMIT ? (
          <p className="px-3 py-2 text-xs text-text-secondary">
            …и ещё {preview.rows.length - PREVIEW_ROW_LIMIT} строк
          </p>
        ) : null}
      </div>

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
          onClick={() => onCommit(consent)}
          disabled={pending || !consent || preview.toCreate + preview.toLink === 0}
          data-testid="import-commit-btn"
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : null}
          Импортировать
        </Button>
        <Button onClick={onBack} variant="outline" disabled={pending}>
          <ArrowLeft size={16} /> Другой файл
        </Button>
      </div>
    </div>
  )
}

function PreviewRow({ row }: { row: ClientImportRow }) {
  const meta = ACTION_META[row.action]
  return (
    <tr className="border-t border-border-rest/60">
      <td className="px-3 py-2 text-xs text-text-secondary">{row.rowNumber}</td>
      <td className="px-3 py-2">{row.name ?? <span className="text-text-secondary">—</span>}</td>
      <td className="px-3 py-2 text-text-secondary">{row.phone ?? '—'}</td>
      <td className="px-3 py-2">
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${meta.cls}`}>{meta.label}</span>
        {row.issues.length > 0 ? (
          <span className="ml-2 text-xs text-amber-700" title={row.issues.join('; ')}>⚠ {row.issues[0]}</span>
        ) : null}
      </td>
    </tr>
  )
}

/* ── Step 3: result + revert ────────────────────────────────────────────────── */

function ResultStep({
  result, reverted, pending, onRevert,
}: { result: ClientImportResult; reverted: boolean; pending: boolean; onRevert: () => void }) {
  const skipped = result.skippedExistingAccount + result.skippedDuplicateInFile + result.skippedEmpty
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
        <CheckCircle2 size={18} />
        <span className="text-sm font-medium">
          {reverted ? 'Импорт отменён' : `Импорт завершён — создано клиентов: ${result.created}`}
        </span>
      </div>

      {!reverted ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Создано" value={result.created} cls="text-emerald-700" />
          <Stat label="Привязано" value={result.linked} cls="text-blue-700" />
          <Stat label="Пропущено" value={skipped} cls="text-gray-500" />
          <Stat label="Уже на Qleex" value={result.skippedExistingAccount} cls="text-gray-500" />
        </div>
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

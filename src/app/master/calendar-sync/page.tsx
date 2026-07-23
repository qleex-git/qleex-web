'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { notFound } from 'next/navigation'
import { isCalendarSyncEnabled } from '@/lib/features'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { CalendarSync, Loader2, Trash2, RefreshCw, ShieldCheck, ShieldAlert, AlertCircle } from 'lucide-react'
import type { CalendarProvider, CalendarSyncDirection, CalendarSyncAccount, ConnectCalendarRequest } from '@/types/api'

const PROVIDERS: { value: CalendarProvider; label: string; ru: boolean }[] = [
  { value: 'YANDEX_360', label: 'Яндекс 360', ru: true },
  { value: 'APPLE_ICLOUD', label: 'Apple iCloud', ru: false },
  { value: 'GENERIC_CALDAV', label: 'Другой CalDAV', ru: false },
]

const DIRECTIONS: { value: CalendarSyncDirection; label: string }[] = [
  { value: 'BOTH', label: 'В обе стороны' },
  { value: 'PULL', label: 'Только импорт занятости' },
  { value: 'PUSH', label: 'Только публикация броней' },
]

const PROVIDER_LABEL: Record<CalendarProvider, string> = {
  YANDEX_360: 'Яндекс 360', APPLE_ICLOUD: 'Apple iCloud', GOOGLE: 'Google', GENERIC_CALDAV: 'CalDAV',
}

/** Last-synced label, guarding against an absent or malformed timestamp. */
function SyncedAtLabel({ iso }: { iso?: string }) {
  if (!iso) return <>Ещё не синхронизировано</>
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return <>Ещё не синхронизировано</>
  return <>Синхронизировано {d.toLocaleString('ru-RU')}</>
}

export default function CalendarSyncPage() {
  if (!isCalendarSyncEnabled()) notFound()

  const qc = useQueryClient()
  const { data: accounts, isLoading } = useQuery({
    queryKey: ['calendar-sync'],
    queryFn: () => mastersApi.listCalendarSync().then((r) => r.data.data ?? []),
    staleTime: 30_000,
  })

  const [form, setForm] = useState<ConnectCalendarRequest>({ provider: 'YANDEX_360', direction: 'BOTH', secret: '', caldavUrl: '', username: '' })
  const [disconnectTargetId, setDisconnectTargetId] = useState<string | null>(null)
  const selectedProvider = PROVIDERS.find((p) => p.value === form.provider)

  const connectMutation = useMutation({
    mutationFn: (data: ConnectCalendarRequest) => mastersApi.connectCalendarSync(data).then((r) => r.data.data),
    onSuccess: (acc) => {
      qc.invalidateQueries({ queryKey: ['calendar-sync'] })
      setForm({ provider: 'YANDEX_360', direction: 'BOTH', secret: '', caldavUrl: '', username: '' })
      if (acc?.status === 'ERROR') toast.error(`Не удалось синхронизировать: ${acc.lastError ?? 'проверьте данные'}`)
      else toast.success('Календарь подключён')
    },
    onError: (e: unknown) => toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Ошибка подключения'),
  })

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => mastersApi.disconnectCalendarSync(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['calendar-sync'] }); toast.success('Календарь отключён') },
    onError: () => toast.error('Не удалось отключить'),
  })

  const syncMutation = useMutation({
    mutationFn: (id: string) => mastersApi.syncCalendarNow(id).then((r) => r.data.data),
    onSuccess: (out) => {
      qc.invalidateQueries({ queryKey: ['calendar-sync'] })
      if (out?.status === 'ERROR') toast.error(`Ошибка синхронизации: ${out.error ?? ''}`)
      else toast.success(`Синхронизировано: +${out?.inserted ?? 0} / −${out?.deleted ?? 0}`)
    },
    onError: () => toast.error('Не удалось синхронизировать'),
  })

  function handleConnect(e: React.FormEvent) {
    e.preventDefault()
    if (!form.secret.trim()) { toast.error('Введите пароль приложения'); return }
    if (form.provider !== 'GOOGLE' && !form.caldavUrl?.trim()) { toast.error('Введите адрес CalDAV-коллекции'); return }
    connectMutation.mutate(form)
  }

  return (
    <div className="space-y-5" data-testid="calendar-sync-page">
      <PageHeader title="Внешние календари" />

      <p className="text-sm text-text-muted">
        Подключите свой календарь (Яндекс 360, Apple), чтобы занятость в нём блокировала ваше время в
        Qleex, а брони Qleex появлялись там же.
      </p>

      {/* 152-ФЗ notice */}
      <div className="flex items-start gap-2 rounded-xl border border-state-warning/30 bg-state-warning/10 p-3 text-xs text-state-warning" data-testid="pii-notice">
        <ShieldAlert size={16} className="mt-0.5 shrink-0" />
        <span>
          В иностранные календари (Apple, Google) отправляется только «Занято» — без имени и данных
          клиента. Полная информация о брони публикуется только в российские календари (Яндекс 360).
        </span>
      </div>

      {/* Connected list */}
      {isLoading ? (
        <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-text-muted" /></div>
      ) : accounts && accounts.length > 0 ? (
        <ul className="space-y-2" data-testid="calendar-sync-list">
          {accounts.map((a: CalendarSyncAccount) => (
            <Card asChild key={a.id} variant="flat" padding="none" className="flex-row items-center gap-3 rounded-xl p-3">
            <li data-testid="calendar-sync-row">
              <CalendarSync size={18} className="shrink-0 text-text-secondary" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  {PROVIDER_LABEL[a.provider]}
                  {a.piiLocality === 'RU_RESIDENT'
                    ? <span className="inline-flex items-center gap-0.5 text-xs text-state-success"><ShieldCheck size={11} /> РФ</span>
                    : <span className="inline-flex items-center gap-0.5 text-xs text-state-warning"><ShieldAlert size={11} /> «Занято»</span>}
                </p>
                <p className="truncate text-xs text-text-muted">
                  {a.status === 'ERROR'
                    ? <span className="text-state-error" data-testid="sync-error">Ошибка: {a.lastError ?? 'проверьте данные'}</span>
                    : <SyncedAtLabel iso={a.lastSyncedAt} />}
                </p>
              </div>
              {(() => {
                // Per-row pending state: gate on the mutation's `variables` so syncing/disconnecting one
                // row doesn't spin/disable every other row's buttons (the mutations are shared).
                const syncing = syncMutation.isPending && syncMutation.variables === a.id
                const disconnecting = disconnectMutation.isPending && disconnectMutation.variables === a.id
                return (
                  <>
                    <button onClick={() => syncMutation.mutate(a.id)} disabled={syncing} aria-label="Синхронизировать"
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-tinted disabled:opacity-50" data-testid="sync-btn">
                      <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
                    </button>
                    <button onClick={() => setDisconnectTargetId(a.id)} disabled={disconnecting} aria-label="Отключить"
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-state-error hover:bg-state-error/10 disabled:opacity-50" data-testid="disconnect-btn">
                      <Trash2 size={14} />
                    </button>
                  </>
                )
              })()}
            </li>
            </Card>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-text-muted" data-testid="calendar-sync-empty">
          <AlertCircle className="h-6 w-6 text-text-placeholder" />
          Нет подключённых календарей.
        </div>
      )}

      {/* Connect form */}
      <form onSubmit={handleConnect} className="space-y-3 rounded-2xl border border-border-rest bg-surface-tinted p-4" data-testid="connect-form">
        <p className="text-sm font-semibold text-foreground">Подключить календарь</p>

        {/* Radix trigger is a <button>, so the caption is a plain span + aria-labelledby
            (a wrapping <label htmlFor> would re-dispatch the click onto the trigger). */}
        <div className="block text-xs font-medium text-text-secondary">
          <span id="cs-provider-label">Сервис</span>
          <Select value={form.provider} onValueChange={(v) => setForm({ ...form, provider: v as CalendarProvider })}>
            <SelectTrigger id="cs-provider" aria-labelledby="cs-provider-label" data-testid="provider-select"
              className="mt-1 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROVIDERS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}{p.ru ? ' (РФ)' : ''}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <label htmlFor="cs-url" className="block text-xs font-medium text-text-secondary">
          Адрес CalDAV-коллекции
          <input id="cs-url" aria-label="Адрес CalDAV-коллекции" value={form.caldavUrl ?? ''} onChange={(e) => setForm({ ...form, caldavUrl: e.target.value })}
            placeholder="https://caldav.yandex.ru/calendars/you/events-default/"
            className="mt-1 w-full rounded-xl border border-border-rest bg-card px-3 py-2 text-sm" data-testid="caldav-url" />
        </label>

        <label htmlFor="cs-username" className="block text-xs font-medium text-text-secondary">
          Логин (email)
          <input id="cs-username" aria-label="Логин" value={form.username ?? ''} onChange={(e) => setForm({ ...form, username: e.target.value })}
            autoComplete="username"
            className="mt-1 w-full rounded-xl border border-border-rest bg-card px-3 py-2 text-sm" data-testid="username" />
        </label>

        <label htmlFor="cs-secret" className="block text-xs font-medium text-text-secondary">
          Пароль приложения
          <input id="cs-secret" aria-label="Пароль приложения" type="password" value={form.secret} onChange={(e) => setForm({ ...form, secret: e.target.value })}
            autoComplete="off"
            className="mt-1 w-full rounded-xl border border-border-rest bg-card px-3 py-2 text-sm" data-testid="secret" />
          <span className="mt-1 block text-xs font-normal text-text-muted">
            Создайте отдельный пароль приложения в настройках {selectedProvider?.label ?? 'календаря'} — не основной пароль.
          </span>
        </label>

        <div className="block text-xs font-medium text-text-secondary">
          <span id="cs-direction-label">Направление</span>
          <Select value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v as CalendarSyncDirection })}>
            <SelectTrigger id="cs-direction" aria-labelledby="cs-direction-label" data-testid="direction-select"
              className="mt-1 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIRECTIONS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <button type="submit" disabled={connectMutation.isPending} data-testid="connect-submit"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
          {connectMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Подключить
        </button>
      </form>

      {/* Disconnect confirmation (Radix AlertDialog — project convention over window.confirm). */}
      <AlertDialog open={disconnectTargetId !== null} onOpenChange={(o) => { if (!o) setDisconnectTargetId(null) }}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold">Отключить календарь?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-text-secondary">
              Импортированные из него блоки занятости будут удалены. Брони Qleex останутся.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl font-semibold">Отмена</AlertDialogCancel>
            <AlertDialogAction
              data-testid="disconnect-confirm"
              onClick={() => { if (disconnectTargetId) disconnectMutation.mutate(disconnectTargetId); setDisconnectTargetId(null) }}
              className="rounded-xl bg-state-error-solid font-semibold text-white hover:bg-state-error-solid/90"
            >
              Отключить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

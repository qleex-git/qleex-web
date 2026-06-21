'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { Search, Loader2, User, UserPlus, Check, Sparkles, X } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { TimeInput } from '@/components/master/TimeInput'
import { useClients } from '@/hooks/useClientCrm'
import { useDebounce } from '@/hooks/useDebounce'
import { useWalkInBooking, useClientLookup } from '@/hooks/useWalkIn'
import { cn } from '@/lib/utils'
import type { MasterService } from '@/types/api'

type PickerMode = 'existing' | 'new'
interface SelectedClient {
  kind: 'existing' | 'new'
  clientId?: string
  name?: string
  phone?: string
  lastServiceId?: string
}

interface WalkInBookingSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-filled start time from a slot tap / idle-gap "Fill". */
  startsAt: Date | null
  /** The master's own bookable services. */
  services: MasterService[]
  /** C1 «Записать»: pre-select this client (from the client card) + their last service. */
  presetClient?: { clientId: string; name?: string; lastServiceId?: string } | null
}

/**
 * Solo-master walk-in quick-add (B6). The client is physically present: pick an existing client
 * or enter a phone (+ optional name) that find-or-creates a stub. Typing a returning client's
 * phone surfaces a "Это …?" chip and pre-selects their last service → returning walk-in in a few taps.
 */
export function WalkInBookingSheet({ open, onOpenChange, startsAt, services, presetClient }: WalkInBookingSheetProps) {
  const walkIn = useWalkInBooking()

  const [time, setTime] = useState('10:00')
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [additionalServiceIds, setAdditionalServiceIds] = useState<string[]>([])
  const [mode, setMode] = useState<PickerMode>('existing')
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [selected, setSelected] = useState<SelectedClient | null>(null)
  const [notifyClient, setNotifyClient] = useState(false)

  // Full reset whenever a new slot opens the sheet (it stays mounted across taps).
  // A presetClient (C1 «Записать» from the client card) pre-selects the client + their
  // last service so the master just confirms the time.
  /* eslint-disable react-hooks/set-state-in-effect -- prop-driven sheet reset */
  useEffect(() => {
    if (!open) return // only (re)seed while the sheet is open; ignore background prop churn
    setTime(startsAt ? format(startsAt, 'HH:mm') : '10:00')
    setMode('existing')
    setQuery(''); setNewName(''); setNewPhone('')
    setNotifyClient(false)
    setAdditionalServiceIds([])
    if (presetClient) {
      setSelected({ kind: 'existing', clientId: presetClient.clientId, name: presetClient.name ?? 'Клиент', lastServiceId: presetClient.lastServiceId })
      setServiceId(presetClient.lastServiceId && services.some((s) => s.id === presetClient.lastServiceId) ? presetClient.lastServiceId : null)
    } else {
      setSelected(null)
      setServiceId(null)
    }
  }, [open, startsAt, presetClient, services])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Existing-client search (recent in the empty state, name/phone filter otherwise).
  const debouncedQuery = useDebounce(query, 250)
  const { data: clientsPage } = useClients(
    debouncedQuery.length >= 2 ? { q: debouncedQuery, size: 8 } : { size: 6 },
  )
  const clients = clientsPage?.content ?? []

  // Dup-detection on the "new client" phone → returning client.
  const debouncedPhone = useDebounce(newPhone, 350)
  const { data: dup } = useClientLookup(mode === 'new' ? debouncedPhone : null)

  const computedStartsAt = useMemo(() => {
    if (!startsAt) return null
    const [h, m] = time.split(':').map(Number)
    if (h == null || Number.isNaN(h)) return null
    const d = new Date(startsAt)
    d.setHours(h, m ?? 0, 0, 0)
    return d.toISOString()
  }, [startsAt, time])

  // T0.5 — combo walk-in: a primary service + optional additional services. The backend already
  // accepts additionalServiceIds (ServiceBundleResolver sums duration + price).
  const chosenServices = useMemo(() => {
    const ids = [serviceId, ...additionalServiceIds].filter((x): x is string => !!x)
    return ids.map((id) => services.find((s) => s.id === id)).filter((s): s is MasterService => !!s)
  }, [serviceId, additionalServiceIds, services])
  const availableToAdd = useMemo(
    () => services.filter((s) => s.id !== serviceId && !additionalServiceIds.includes(s.id)),
    [services, serviceId, additionalServiceIds],
  )
  const totalDuration = chosenServices.reduce((sum, s) => sum + s.durationMinutes, 0)
  const totalPrice = chosenServices.reduce((sum, s) => sum + s.price, 0)

  function pickExisting(c: { clientId: string; name?: string }, lastServiceId?: string) {
    setSelected({ kind: 'existing', clientId: c.clientId, name: c.name ?? 'Клиент', lastServiceId })
    if (lastServiceId && services.some((s) => s.id === lastServiceId)) setServiceId(lastServiceId)
  }

  const canSubmit = !!serviceId && !!computedStartsAt && !!selected && !walkIn.isPending

  function handleSubmit() {
    if (!canSubmit || !computedStartsAt || !serviceId || !selected) return
    const base = { serviceId, startsAt: computedStartsAt, notifyClient, additionalServiceIds: additionalServiceIds.length ? additionalServiceIds : undefined }
    const payload = selected.kind === 'existing'
      ? { ...base, clientId: selected.clientId }
      : { ...base, clientName: selected.name?.trim() || undefined, clientPhone: selected.phone }
    walkIn.mutate(payload, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Запись вживую" context="walk-in-booking">
      <div className="space-y-4 py-2">
        {/* Time */}
        <Field label="Время">
          <div className="flex items-center gap-2">
            <TimeInput id="walkin-time" value={time} onChange={setTime} step={15} aria-label="Время записи" />
            {startsAt && <span className="text-xs text-muted-foreground">{format(startsAt, 'd MMMM, EEEE', { locale: ru })}</span>}
          </div>
        </Field>

        {/* Service(s) — primary + optional additional (combo walk-in) */}
        <Field label="Услуги">
          {services.length === 0 ? (
            <p className="text-sm text-muted-foreground">Сначала добавьте услуги в профиль</p>
          ) : (
            <div className="space-y-1.5">
              <select
                value={serviceId ?? ''}
                onChange={(e) => {
                  const id = e.target.value || null
                  // Preserve the previous primary as an additional service so changing the primary
                  // never silently drops an already-selected service; de-dup the newly-picked id.
                  setAdditionalServiceIds((prev) => {
                    const without = prev.filter((x) => x !== id)
                    return serviceId && serviceId !== id ? [serviceId, ...without] : without
                  })
                  setServiceId(id)
                }}
                aria-label="Услуга"
                className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Выберите услугу</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.title} — {s.durationMinutes} мин · {s.price} ₽</option>
                ))}
              </select>

              {additionalServiceIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {additionalServiceIds.map((id) => {
                    const s = services.find((x) => x.id === id)
                    if (!s) return null
                    return (
                      <span key={id} className="inline-flex items-center gap-1 rounded-full bg-surface-tinted px-2.5 py-1 text-[12px] font-medium">
                        {s.title}
                        <button
                          type="button"
                          aria-label={`Убрать услугу: ${s.title}`}
                          onClick={() => setAdditionalServiceIds((prev) => prev.filter((x) => x !== id))}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    )
                  })}
                </div>
              )}

              {serviceId && availableToAdd.length > 0 && (
                <select
                  value=""
                  onChange={(e) => { if (e.target.value) setAdditionalServiceIds((prev) => [...prev, e.target.value]) }}
                  aria-label="Добавить услугу"
                  className="w-full rounded-lg border border-dashed border-border-rest bg-transparent px-3 py-2 text-sm text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">+ Добавить услугу</option>
                  {availableToAdd.map((s) => (
                    <option key={s.id} value={s.id}>{s.title} — {s.durationMinutes} мин · {s.price} ₽</option>
                  ))}
                </select>
              )}

              {chosenServices.length > 1 && (
                <p className="text-[12px] text-text-muted">Итого: {totalDuration} мин · {totalPrice.toLocaleString('ru-RU')} ₽</p>
              )}
            </div>
          )}
        </Field>

        {/* Client */}
        <Field label="Клиент">
          {selected ? (
            <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
              <span className="flex items-center gap-2 text-sm font-medium">
                <Check size={14} className="text-primary" />
                {selected.name || selected.phone || 'Новый клиент'}
              </span>
              <button type="button" aria-label={`Изменить клиента: ${selected.name || selected.phone || ''}`} onClick={() => setSelected(null)} className="text-xs text-muted-foreground hover:text-foreground">Изменить</button>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Mode toggle */}
              <div className="flex gap-1.5" role="group" aria-label="Тип клиента">
                <ModeChip active={mode === 'existing'} onClick={() => setMode('existing')} icon={<User size={13} />}>Из базы</ModeChip>
                <ModeChip active={mode === 'new'} onClick={() => setMode('new')} icon={<UserPlus size={13} />}>Новый</ModeChip>
              </div>

              {mode === 'existing' ? (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Поиск по имени"
                      aria-label="Поиск клиента"
                      className="w-full rounded-lg border border-border-rest bg-transparent pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="max-h-44 space-y-0.5 overflow-y-auto">
                    {query.length < 2 && <p className="px-1 pt-1 text-[11px] text-text-muted">Недавние клиенты</p>}
                    {clients.map((c) => (
                      <ClientRow
                        key={c.clientId}
                        name={c.name}
                        avatarUrl={c.avatarUrl}
                        visits={c.totalVisits}
                        lastServiceTitle={c.lastServiceId ? services.find((s) => s.id === c.lastServiceId)?.title : undefined}
                        onClick={() => pickExisting(c, c.lastServiceId ?? undefined)}
                      />
                    ))}
                    {clients.length === 0 && <p className="px-1 py-2 text-sm text-muted-foreground">Не найдено</p>}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="Телефон (+7…)"
                    inputMode="tel"
                    aria-label="Телефон клиента"
                    className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  {/* Returning-client suggestion */}
                  {dup && (
                    <button
                      type="button"
                      onClick={() => pickExisting({ clientId: dup.clientId, name: dup.name }, dup.lastServiceId)}
                      className="flex w-full items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-50 px-3 py-2 text-left text-sm"
                    >
                      <Sparkles size={14} className="shrink-0 text-emerald-600" />
                      <span>
                        Это <b>{dup.name ?? 'клиент'}</b>?
                        {dup.lastVisitAt && <span className="text-text-muted"> · был {format(new Date(dup.lastVisitAt), 'd MMM', { locale: ru })}</span>}
                      </span>
                    </button>
                  )}
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Имя (необязательно)"
                    aria-label="Имя клиента"
                    className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <button
                    type="button"
                    disabled={newPhone.replace(/\D/g, '').length < 10}
                    onClick={() => setSelected({ kind: 'new', name: newName, phone: newPhone })}
                    className={cn(
                      'w-full rounded-lg py-2 text-sm font-medium transition-colors',
                      newPhone.replace(/\D/g, '').length >= 10 ? 'bg-surface-tinted hover:bg-border-rest/40' : 'bg-surface-tinted text-muted-foreground cursor-not-allowed',
                    )}
                  >
                    Использовать этот телефон
                  </button>
                </div>
              )}
            </div>
          )}
        </Field>

        {/* Notify — only meaningful for an existing (consented) client */}
        {selected?.kind === 'existing' && (
          <label htmlFor="walkin-notify" className="flex items-center gap-2 text-sm text-text-muted">
            <input
              id="walkin-notify"
              type="checkbox"
              aria-label="Уведомить клиента"
              checked={notifyClient}
              onChange={(e) => setNotifyClient(e.target.checked)}
            />
            Уведомить клиента
          </label>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className={cn(
            'w-full rounded-xl py-3 text-sm font-semibold transition-colors',
            canSubmit ? 'bg-primary text-white hover:bg-primary/90' : 'bg-surface-tinted text-muted-foreground cursor-not-allowed',
          )}
        >
          {walkIn.isPending ? <Loader2 size={16} className="mx-auto animate-spin" /> : 'Создать запись'}
        </button>
      </div>
    </ResponsiveSheet>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-text-muted">{label}</p>
      {children}
    </div>
  )
}

function ModeChip({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors',
        active ? 'bg-primary text-white' : 'bg-surface-tinted text-muted-foreground hover:text-foreground',
      )}
    >
      {icon}{children}
    </button>
  )
}

function ClientRow({ name, avatarUrl, visits, lastServiceTitle, onClick }: { name?: string; avatarUrl?: string; visits: number; lastServiceTitle?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-tinted">
      {avatarUrl ? (
        <Image src={avatarUrl} alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover" />
      ) : (
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">{(name ?? '?').charAt(0)}</div>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name ?? 'Клиент'}</span>
        {/* T0.6 — rebook hint: the client's last service is pre-selected on tap. */}
        {lastServiceTitle && <span className="block truncate text-[10px] text-muted-foreground">↻ {lastServiceTitle}</span>}
      </span>
      {visits > 0 && <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{visits} виз.</span>}
    </button>
  )
}

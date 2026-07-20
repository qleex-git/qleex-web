'use client'

import { useState } from 'react'
import Image from 'next/image'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { Search, User, UserPlus, Check, Sparkles, AlertTriangle } from 'lucide-react'
import { useClients } from '@/hooks/useClientCrm'
import { useDebounce } from '@/hooks/useDebounce'
import { useClientLookup } from '@/hooks/useWalkIn'
import { isOffPlatformBookEnabled } from '@/lib/features'
import { cn } from '@/lib/utils'

export interface SelectedClient {
  kind: 'existing' | 'new'
  clientId?: string
  name?: string
  phone?: string
  lastServiceId?: string
}

interface ClientPickerProps {
  selected: SelectedClient | null
  onSelect: (client: SelectedClient | null) => void
  /** Resolve a service title for the rebook hint on existing-client rows (optional). */
  lastServiceTitleFor?: (serviceId: string) => string | undefined
  /**
   * Offline / walk-in mode: the client is physically present, so the **name is the required
   * identifier and the phone is optional** — and the name field is shown first. Used by the
   * «Запись вживую» sheet. Default (false) keeps the phone-first behavior for the salon quick-add.
   */
  offline?: boolean
}

/**
 * Shared client selector for the walk-in / salon quick-add sheets (T0.4). Pick an existing
 * client (search by name or phone) OR a new client by phone (+ optional name) that the backend
 * find-or-creates as a stub. Typing a returning client's phone surfaces a "Это …?" chip and
 * carries their last service for one-tap rebook (T0.6). Selection is controlled by the parent;
 * the search/mode/phone inputs are local.
 */
export function ClientPicker({ selected, onSelect, lastServiceTitleFor, offline = false }: ClientPickerProps) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const offPlatformEnabled = isOffPlatformBookEnabled() // T1.1 — allow a name-only (no-phone) client

  const debouncedQuery = useDebounce(query, 250)
  const { data: clientsPage } = useClients(debouncedQuery.length >= 2 ? { q: debouncedQuery, size: 8 } : { size: 6 })
  const clients = clientsPage?.content ?? []

  const debouncedPhone = useDebounce(newPhone, 350)
  const { data: dup } = useClientLookup(mode === 'new' ? debouncedPhone : null)

  // Existing picks (and any committed selection in the salon flow) collapse to a confirmed chip.
  // In the offline walk-in the new client is committed live as you type, so it stays editable.
  if (selected && !(offline && selected.kind === 'new')) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Check size={14} className="text-primary" />
          {selected.name || selected.phone || 'Новый клиент'}
        </span>
        <button
          type="button"
          aria-label={`Изменить клиента: ${selected.name || selected.phone || ''}`}
          onClick={() => onSelect(null)}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Изменить
        </button>
      </div>
    )
  }

  // New-client fields — defined once, then ordered per mode below (offline = name-first).
  const phoneValid = newPhone.replace(/\D/g, '').length >= 10
  // Offline only: commit the typed draft to the parent live (no confirm tap). Empty name ⇒ no
  // selection, so «Создать запись» stays disabled until a name is entered (name is mandatory).
  const emitNew = (name: string, phone: string) => {
    const trimmed = name.trim()
    const digits = phone.replace(/\D/g, '')
    onSelect(trimmed ? { kind: 'new', name: trimmed, phone: digits.length >= 10 ? phone : undefined } : null)
  }
  const nameInput = (
    <input
      value={newName}
      onChange={(e) => { setNewName(e.target.value); if (offline) emitNew(e.target.value, newPhone) }}
      placeholder={offline ? 'Имя' : 'Имя (необязательно)'}
      aria-label="Имя клиента"
      maxLength={120}
      className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
    />
  )
  const phoneInput = (
    <input
      value={newPhone}
      onChange={(e) => { setNewPhone(e.target.value); if (offline) emitNew(newName, e.target.value) }}
      placeholder={offline ? 'Телефон (+7…) — необязательно' : 'Телефон (+7…)'}
      inputMode="tel"
      aria-label="Телефон клиента"
      className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
    />
  )
  // Phone-driven dup-detection: surfaces a returning client (+ deposit-risk badge) regardless of
  // field order, so the master can pick the existing record instead of creating a duplicate stub.
  const dupBlock = dup && (
    <>
      <button
        type="button"
        onClick={() => onSelect({ kind: 'existing', clientId: dup.clientId, name: dup.name ?? 'Клиент', lastServiceId: dup.lastServiceId ?? undefined })}
        className="flex w-full items-center gap-2 rounded-lg border border-state-success/30 bg-state-success/10 px-3 py-2 text-left text-sm"
      >
        <Sparkles size={14} className="shrink-0 text-state-success" />
        <span>
          Это <b>{dup.name ?? 'клиент'}</b>?
          {dup.lastVisitAt && <span className="text-text-muted"> · был {format(new Date(dup.lastVisitAt), 'd MMM', { locale: ru })}</span>}
        </span>
      </button>
      {/* feature #1 «Депозит по риску» — reliability badge. Shown only when the backend feature
          is on (the fields are null otherwise) and the client is not LOW-risk. */}
      {dup.reliabilityRisk && dup.reliabilityRisk !== 'LOW' && (
        <div className={cn(
          'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs',
          dup.reliabilityRisk === 'HIGH' ? 'bg-state-error/5 text-state-error' : 'bg-state-warning/10 text-state-warning',
        )}>
          <AlertTriangle size={13} className="shrink-0" />
          <span>
            {dup.reliabilityRisk === 'HIGH' ? 'Высокий риск неявки' : 'Средний риск неявки'}
            {(dup.noShowCount ?? 0) > 0 && ` · неявок: ${dup.noShowCount}`}
            {(dup.lateCancelCount ?? 0) > 0 && ` · отмен: ${dup.lateCancelCount}`}
            {(dup.recommendedDepositPercent ?? 0) > 0 && ` · депозит ${dup.recommendedDepositPercent}%`}
          </span>
        </div>
      )}
    </>
  )

  return (
    <div className="space-y-2">
      <div className="flex gap-1.5" role="group" aria-label="Тип клиента">
        <ModeChip active={mode === 'existing'} onClick={() => { setMode('existing'); if (offline) onSelect(null) }} icon={<User size={13} />}>Из базы</ModeChip>
        <ModeChip active={mode === 'new'} onClick={() => { setMode('new'); if (offline) emitNew(newName, newPhone) }} icon={<UserPlus size={13} />}>Новый</ModeChip>
      </div>

      {mode === 'existing' ? (
        <div className="space-y-1.5">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по имени или телефону"
              aria-label="Поиск клиента"
              className="w-full rounded-lg border border-border-rest bg-transparent pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div className="max-h-44 space-y-0.5 overflow-y-auto">
            {query.length < 2 && <p className="px-1 pt-1 text-xs text-text-muted">Недавние клиенты</p>}
            {clients.map((c) => (
              <ClientRow
                key={c.clientId}
                name={c.name}
                avatarUrl={c.avatarUrl}
                visits={c.totalVisits}
                lastServiceTitle={c.lastServiceId ? lastServiceTitleFor?.(c.lastServiceId) : undefined}
                onClick={() => onSelect({ kind: 'existing', clientId: c.clientId, name: c.name ?? 'Клиент', lastServiceId: c.lastServiceId ?? undefined })}
              />
            ))}
            {clients.length === 0 && <p className="px-1 py-2 text-sm text-muted-foreground">Не найдено</p>}
          </div>
        </div>
      ) : offline ? (
        // Offline / walk-in: name required (first), phone optional — committed live as you type, so
        // there's no extra confirm button; «Создать запись» finalises straight from these fields.
        <div className="space-y-2">
          {nameInput}
          {phoneInput}
          {dupBlock}
        </div>
      ) : (
        // Default (salon quick-add): phone is the required identifier, name optional — phone first.
        <div className="space-y-2">
          {phoneInput}
          {dupBlock}
          {nameInput}
          <button
            type="button"
            disabled={!phoneValid}
            onClick={() => onSelect({ kind: 'new', name: newName, phone: newPhone })}
            className={cn(
              'w-full rounded-lg py-2 text-sm font-medium transition-colors',
              phoneValid ? 'bg-surface-tinted hover:bg-border-rest/40' : 'bg-surface-tinted text-muted-foreground cursor-not-allowed',
            )}
          >
            Использовать этот телефон
          </button>
          {offPlatformEnabled && !phoneValid && newName.trim().length > 0 && (
            <button
              type="button"
              onClick={() => onSelect({ kind: 'new', name: newName.trim(), phone: undefined })}
              className="w-full rounded-lg py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Сохранить без телефона: {newName.trim()}
            </button>
          )}
        </div>
      )}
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
        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors',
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
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-2xs font-bold text-primary">{(name ?? '?').charAt(0)}</div>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name ?? 'Клиент'}</span>
        {lastServiceTitle && <span className="block truncate text-2xs text-muted-foreground">↻ {lastServiceTitle}</span>}
      </span>
      {visits > 0 && <span className="ml-auto shrink-0 text-2xs text-muted-foreground">{visits} виз.</span>}
    </button>
  )
}

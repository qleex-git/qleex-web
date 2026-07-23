'use client'

import { Suspense, useState, useMemo, useCallback, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import axios from 'axios'
import dynamic from 'next/dynamic'
import { useSearchParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useInfiniteClients, useBirthdays } from '@/hooks/useClientCrm'
import { SEGMENT_META, SORT_OPTIONS, formatRubles } from '@/lib/crm'
import { TagsManager } from '@/components/master/TagsManager'
import { Search, Settings, Star, Clock, Cake, ChevronDown, ChevronUp, Users, Download, Upload } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import Link from 'next/link'
import { isClientImportEnabled } from '@/lib/features'
import { useStepUp } from '@/hooks/useStepUp'
import { StepUpModal } from '@/components/auth/StepUpModal'
import { EmptyState } from '@/components/shared/EmptyState'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { toast } from 'sonner'
import { SalonClientsPage } from '@/components/master/clients/SalonClientsPage'
import { useDebounce } from '@/hooks/useDebounce'
import type { ClientSegment, ClientSort, MasterClient } from '@/types/api'

// Lazy — the 4-tab client card is heavy; only load it when a row is tapped.
const ClientCardSheet = dynamic(
  () => import('@/components/master/ClientCardSheet').then(m => ({ default: m.ClientCardSheet })),
)
const WalkInBookingSheet = dynamic(
  () => import('@/components/master/calendar/WalkInBookingSheet').then(m => ({ default: m.WalkInBookingSheet })),
)

const SEGMENT_FILTERS: { value: ClientSegment | ''; label: string }[] = [
  { value: '', label: 'Все' },
  { value: 'NEW', label: 'Новые' },
  { value: 'RETURNING', label: 'Возвращаются' },
  { value: 'LOYAL', label: 'Постоянные' },
  { value: 'LAPSED', label: 'Давно не были' },
]

/**
 * Trigger a file download from an in-memory blob.
 *
 * Centralised because the two export handlers and the import-template button all need the same three
 * non-obvious details: the anchor must be IN the document for some engines to fire the download, and
 * the object URL must be revoked in a LATER tick — revoking it in the same tick as click() cancels a
 * download that click() has only queued, which shows up as "nothing happened" (worse for the binary
 * xlsx than for a text CSV, where a truncated file at least looks broken).
 */
function downloadBlob(data: BlobPart, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export default function ClientsPage() {
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  if (profileLoading) {
    return (
      <div className="space-y-5">
        <div className="h-8 w-40 rounded-xl motion-shimmer" />
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-24 rounded-2xl motion-shimmer" />)}
        </div>
      </div>
    )
  }

  if (profile?.profileType === 'SALON_OWNER') return <SalonClientsPage />
  // IndividualClientsPage uses useSearchParams(); App Router requires a
  // Suspense boundary so the search-params subscription never suspends
  // the whole page tree.
  return (
    <Suspense fallback={<div className="h-24 rounded-2xl motion-shimmer" />}>
      <IndividualClientsPage />
    </Suspense>
  )
}

function IndividualClientsPage() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [segment, setSegment] = useState<ClientSegment | ''>((searchParams.get('segment') as ClientSegment) ?? '')
  const [sort, setSort] = useState<ClientSort>((searchParams.get('sort') as ClientSort) ?? 'LAST_VISIT_DESC')
  const [tagsOpen, setTagsOpen] = useState(false)
  const [bdayOpen, setBdayOpen] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [exportingFull, setExportingFull] = useState(false)
  // Step-up coordination for the FULL unmasked export (sensitive bulk PII → fresh re-auth).
  const stepUp = useStepUp()
  const [selectedClient, setSelectedClient] = useState<MasterClient | null>(null)
  const [cardOpen, setCardOpen] = useState(false)

  // C1 «Записать» — walk-in pre-filled for a client picked from the CRM.
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false,
  })
  const [walkInClient, setWalkInClient] = useState<MasterClient | null>(null)
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [walkInTime, setWalkInTime] = useState<Date | null>(null)
  // Stable ref so the WalkInBookingSheet reset effect isn't re-fired by a fresh `[]`.
  const walkInServices = useMemo(() => profile?.services ?? [], [profile?.services])
  // Stabilise the preset object: an inline literal re-fires WalkInBookingSheet's reset effect on
  // every parent re-render (e.g. clients query refetch on focus) and wipes in-progress edits.
  const walkInPreset = useMemo(
    () => (walkInClient ? { clientId: walkInClient.clientId, name: walkInClient.name, lastServiceId: walkInClient.lastServiceId ?? undefined } : null),
    [walkInClient],
  )

  const openClientCard = useCallback((client: MasterClient) => {
    setSelectedClient(client)
    setCardOpen(true)
  }, [])

  const handleBookClient = useCallback((client: MasterClient) => {
    setCardOpen(false)
    setWalkInClient(client)
    setWalkInTime(new Date())
    setWalkInOpen(true)
  }, [])

  const debouncedSearch = useDebounce(search, 300)

  const params = useMemo(() => ({
    q: debouncedSearch || undefined, segment: segment || undefined, sort,
  }), [debouncedSearch, segment, sort])

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteClients(params)
  const { data: birthdays } = useBirthdays(7)
  const clients = useMemo(() => data?.pages.flatMap((p) => p.content) ?? [], [data])

  const updateUrl = useCallback((updates: Record<string, string>) => {
    const sp = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([k, v]) => v ? sp.set(k, v) : sp.delete(k))
    sp.delete('page')
    router.replace(`?${sp.toString()}`, { scroll: false })
  }, [searchParams, router])

  useEffect(() => { updateUrl({ q: debouncedSearch || '' }) }, [debouncedSearch, updateUrl])

  async function handleExport() {
    setExporting(true)
    try {
      const res = await mastersApi.exportClients()
      downloadBlob(res.data, `clients_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv')
      toast.success('Экспорт загружен')
    } catch (err: unknown) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      if (status === 409) toast.error('Экспорт доступен раз в час')
      else toast.error('Ошибка экспорта')
    } finally { setExporting(false) }
  }

  // FULL unmasked export ("no lock-in"). The download MUST run inside runWithStepUp: the modal
  // plants a fresh OTP re-auth marker, then onPassed fires this callback → the backend consumes
  // the marker on /clients/export/full. A 401/403 here means the marker check failed (expired /
  // not planted); 409 is the 1/h rate-limit.
  function handleExportFull(format: 'csv' | 'xlsx' = 'csv') {
    stepUp.runWithStepUp(async () => {
      setExportingFull(true)
      try {
        const res = await mastersApi.exportClientsFull(format)
        downloadBlob(
          res.data,
          `clients_full_${new Date().toISOString().split('T')[0]}.${format}`,
          format === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv',
        )
        toast.success(format === 'xlsx' ? 'База с историей визитов загружена' : 'Полная база загружена')
      } catch (err: unknown) {
        const status = axios.isAxiosError(err) ? err.response?.status : undefined
        if (status === 409) toast.error('Экспорт доступен раз в час')
        else if (status === 401 || status === 403) toast.error('Не удалось подтвердить — попробуйте ещё раз')
        else toast.error('Ошибка экспорта')
      } finally { setExportingFull(false) }
    })
  }

  return (
    <div className="space-y-5" data-testid="clients-page">
      <PageHeader
        title="Клиенты"
        actions={
          <div className="flex gap-1.5">
            {isClientImportEnabled() ? (
              <Link href="/master/clients/import" data-testid="import-btn"
                title="Загрузить клиентов из другой программы, файла или контактов телефона"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-transparent bg-surface-tinted px-4 text-sm font-medium text-text-primary transition-colors hover:opacity-80">
                <Upload size={14} /> Добавить клиентов
              </Link>
            ) : null}
            {/* Три варианта выгрузки жили тремя кнопками в ряд — рядом с «Импортом» это читалось
                как четыре равнозначных действия. Выгрузка одна, у неё есть варианты. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  data-testid="export-menu-btn"
                  disabled={exporting || exportingFull}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-rest px-4 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted disabled:opacity-50"
                >
                  <Download size={14} /> {exporting || exportingFull ? 'Выгрузка...' : 'Выгрузить'}
                  <ChevronDown size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuItem onClick={handleExport} data-testid="export-btn">
                  <div>
                    <div className="font-medium">Список клиентов (CSV)</div>
                    <div className="text-xs text-text-secondary">Телефоны скрыты — для отчётов</div>
                  </div>
                </DropdownMenuItem>
                {isClientImportEnabled() ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => handleExportFull('xlsx')} data-testid="export-full-xlsx-btn">
                      <div>
                        <div className="font-medium">Вся база с историей (Excel)</div>
                        <div className="text-xs text-text-secondary">
                          Контакты + визиты отдельным листом. Понадобится подтверждение входа
                        </div>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleExportFull('csv')} data-testid="export-full-btn">
                      <div>
                        <div className="font-medium">Вся база (CSV)</div>
                        <div className="text-xs text-text-secondary">Контакты без истории визитов</div>
                      </div>
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
            <button onClick={() => setTagsOpen(true)} data-testid="tags-btn" aria-label="Теги"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-tinted">
              <Settings size={16} />
            </button>
          </div>
        }
      />

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          data-testid="search-input"
          aria-label="Поиск клиентов"
          placeholder="Поиск..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-border-rest bg-card py-2.5 pl-9 pr-4 text-sm text-foreground placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20"
        />
      </div>

      {/* Segment filters */}
      {/* Фаза 4 — эти пиллы КОНТРОЛЫ, и их ровно пять (список фиксирован в
          SEGMENT_FILTERS). Невидимый горизонтальный скролл уносил «Постоянные» и
          «Давно не были» за правый край без единого признака — тот же дефект, что
          закрыли у SalonMasterFilterBar. При фиксированных пяти коротких подписях
          перенос по строкам стоит максимум одной лишней строки, поэтому
          `flex-wrap`, а не скролл с подсказкой края.
          Плюс 44px-floor для пальца — тем же приёмом, что в ui/button.tsx. */}
      <div className="flex flex-wrap gap-1.5 pb-1">
        {SEGMENT_FILTERS.map((f) => (
          <button
            key={f.value}
            data-testid="segment-filter"
            onClick={() => { setSegment(f.value as ClientSegment | ''); updateUrl({ segment: f.value }) }}
            className={cn(
              'inline-flex items-center rounded-full px-4 py-2 text-sm font-medium transition-all [@media(pointer:coarse)]:min-h-11',
              segment === f.value
                ? 'bg-primary text-white'
                : 'border border-border-rest bg-card text-text-secondary hover:bg-surface-tinted',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Sort */}
      <Select
        value={sort}
        onValueChange={(v) => { setSort(v as ClientSort); updateUrl({ sort: v }) }}
      >
        <SelectTrigger data-testid="sort-select" aria-label="Сортировка" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>

      {/* Birthdays */}
      {birthdays && birthdays.length > 0 && (
        <Card data-testid="birthday-widget" variant="flat" padding="none" className="px-4 py-3 space-y-1.5">
          <button className="flex items-center gap-1.5 w-full text-sm font-medium text-foreground" onClick={() => setBdayOpen(!bdayOpen)}>
            <Cake size={14} className="text-pink-600 dark:text-pink-400" />
            Дни рождения ({birthdays.length})
            {bdayOpen ? <ChevronUp size={14} className="ml-auto text-muted-foreground" /> : <ChevronDown size={14} className="ml-auto text-muted-foreground" />}
          </button>
          {bdayOpen && birthdays.map((b) => (
            <p key={b.clientId} className="text-xs text-muted-foreground pl-6">
              {b.name ?? 'Клиент'} — {new Date(b.birthday).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
              {b.daysUntil === 0 ? ' (сегодня!)' : ` (через ${b.daysUntil} дн)`}
            </p>
          ))}
        </Card>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl motion-shimmer" />)}
        </div>
      )}

      {/* Empty — the filtered-empty case is kept separate from the genuinely-empty
          one: the first needs the filter cleared, the second needs clients to exist. */}
      {!isLoading && clients.length === 0 && (
        search || segment ? (
          <EmptyState icon={<Users size={24} />} title="Ничего не найдено"
            description="Под выбранные фильтры не подходит ни один клиент"
            primaryAction={{ label: 'Сбросить фильтры', onClick: () => { setSearch(''); setSegment('') } }}
            page="master_clients_filtered" data-testid="empty-state" />
        ) : isClientImportEnabled() ? (
          <EmptyState icon={<Users size={24} />} title="Пока нет клиентов"
            description="Клиенты появятся после первых завершённых записей. Если вы вели базу в другой программе — перенесите её."
            primaryAction={{ label: 'Добавить клиентов', href: '/master/clients/import' }}
            page="master_clients" data-testid="empty-state" />
        ) : (
          /* Import is flag-gated off — nothing the master can do here but take
             bookings, so no CTA is offered (a fake one would be worse). */
          <EmptyState size="compact" icon={<Users size={24} />} title="Пока нет клиентов"
            description="Клиенты появятся после первых завершённых записей" page="master_clients" data-testid="empty-state" />
        )
      )}

      {/* Client list */}
      <div className="space-y-2">
        {clients.map((client) => <ClientCard key={client.clientId} client={client} onSelect={openClientCard} />)}
      </div>

      {hasNextPage && (
        <button data-testid="load-more" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}
          className="w-full rounded-full border border-border-interactive py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted disabled:opacity-50">
          {isFetchingNextPage ? 'Загрузка...' : 'Загрузить ещё'}
        </button>
      )}

      <TagsManager open={tagsOpen} onOpenChange={setTagsOpen} />

      {/* Rich 4-tab client card — opened by tapping a list row (Batch 1 CRM unlock).
          Mounted only once a client is selected: avoids loading the heavy chunk
          (and rendering the sheet) until needed; selectedClient persists after
          close so the exit animation still plays. */}
      {selectedClient && (
        <ClientCardSheet
          clientId={selectedClient.clientId}
          client={selectedClient}
          open={cardOpen}
          onOpenChange={setCardOpen}
          onBook={handleBookClient}
        />
      )}

      {/* C1 «Записать» — walk-in pre-filled for the chosen client. */}
      {walkInClient && (
        <WalkInBookingSheet
          open={walkInOpen}
          onOpenChange={setWalkInOpen}
          startsAt={walkInTime}
          services={walkInServices}
          presetClient={walkInPreset}
        />
      )}

      {/* Step-up for the full unmasked export — plants a fresh OTP marker, then handleExportFull's
          stored download runs (see handleExportFull). actionLabel = anti-social-eng disclosure. */}
      <StepUpModal
        open={stepUp.modalOpen}
        onOpenChange={stepUp.setModalOpen}
        onPassed={stepUp.handlePassed}
        actionLabel="Скачать полную базу клиентов"
      />
    </div>
  )
}

function ClientCard({ client, onSelect }: { client: MasterClient; onSelect: (client: MasterClient) => void }) {
  const segmentMeta = SEGMENT_META[client.segment]

  return (
    <div
      data-testid="client-card"
      role="button"
      tabIndex={0}
      aria-label={`Открыть карточку клиента: ${client.name ?? 'Клиент'}`}
      onClick={() => onSelect(client)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(client) }
      }}
      className="cursor-pointer rounded-2xl border border-border-rest bg-card p-4 space-y-2 transition-all hover:shadow-[var(--shadow-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p data-testid="client-name" className="font-display text-sm font-semibold text-foreground truncate">{client.name ?? 'Клиент'}</p>
            {client.internalRating != null && (
              <span data-testid="client-rating" className="flex items-center gap-0.5 shrink-0">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={11} className={cn(s <= client.internalRating! ? 'fill-accent text-accent' : 'text-border-rest')} />
                ))}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {segmentMeta && (
          <span data-testid="client-segment" className={cn('rounded-full px-2 py-0.5 text-2xs font-medium', segmentMeta.className)}>
            {segmentMeta.label}
          </span>
        )}
        {client.smartLabels?.map((label) => (
          <SmartLabel key={label} label={label} />
        ))}
        {client.hasFormula && (
          <span className="rounded-full border border-primary/20 px-2 py-0.5 text-2xs font-medium text-primary">📋 Формула</span>
        )}
        {client.tags.slice(0, 3).map((tag) => (
          <span key={tag.id} data-testid="client-tag" className="rounded-full px-2 py-0.5 text-2xs font-medium"
            style={tag.color ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` } : undefined}>
            {tag.name}
          </span>
        ))}
        {client.tags.length > 3 && (
          <span data-testid="tag-overflow" className="rounded-full bg-surface-tinted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
            +{client.tags.length - 3}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>{client.totalVisits} {client.totalVisits === 1 ? 'визит' : 'визитов'}</span>
        <span>{formatRubles(client.totalSpendRubles)}</span>
        {client.lastVisitAt && (
          <span className="flex items-center gap-0.5">
            <Clock size={10} />
            {new Date(client.lastVisitAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
          </span>
        )}
      </div>

      {client.overdueByDays != null && client.overdueByDays > 0 && (
        <p data-testid="overdue-badge" className="text-2xs font-medium text-state-error">
          Просрочка {client.overdueByDays} дн
        </p>
      )}
    </div>
  )
}

const SMART_LABEL_META: Record<string, { label: string; className: string }> = {
  VIP: { label: 'VIP', className: 'border-accent text-accent' },
  AT_RISK: { label: 'В зоне риска', className: 'border-state-error text-state-error' },
  BIRTHDAY_SOON: { label: 'День рождения', className: 'border-pink-400 text-pink-700 dark:border-pink-500/50 dark:text-pink-300' },
  NEW: { label: 'Новый', className: 'border-blue-400 text-blue-700 dark:border-blue-500/50 dark:text-blue-300' },
  NO_REBOOK: { label: 'Без повтора', className: 'border-amber-400 text-amber-700 dark:border-amber-500/50 dark:text-amber-300' },
  HIGH_SPENDER: { label: 'Топ траты', className: 'border-emerald-400 text-emerald-700 dark:border-emerald-500/50 dark:text-emerald-300' },
}

function SmartLabel({ label }: { label: string }) {
  const meta = SMART_LABEL_META[label]
  if (!meta) return null
  return (
    <span className={cn('rounded-full border px-2 py-0.5 text-2xs font-medium', meta.className)}>
      {meta.label}
    </span>
  )
}

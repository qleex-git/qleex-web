'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import axios from 'axios'
import dynamic from 'next/dynamic'
import { useSearchParams, useRouter } from 'next/navigation'
import { useInfiniteSalonClients, useSalonBirthdays } from '@/hooks/useSalonClientCrm'
import { useSalonMasters } from '@/hooks/useSalonMasters'
import { salonCrmApi } from '@/lib/api'
import { SEGMENT_META, SORT_OPTIONS, formatRubles } from '@/lib/crm'
import { TagsManager } from '@/components/master/TagsManager'
import { Search, Settings, Star, Clock, Cake, ChevronDown, ChevronUp, Users, Download, User } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { useDebounce } from '@/hooks/useDebounce'
import { toast } from 'sonner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ClientSegment, ClientSort, MasterClient } from '@/types/api'

/** Radix forbids an empty-string item value; this stands in for "all staff". */
const ALL_STAFF = '__all__'

const ClientCardSheet = dynamic(
  () => import('@/components/master/ClientCardSheet').then(m => ({ default: m.ClientCardSheet })),
)

const SEGMENT_FILTERS: { value: ClientSegment | ''; label: string }[] = [
  { value: '', label: 'Все' },
  { value: 'NEW', label: 'Новые' },
  { value: 'RETURNING', label: 'Возвращаются' },
  { value: 'LOYAL', label: 'Постоянные' },
  { value: 'LAPSED', label: 'Давно не были' },
]

export function SalonClientsPage() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [segment, setSegment] = useState<ClientSegment | ''>((searchParams.get('segment') as ClientSegment) ?? '')
  const [sort, setSort] = useState<ClientSort>((searchParams.get('sort') as ClientSort) ?? 'LAST_VISIT_DESC')
  const [staffFilter, setStaffFilter] = useState<string>('')
  const [tagsOpen, setTagsOpen] = useState(false)
  const [bdayOpen, setBdayOpen] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [selectedClient, setSelectedClient] = useState<MasterClient | null>(null)
  const [cardOpen, setCardOpen] = useState(false)

  const openClientCard = useCallback((client: MasterClient) => {
    setSelectedClient(client)
    setCardOpen(true)
  }, [])

  const debouncedSearch = useDebounce(search, 300)

  const { data: salonMasters } = useSalonMasters()

  const params = useMemo(() => ({
    q: debouncedSearch || undefined,
    segment: segment || undefined,
    sort,
    salonMasterId: staffFilter || undefined,
  }), [debouncedSearch, segment, sort, staffFilter])

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteSalonClients(params)
  const { data: birthdays } = useSalonBirthdays(7)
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
      const res = await salonCrmApi.exportClients()
      const blob = new Blob([res.data], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `salon_clients_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Экспорт загружен')
    } catch (err: unknown) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      if (status === 409) toast.error('Экспорт доступен раз в час')
      else toast.error('Ошибка экспорта')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5" data-testid="salon-clients-page">
      <PageHeader
        title="Клиенты салона"
        actions={
          <div className="flex gap-1.5">
            <button onClick={handleExport} disabled={exporting} data-testid="export-btn"
              className="inline-flex items-center gap-1.5 rounded-full border border-border-rest px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted disabled:opacity-50">
              <Download size={14} /> {exporting ? 'Экспорт...' : 'CSV'}
            </button>
            <button onClick={() => setTagsOpen(true)} data-testid="tags-btn" aria-label="Теги"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-tinted">
              <Settings size={16} />
            </button>
          </div>
        }
      />

      {/* Staff filter */}
      {salonMasters && salonMasters.length > 0 && (
        // "Все мастера" is a real re-selectable choice and Radix rejects an empty item
        // value, so it rides a sentinel that is mapped back to '' at the boundary —
        // `staffFilter` keeps the exact same '' | masterId shape downstream.
        <Select value={staffFilter || ALL_STAFF} onValueChange={(v) => setStaffFilter(v === ALL_STAFF ? '' : v)}>
          <SelectTrigger data-testid="staff-filter" aria-label="Мастер салона" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STAFF}>Все мастера</SelectItem>
            {salonMasters.map((m) => (
              <SelectItem key={m.id} value={m.id}>{m.displayName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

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
      {/* Фаза 4 — см. master/clients/page.tsx: пять фиксированных пиллов-контролов
          переносятся по строкам вместо невидимого скролла, плюс 44px-floor.
          Градиент края уехал вместе со скроллером — подсказывать больше нечего. */}
      <div className="relative">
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
            <Cake size={14} className="text-pink-500 dark:text-pink-400" />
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

      {/* Empty — filtered-empty gets a way back out of the filter; the genuinely
          empty salon base has no honest CTA (clients arrive via bookings). */}
      {!isLoading && clients.length === 0 && (
        search || segment || staffFilter ? (
          <EmptyState icon={<Users size={24} />} title="Ничего не найдено"
            description="Под выбранные фильтры не подходит ни один клиент"
            primaryAction={{
              label: 'Сбросить фильтры',
              onClick: () => { setSearch(''); setSegment(''); setStaffFilter('') },
            }}
            page="salon_clients_filtered" data-testid="empty-state" />
        ) : (
          <EmptyState size="compact" icon={<Users size={24} />} title="Пока нет клиентов"
            description="Клиенты появятся после первых завершённых записей через салон" page="master_clients" data-testid="empty-state" />
        )
      )}

      {/* Client list */}
      <div className="space-y-2">
        {clients.map((client: MasterClient) => <SalonClientCard key={client.clientId} client={client} onSelect={openClientCard} />)}
      </div>

      {hasNextPage && (
        <button data-testid="load-more" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}
          className="w-full rounded-full border border-border-interactive py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted disabled:opacity-50">
          {isFetchingNextPage ? 'Загрузка...' : 'Загрузить ещё'}
        </button>
      )}

      <TagsManager open={tagsOpen} onOpenChange={setTagsOpen} />

      {/* Rich 4-tab client card — mounted only once a client is selected (see
          individual ClientsPage for rationale). */}
      {selectedClient && (
        <ClientCardSheet
          clientId={selectedClient.clientId}
          client={selectedClient}
          open={cardOpen}
          onOpenChange={setCardOpen}
        />
      )}
    </div>
  )
}

function SalonClientCard({ client, onSelect }: { client: MasterClient; onSelect: (client: MasterClient) => void }) {
  const segmentMeta = SEGMENT_META[client.segment]
  const lastMaster = (client as MasterClient & { lastSalonMasterName?: string }).lastSalonMasterName

  return (
    <Card
      data-testid="client-card"
      role="button"
      tabIndex={0}
      variant="flat"
      padding="sm"
      aria-label={`Открыть карточку клиента: ${client.name ?? 'Клиент'}`}
      onClick={() => onSelect(client)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(client) }
      }}
      className="cursor-pointer space-y-2 transition-all hover:shadow-[var(--shadow-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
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
          {lastMaster && (
            <p className="flex items-center gap-0.5 text-xs text-foreground/40 mt-0.5">
              <User size={10} /> {lastMaster}
            </p>
          )}
        </div>
        {client.alert && (
          <span className="shrink-0 rounded-full bg-state-error/10 px-2 py-0.5 text-2xs font-medium text-state-error">!</span>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {segmentMeta && (
          <span data-testid="client-segment" className={cn('rounded-full px-2 py-0.5 text-2xs font-medium', segmentMeta.className)}>
            {segmentMeta.label}
          </span>
        )}
        {client.tags.slice(0, 3).map((tag) => (
          <span key={tag.id} data-testid="client-tag" className="rounded-full px-2 py-0.5 text-2xs font-medium"
            style={tag.color ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` } : undefined}>
            {tag.name}
          </span>
        ))}
        {client.tags.length > 3 && (
          <span className="rounded-full bg-surface-tinted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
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
        <p className="text-2xs font-medium text-state-error">
          Просрочка {client.overdueByDays} дн
        </p>
      )}
    </Card>
  )
}

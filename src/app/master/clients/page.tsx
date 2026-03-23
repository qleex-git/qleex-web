'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useInfiniteClients, useBirthdays } from '@/hooks/useClientCrm'
import { SEGMENT_META, SORT_OPTIONS, formatRubles } from '@/lib/crm'
import { TagsManager } from '@/components/master/TagsManager'
import { Search, Settings, Star, Clock, Cake, ChevronDown, ChevronUp, Users, Download } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { toast } from 'sonner'
import type { ClientSegment, ClientSort, MasterClient } from '@/types/api'

const SEGMENT_FILTERS: { value: ClientSegment | ''; label: string }[] = [
  { value: '', label: 'Все' },
  { value: 'NEW', label: 'Новые' },
  { value: 'RETURNING', label: 'Возвращаются' },
  { value: 'LOYAL', label: 'Постоянные' },
  { value: 'LAPSED', label: 'Давно не были' },
]

function useDebounce(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export default function ClientsPage() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [segment, setSegment] = useState<ClientSegment | ''>(
    (searchParams.get('segment') as ClientSegment) ?? ''
  )
  const [sort, setSort] = useState<ClientSort>(
    (searchParams.get('sort') as ClientSort) ?? 'LAST_VISIT_DESC'
  )
  const [tagsOpen, setTagsOpen] = useState(false)
  const [bdayOpen, setBdayOpen] = useState(true)
  const [exporting, setExporting] = useState(false)

  const debouncedSearch = useDebounce(search, 300)

  const params = useMemo(() => ({
    q: debouncedSearch || undefined,
    segment: segment || undefined,
    sort,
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

  async function handleExport() {
    setExporting(true)
    try {
      const res = await mastersApi.exportClients()
      const blob = new Blob([res.data], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `clients_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Экспорт загружен')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number } }
      if (axiosErr?.response?.status === 409) {
        toast.error('Экспорт доступен раз в час')
      } else {
        toast.error('Ошибка экспорта')
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4" data-testid="clients-page">
      <PageHeader
        title="Клиенты"
        actions={
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting} className="rounded-xl gap-1.5" data-testid="export-btn">
              <Download size={14} /> {exporting ? 'Экспорт...' : 'CSV'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setTagsOpen(true)} data-testid="tags-btn">
              <Settings size={16} />
            </Button>
          </div>
        }
      />

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          data-testid="search-input"
          placeholder="Поиск..."
          className="pl-9"
          value={search}
          onChange={(e) => { setSearch(e.target.value); updateUrl({ q: e.target.value }) }}
        />
      </div>

      {/* Filters */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {SEGMENT_FILTERS.map((f) => (
          <Badge
            key={f.value}
            data-testid="segment-filter"
            className={cn(
              'cursor-pointer shrink-0 text-xs',
              segment === f.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
            onClick={() => { setSegment(f.value as ClientSegment | ''); updateUrl({ segment: f.value }) }}
          >
            {f.label}
          </Badge>
        ))}
      </div>

      {/* Sort */}
      <select
        data-testid="sort-select"
        className="w-full rounded-lg border bg-transparent px-3 py-1.5 text-sm"
        value={sort}
        onChange={(e) => { setSort(e.target.value as ClientSort); updateUrl({ sort: e.target.value }) }}
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      {/* Birthdays */}
      {birthdays && birthdays.length > 0 && (
        <div data-testid="birthday-widget" className="rounded-xl border px-3 py-2 space-y-1">
          <button className="flex items-center gap-1.5 w-full text-sm font-medium" onClick={() => setBdayOpen(!bdayOpen)}>
            <Cake size={14} className="text-pink-500" />
            Дни рождения ({birthdays.length})
            {bdayOpen ? <ChevronUp size={14} className="ml-auto" /> : <ChevronDown size={14} className="ml-auto" />}
          </button>
          {bdayOpen && birthdays.map((b) => (
            <p key={b.clientId} className="text-xs text-muted-foreground pl-5">
              {b.name ?? 'Клиент'} — {new Date(b.birthday).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
              {b.daysUntil === 0 ? ' (сегодня!)' : ` (через ${b.daysUntil} дн)`}
            </p>
          ))}
        </div>
      )}

      {/* Client list */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      )}

      {!isLoading && clients.length === 0 && (
        <EmptyState
          icon={<Users size={24} />}
          title="Пока нет клиентов"
          description="Клиенты появятся после первых завершённых записей"
          page="master_clients"
          data-testid="empty-state"
        />
      )}

      <div className="space-y-2">
        {clients.map((client) => (
          <ClientCard key={client.clientId} client={client} />
        ))}
      </div>

      {hasNextPage && (
        <Button
          data-testid="load-more"
          variant="outline"
          className="w-full"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Загрузка...' : 'Загрузить ещё'}
        </Button>
      )}

      <TagsManager open={tagsOpen} onOpenChange={setTagsOpen} />
    </div>
  )
}

function ClientCard({ client }: { client: MasterClient }) {
  const segmentMeta = SEGMENT_META[client.segment]

  return (
    <div data-testid="client-card" className="rounded-xl border p-3 space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p data-testid="client-name" className="font-medium truncate">{client.name ?? 'Клиент'}</p>
            {client.internalRating != null && (
              <span data-testid="client-rating" className="flex items-center gap-0.5 shrink-0">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={12} className={cn(s <= client.internalRating! ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/20')} />
                ))}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {segmentMeta && (
          <Badge data-testid="client-segment" className={cn('text-[10px] px-1.5 py-0 rounded-md', segmentMeta.className)}>
            {segmentMeta.label}
          </Badge>
        )}
        {client.tags.slice(0, 3).map((tag) => (
          <Badge
            key={tag.id}
            data-testid="client-tag"
            className="text-[10px] px-1.5 py-0 rounded-md"
            style={tag.color ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` } : undefined}
          >
            {tag.name}
          </Badge>
        ))}
        {client.tags.length > 3 && (
          <Badge data-testid="tag-overflow" className="text-[10px] px-1.5 py-0 rounded-md bg-muted text-muted-foreground">
            +{client.tags.length - 3}
          </Badge>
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
        <p data-testid="overdue-badge" className="text-[10px] text-red-600 font-medium">
          Просрочка {client.overdueByDays} дн
        </p>
      )}
    </div>
  )
}

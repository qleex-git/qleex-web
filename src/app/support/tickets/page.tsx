'use client'

import { Suspense } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { supportApi } from '@/lib/admin-api'
import { TicketList } from '@/components/shared/TicketList'
import { TicketDetail } from '@/components/shared/TicketDetail'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { SplitViewLayout } from '@/components/layout/SplitViewLayout'
import { PageHeader } from '@/components/layout/PageHeader'
// Skeleton replaced with motion-shimmer
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { toast } from 'sonner'

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Все статусы' },
  { value: 'OPEN', label: 'Открытые' },
  { value: 'IN_PROGRESS', label: 'В работе' },
  { value: 'RESOLVED', label: 'Решённые' },
  { value: 'CLOSED', label: 'Закрытые' },
]

const TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Все типы' },
  { value: 'COMPLAINT', label: 'Жалобы' },
  { value: 'GENERAL', label: 'Вопросы' },
]

function SupportTicketsContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const selectedId = searchParams.get('selected')

  // Filters live in the URL so the support agent's status/type selection
  // survives navigation, browser back, and reload, and stays shareable.
  const status = searchParams.get('status') ?? ''
  const type = searchParams.get('type') ?? ''
  const qc = useQueryClient()

  function setParams(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  const { data: tickets, isLoading, isError, refetch } = useQuery({
    queryKey: ['support', 'tickets', { status, type }],
    queryFn: () => supportApi.listTickets({
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
    }).then((r) => r.data.data ?? []),
  })

  const { data: ticketDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['support', 'ticket', selectedId],
    queryFn: () => supportApi.getTicket(selectedId!).then((r) => r.data.data!),
    enabled: !!selectedId,
  })

  const reply = useMutation({
    mutationFn: ({ message, isInternal }: { message: string; isInternal: boolean }) =>
      supportApi.replyToTicket(selectedId!, message, isInternal),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support', 'ticket', selectedId] })
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] })
    },
    onError: () => toast.error('Не удалось отправить ответ'),
  })

  const changeStatus = useMutation({
    mutationFn: (newStatus: string) => supportApi.changeTicketStatus(selectedId!, newStatus),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support', 'ticket', selectedId] })
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] })
      toast.success('Статус изменён')
    },
    onError: () => toast.error('Не удалось изменить статус'),
  })

  function selectTicket(id: string | null) {
    setParams({ selected: id ?? undefined })
  }

  const activeFilterCount = [status, type].filter(Boolean).length

  if (isError && !tickets) return <QueryErrorCard onRetry={() => void refetch()} />

  const list = (
    <div className="space-y-4">
      <PageHeader title="Тикеты" />
      <DataSurface
        items={tickets ?? []}
        isLoading={isLoading}
        emptyState={<EmptyState size="inline" className="py-16" title="Тикетов не найдено" />}
        toolbar={
          /*
            Deliberately native — FilterDrawer renders its children twice (inline
            on desktop, inside a ResponsiveSheet on mobile), so a Radix Select
            would mount two portalled listboxes for one control and fight the
            sheet's drag. h-11 below md is the 44px tap floor; the 16px font
            floor comes from the coarse-pointer rule in globals.css.
          */
          <FilterDrawer activeCount={activeFilterCount}>
            <select data-testid="status-filter" value={status} onChange={(e) => setParams({ status: e.target.value || undefined })}
              aria-label="Статус"
              className="h-11 rounded-xl border border-input bg-surface-base px-3 text-sm md:h-10">
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select data-testid="type-filter" value={type} onChange={(e) => setParams({ type: e.target.value || undefined })}
              aria-label="Тип"
              className="h-11 rounded-xl border border-input bg-surface-base px-3 text-sm md:h-10">
              {TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </FilterDrawer>
        }
        density="compact"
        ariaLabel="Тикеты"
        renderCard={(ticket) => (
          <TicketList key={ticket.id} tickets={[ticket]} onSelect={selectTicket} showAuthor />
        )}
        renderTable={() => (
          <TicketList tickets={tickets ?? []} onSelect={selectTicket} showAuthor />
        )}
      />
    </div>
  )

  const detail = selectedId ? (
    <div className="p-4 space-y-4">
      {detailLoading ? (
        <div className="space-y-4">
          <div className="h-8 w-48 motion-shimmer" />
          <div className="h-40 w-full rounded-2xl motion-shimmer" />
        </div>
      ) : ticketDetail ? (
        <>
          <div className="flex gap-2 flex-wrap">
            {ticketDetail.ticket.status !== 'IN_PROGRESS' && ticketDetail.ticket.status !== 'CLOSED' && (
              <Button size="sm" variant="outline" onClick={() => changeStatus.mutate('IN_PROGRESS')}
                disabled={changeStatus.isPending}>В работу</Button>
            )}
            {ticketDetail.ticket.status !== 'RESOLVED' && ticketDetail.ticket.status !== 'CLOSED' && (
              <Button size="sm" variant="outline" onClick={() => changeStatus.mutate('RESOLVED')}
                disabled={changeStatus.isPending}>Решён</Button>
            )}
            {ticketDetail.ticket.status !== 'CLOSED' && (
              <Button size="sm" variant="outline" onClick={() => changeStatus.mutate('CLOSED')}
                disabled={changeStatus.isPending}>Закрыть</Button>
            )}
          </div>
          <TicketDetail
            detail={ticketDetail}
            onReply={(msg, isInternal) => reply.mutateAsync({ message: msg, isInternal })}
            isReplying={reply.isPending}
            isStaff
          />
        </>
      ) : null}
    </div>
  ) : null

  return (
    <SplitViewLayout
      list={list}
      detail={detail}
      selectedId={selectedId}
      onSelect={selectTicket}
      detailOpen={!!selectedId}
      onDetailClose={() => selectTicket(null)}
      detailTitle="Тикет"
      emptyDetail={
        <div className="text-center text-sm text-text-muted py-12">
          Выберите тикет для просмотра
        </div>
      }
    />
  )
}

export default function SupportTicketsPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <SupportTicketsContent />
    </Suspense>
  )
}

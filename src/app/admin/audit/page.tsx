'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'

export default function AdminAuditPage() {
  const { data: events, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'audit', 0],
    queryFn: () => adminApi.listAudit(0).then((r) => r.data.data ?? []),
  })

  if (isError && !events) return <QueryErrorCard onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Аудит</h1>
      <p className="text-sm text-muted-foreground">Последние 100 событий</p>

      <div className="rounded-2xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {['Действие', 'Объект', 'Actor ID', 'IP', 'Причина', 'Время'].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && Array.from({ length: 10 }).map((_, i) => (
              <tr key={i}>
                {Array.from({ length: 6 }).map((_, j) => (
                  <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                ))}
              </tr>
            ))}
            {events?.map((e) => (
              <tr key={e.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-medium">{e.action}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {e.entityType && (
                    <span>
                      <span className="font-medium text-foreground">{e.entityType}</span>
                      {e.entityId && <span className="ml-1 font-mono text-xs">{e.entityId.slice(0, 8)}…</span>}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  {e.actorId ? e.actorId.slice(0, 8) + '…' : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{e.ipAddress ?? '—'}</td>
                <td className="px-4 py-3 text-muted-foreground max-w-48">
                  {e.reason ? (
                    <span className="whitespace-pre-wrap line-clamp-2">{e.reason}</span>
                  ) : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  <div>
                    {new Date(e.createdAt).toLocaleString('ru-RU', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
                    })}
                    {e.requestId && (
                      <p className="font-mono text-[10px] text-muted-foreground/60 mt-0.5 select-all">
                        {e.requestId}
                      </p>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && events?.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">Событий пока нет</div>
        )}
      </div>
    </div>
  )
}

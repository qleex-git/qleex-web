'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { Search } from 'lucide-react'
import type { AdminUser } from '@/types/admin'
import { getRoleMeta } from '@/lib/userRoleMeta'
import { getUserStatusMeta } from '@/lib/userStatusMeta'

export default function SupportUsersPage() {
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')

  const { data: users, isLoading, isError, refetch } = useQuery({
    queryKey: ['support', 'users', search],
    queryFn: () => supportApi.searchUsers(search || undefined).then((r) => r.data.data ?? []),
  })

  if (isError && !users) return <QueryErrorCard onRetry={() => void refetch()} />

  function primaryIdentifier(u: AdminUser) {
    return u.identifiers.find((i) => i.provider !== 'TELEGRAM')?.value ??
      u.identifiers[0]?.value ?? '—'
  }

  const searchBar = (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <Input
          aria-label="Поиск пользователей"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && setSearch(input)}
          placeholder="Поиск по телефону или email..."
          className="pl-8 rounded-xl h-10"
        />
      </div>
      <Button className="rounded-xl h-10" onClick={() => setSearch(input)}>Найти</Button>
      {search && (
        <Button variant="outline" className="rounded-xl h-10" onClick={() => { setInput(''); setSearch('') }}>
          Сбросить
        </Button>
      )}
    </div>
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Пользователи" />

      <DataSurface
        items={users ?? []}
        isLoading={isLoading}
        emptyState={
          <div className="py-12 text-center text-text-muted">
            {search ? 'Пользователи не найдены' : 'Введите запрос для поиска'}
          </div>
        }
        toolbar={searchBar}
        density="compact"
        ariaLabel="Пользователи"
        renderCard={(u) => (
          <MobileDataCard
            key={u.id}
            title={primaryIdentifier(u)}
            subtitle={u.id.slice(0, 8) + '…'}
            status={{ label: u.role, variant: getRoleMeta(u.role).badgeVariant }}
            metadata={[
              { label: u.status },
              { label: String(u.telegramClientChatId ?? '—') },
              { label: new Date(u.createdAt).toLocaleDateString('ru-RU') },
            ]}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Идентификатор', 'Роль', 'Статус', 'Telegram', 'Дата'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {users?.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-tinted/50 transition-colors">
                    {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
                    <td className="px-3 py-2">
                      <div>
                        <p className="font-medium text-sm">{primaryIdentifier(u)}</p>
                        <p className="text-xs text-text-muted font-mono">{u.id.slice(0, 8)}…</p>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getRoleMeta(u.role).colorClass}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getUserStatusMeta(u.status).colorClass}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-text-muted text-sm">{String(u.telegramClientChatId ?? '—')}</td>
                    <td className="px-3 py-2 text-text-muted text-sm">
                      {new Date(u.createdAt).toLocaleDateString('ru-RU')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  )
}

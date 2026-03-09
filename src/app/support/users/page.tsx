'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Search } from 'lucide-react'
import type { AdminUser } from '@/types/admin'

const ROLE_COLORS: Record<string, string> = {
  CLIENT: 'bg-gray-100 text-gray-700', MASTER: 'bg-violet-100 text-violet-700',
  ADMIN: 'bg-red-100 text-red-700', SUPPORT: 'bg-blue-100 text-blue-700',
}
const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-700', SUSPENDED: 'bg-orange-100 text-orange-700',
  BANNED: 'bg-red-100 text-red-700',
}

export default function SupportUsersPage() {
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')

  const { data: users, isLoading } = useQuery({
    queryKey: ['support', 'users', search],
    queryFn: () => supportApi.searchUsers(search || undefined).then((r) => r.data.data ?? []),
  })

  function primaryIdentifier(u: AdminUser) {
    return u.identifiers.find((i) => i.provider !== 'TELEGRAM')?.value ??
      u.identifiers[0]?.value ?? '—'
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Пользователи</h1>

      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur pb-3 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setSearch(input)}
            placeholder="Поиск по телефону или email..."
            className="pl-8 rounded-xl h-10"
          />
        </div>
        <Button className="rounded-xl h-10" onClick={() => setSearch(input)}>
          Найти
        </Button>
        {search && (
          <Button variant="outline" className="rounded-xl h-10" onClick={() => { setInput(''); setSearch('') }}>
            Сбросить
          </Button>
        )}
      </div>

      <div className="rounded-2xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {['Идентификатор', 'Роль', 'Статус', 'Telegram', 'Дата'].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>{Array.from({ length: 5 }).map((_, j) => (
                <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
              ))}</tr>
            ))}
            {users?.map((u) => (
              <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3">
                  <div>
                    <p className="font-medium">{primaryIdentifier(u)}</p>
                    <p className="text-xs text-muted-foreground font-mono">{u.id.slice(0, 8)}…</p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${ROLE_COLORS[u.role]}`}>
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[u.status]}`}>
                    {u.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {u.telegramClientChatId ?? '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {new Date(u.createdAt).toLocaleDateString('ru-RU')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && users?.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">
            {search ? 'Пользователи не найдены' : 'Введите запрос для поиска'}
          </div>
        )}
      </div>
    </div>
  )
}

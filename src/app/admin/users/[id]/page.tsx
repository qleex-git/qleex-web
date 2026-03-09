'use client'

import { use, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'

const ROLES = ['CLIENT', 'MASTER', 'ADMIN', 'SUPPORT'] as const
const STATUSES = ['ACTIVE', 'SUSPENDED', 'BANNED'] as const

const ROLE_COLORS: Record<string, string> = {
  CLIENT: 'bg-gray-100 text-gray-700',
  MASTER: 'bg-violet-100 text-violet-700',
  ADMIN: 'bg-red-100 text-red-700',
  SUPPORT: 'bg-blue-100 text-blue-700',
}

export default function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const qc = useQueryClient()

  const { data: user, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: () => adminApi.getUser(id).then((r) => r.data.data!),
  })

  const changeRole = useMutation({
    mutationFn: (role: string) => adminApi.changeRole(id, role),
    onSuccess: (res) => {
      qc.setQueryData(['admin', 'user', id], { data: { data: res.data.data } })
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('Роль обновлена')
    },
    onError: () => toast.error('Ошибка'),
  })

  const changeStatus = useMutation({
    mutationFn: (status: string) => adminApi.changeStatus(id, status),
    onSuccess: (res) => {
      qc.setQueryData(['admin', 'user', id], { data: { data: res.data.data } })
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('Статус обновлён')
    },
    onError: () => toast.error('Ошибка'),
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="rounded-2xl border p-6 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}
        </div>
      </div>
    )
  }

  if (isError && !user) return <QueryErrorCard onRetry={() => void refetch()} />

  if (!user) return <p className="text-muted-foreground">Пользователь не найден</p>

  return (
    <div className="space-y-6 max-w-2xl">
      <Link href="/admin/users" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground w-fit">
        <ChevronLeft size={16} /> Пользователи
      </Link>

      <h1 className="text-2xl font-bold">Пользователь</h1>

      {/* Info */}
      <div className="rounded-2xl border bg-card divide-y">
        <Row label="ID" value={<span className="font-mono text-sm">{user.id}</span>} />
        <Row
          label="Идентификаторы"
          value={
            <div className="space-y-1">
              {user.identifiers.map((i) => (
                <div key={i.provider} className="flex items-center gap-2">
                  <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${ROLE_COLORS[i.provider] ?? 'bg-muted text-muted-foreground'}`}>
                    {i.provider}
                  </span>
                  <span className="text-sm">{i.value}</span>
                  {i.verified && <span className="text-xs text-green-600">✓</span>}
                </div>
              ))}
              {user.identifiers.length === 0 && <span className="text-muted-foreground text-sm">—</span>}
            </div>
          }
        />
        <Row label="Telegram Chat ID" value={user.telegramClientChatId?.toString() ?? '—'} />
        <Row
          label="Дата регистрации"
          value={new Date(user.createdAt).toLocaleString('ru-RU')}
        />
      </div>

      {/* Change role */}
      <div className="rounded-2xl border bg-card p-5 space-y-3">
        <p className="font-semibold">Роль: <span className="text-primary">{user.role}</span></p>
        <div className="flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <Button
              key={r}
              variant={user.role === r ? 'default' : 'outline'}
              size="sm"
              className="rounded-xl"
              disabled={user.role === r || changeRole.isPending}
              onClick={() => changeRole.mutate(r)}
            >
              {r}
            </Button>
          ))}
        </div>
      </div>

      {/* Change status */}
      <div className="rounded-2xl border bg-card p-5 space-y-3">
        <p className="font-semibold">Статус: <span className="text-primary">{user.status}</span></p>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Button
              key={s}
              variant={user.status === s ? 'default' : 'outline'}
              size="sm"
              className="rounded-xl"
              disabled={user.status === s || changeStatus.isPending}
              onClick={() => changeStatus.mutate(s)}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>

      {/* Featured toggle — only for masters with a profile */}
      {user.role === 'MASTER' && user.masterProfileId && (
        <FeaturedSection masterProfileId={user.masterProfileId} featured={user.featured ?? false} />
      )}

      {/* Platform fee — only for masters */}
      {user.role === 'MASTER' && <PlatformFeeSection userId={id} currentFee={user.platformFeePercent ?? 0} />}
    </div>
  )
}

function PlatformFeeSection({ userId, currentFee }: { userId: string; currentFee: number }) {
  const [fee, setFee] = useState(String(currentFee))
  const qc = useQueryClient()

  const changeFee = useMutation({
    mutationFn: (value: number) => adminApi.changePlatformFee(userId, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Комиссия обновлена')
    },
    onError: () => toast.error('Ошибка'),
  })

  const numericFee = parseFloat(fee)
  const isValid = !isNaN(numericFee) && numericFee >= 0 && numericFee <= 100
  const isChanged = isValid && numericFee !== currentFee

  return (
    <div className="rounded-2xl border bg-card p-5 space-y-3">
      <p className="font-semibold">Комиссия платформы</p>
      <div className="flex items-center gap-3">
        <Input
          type="number"
          min={0}
          max={100}
          step={0.01}
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          className="w-28 rounded-xl"
          placeholder="0"
        />
        <span className="text-sm text-muted-foreground">%</span>
        <Button
          size="sm"
          className="rounded-xl"
          disabled={!isChanged || changeFee.isPending}
          onClick={() => changeFee.mutate(numericFee)}
        >
          Сохранить
        </Button>
      </div>
      {!isValid && fee !== '' && (
        <p className="text-xs text-destructive">Значение от 0 до 100</p>
      )}
    </div>
  )
}

function FeaturedSection({ masterProfileId, featured }: { masterProfileId: string; featured: boolean }) {
  const qc = useQueryClient()

  const toggle = useMutation({
    mutationFn: (value: boolean) => adminApi.toggleFeatured(masterProfileId, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user'] })
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(featured ? 'Мастер убран из рекомендованных' : 'Мастер добавлен в рекомендованные')
    },
    onError: () => toast.error('Ошибка'),
  })

  return (
    <div className="rounded-2xl border bg-card p-5 space-y-3" data-testid="featured-section">
      <p className="font-semibold">Рекомендация</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={featured ? 'default' : 'outline'}
          size="sm"
          className="rounded-xl"
          disabled={featured || toggle.isPending}
          onClick={() => toggle.mutate(true)}
        >
          Рекомендуем
        </Button>
        <Button
          variant={!featured ? 'default' : 'outline'}
          size="sm"
          className="rounded-xl"
          disabled={!featured || toggle.isPending}
          onClick={() => toggle.mutate(false)}
        >
          Обычный
        </Button>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4">
      <span className="text-sm text-muted-foreground shrink-0 w-40">{label}</span>
      <div className="text-sm text-right flex-1">{value}</div>
    </div>
  )
}

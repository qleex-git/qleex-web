'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonsApi, mastersApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Building2, Plus, UserMinus, Users, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'
import type { MasterProfileSummary } from '@/types/api'

export default function SalonPage() {
  const queryClient = useQueryClient()

  const { data: salon, isLoading, error } = useQuery({
    queryKey: ['salon', 'me'],
    queryFn: () => salonsApi.getMySalon().then((r) => r.data.data!),
    retry: false,
  })

  const noSalon = error && !isLoading

  if (isLoading) return <SalonSkeleton />

  if (noSalon) {
    return <CreateSalonForm onCreated={() => queryClient.invalidateQueries({ queryKey: ['salon', 'me'] })} />
  }

  if (!salon) return null

  return <SalonDashboard salonId={salon.id} salon={salon} />
}

function CreateSalonForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('')
  const [logoUrl, setLogoUrl] = useState('')

  const create = useMutation({
    mutationFn: () =>
      salonsApi.create({ name, logoUrl: logoUrl || undefined }),
    onSuccess: () => {
      toast.success('Салон создан')
      onCreated()
    },
    onError: () => toast.error('Не удалось создать салон'),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Создать салон</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Объедините мастеров под одним брендом
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-6 space-y-4 max-w-md">
        <div className="space-y-2">
          <Label htmlFor="name">Название салона</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Beauty Studio"
            className="rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="logo">URL логотипа</Label>
          <Input
            id="logo"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://..."
            className="rounded-xl"
          />
        </div>
        <Button
          className="w-full rounded-xl"
          onClick={() => create.mutate()}
          disabled={!name.trim() || create.isPending}
        >
          {create.isPending ? 'Создание...' : 'Создать салон'}
        </Button>
      </div>
    </div>
  )
}

function SalonDashboard({ salonId, salon }: { salonId: string; salon: { id: string; name: string; logoUrl?: string; primaryColor: string; masterCount: number } }) {
  const queryClient = useQueryClient()
  const [inviteUserId, setInviteUserId] = useState('')
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(salon.name)
  const [editLogo, setEditLogo] = useState(salon.logoUrl ?? '')
  const [copied, setCopied] = useState(false)

  const { data: masters, isLoading: mastersLoading } = useQuery({
    queryKey: ['masters', 'salon', salonId],
    queryFn: () => mastersApi.list(undefined, salonId).then((r) => r.data.data ?? []),
  })

  const invite = useMutation({
    mutationFn: (userId: string) => salonsApi.inviteMaster(userId),
    onSuccess: () => {
      toast.success('Мастер приглашён')
      setInviteUserId('')
      queryClient.invalidateQueries({ queryKey: ['masters', 'salon', salonId] })
      queryClient.invalidateQueries({ queryKey: ['salon', 'me'] })
    },
    onError: () => toast.error('Не удалось пригласить мастера'),
  })

  const remove = useMutation({
    mutationFn: (userId: string) => salonsApi.removeMaster(userId),
    onSuccess: () => {
      toast.success('Мастер удалён из салона')
      queryClient.invalidateQueries({ queryKey: ['masters', 'salon', salonId] })
      queryClient.invalidateQueries({ queryKey: ['salon', 'me'] })
    },
    onError: () => toast.error('Не удалось удалить мастера'),
  })

  const update = useMutation({
    mutationFn: () =>
      salonsApi.update({ name: editName, logoUrl: editLogo || undefined }),
    onSuccess: () => {
      toast.success('Салон обновлён')
      setEditing(false)
      queryClient.invalidateQueries({ queryKey: ['salon', 'me'] })
    },
    onError: () => toast.error('Не удалось обновить салон'),
  })

  const salonUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/salons/${salonId}`

  function handleCopy() {
    navigator.clipboard.writeText(salonUrl)
    setCopied(true)
    toast.success('Ссылка скопирована')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Building2 size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold">{salon.name}</h1>
            <p className="text-sm text-muted-foreground">
              {salon.masterCount} {salon.masterCount === 1 ? 'мастер' : salon.masterCount < 5 ? 'мастера' : 'мастеров'}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => { setEditing(!editing); setEditName(salon.name); setEditLogo(salon.logoUrl ?? '') }}
        >
          {editing ? 'Отмена' : 'Редактировать'}
        </Button>
      </div>

      {/* Public link */}
      <div className="rounded-2xl border bg-card p-4">
        <p className="text-xs text-muted-foreground mb-2">Публичная ссылка</p>
        <div className="flex items-center gap-2">
          <code className="flex-1 text-sm bg-muted rounded-xl px-3 py-2 truncate">{salonUrl}</code>
          <Button variant="outline" size="icon" className="rounded-xl shrink-0" aria-label="Скопировать ссылку" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </Button>
        </div>
      </div>

      {/* Edit form */}
      {editing && (
        <div className="rounded-2xl border bg-card p-4 space-y-4">
          <div className="space-y-2">
            <Label>Название</Label>
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label>URL логотипа</Label>
            <Input value={editLogo} onChange={(e) => setEditLogo(e.target.value)} className="rounded-xl" placeholder="https://..." />
          </div>
          <Button className="rounded-xl" onClick={() => update.mutate()} disabled={!editName.trim() || update.isPending}>
            {update.isPending ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </div>
      )}

      {/* Masters */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2">
            <Users size={16} /> Мастера
          </h2>
        </div>

        {mastersLoading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-2xl" />
            ))}
          </div>
        )}

        {!mastersLoading && masters && masters.length === 0 && (
          <p className="text-sm text-muted-foreground py-4">В салоне пока нет мастеров</p>
        )}

        {masters?.map((m: MasterProfileSummary) => (
          <div key={m.id} className="rounded-2xl border bg-card p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={m.avatarUrl} />
                <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                  {m.displayName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium text-sm">{m.displayName}</p>
                <p className="text-xs text-muted-foreground">{m.city}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-xl text-destructive hover:bg-destructive/10"
              aria-label="Удалить мастера"
              onClick={() => remove.mutate(m.id)}
              disabled={remove.isPending}
            >
              <UserMinus size={14} />
            </Button>
          </div>
        ))}

        {/* Invite */}
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <p className="text-sm font-medium flex items-center gap-2">
            <Plus size={14} /> Пригласить мастера
          </p>
          <div className="flex gap-2">
            <Input
              value={inviteUserId}
              onChange={(e) => setInviteUserId(e.target.value)}
              placeholder="ID пользователя (UUID)"
              className="rounded-xl flex-1"
            />
            <Button
              className="rounded-xl"
              onClick={() => invite.mutate(inviteUserId)}
              disabled={!inviteUserId.trim() || invite.isPending}
            >
              {invite.isPending ? '...' : 'Пригласить'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function SalonSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-12 w-12 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <Skeleton className="h-16 rounded-2xl" />
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import Link from 'next/link'
import { LogOut, LayoutDashboard, ChevronRight, Trash2, HelpCircle, CreditCard, Smartphone, Tag, Bell, BarChart3, Shield } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { DeleteAccountDialog } from '@/components/shared/DeleteAccountDialog'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'
import { DataExportButton } from '@/components/shared/DataExportButton'
import { useConsentUiStore } from '@/stores/consent-ui'

const ROLE_LABEL: Record<string, string> = {
  CLIENT: 'Клиент',
  MASTER: 'Мастер',
  ADMIN: 'Администратор',
  SUPPORT: 'Поддержка',
}

function ProfileSkeleton() {
  return (
    <div data-testid="profile-skeleton" className="mx-auto max-w-lg px-4 pt-4 space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-16 rounded-lg" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
    </div>
  )
}

export default function ProfilePage() {
  const auth = useRequireAuth()
  const { user, logout, hydrated } = useAuthStore()
  const router = useRouter()

  if (!hydrated) return <ProfileSkeleton />
  if (!auth || !user) return null

  function handleLogout() {
    logout()
    router.replace('/')
  }

  const displayName = user.name ?? user.phone ?? user.email ?? 'Пользователь'
  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'Q'

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 space-y-4">
      {/* Deletion banner */}
      <PendingDeletionBanner user={user} />

      {/* User card */}
      <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4">
        <Avatar className="h-16 w-16">
          <AvatarFallback className="bg-primary/10 text-primary text-xl font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="font-bold font-display text-lg truncate">{displayName}</p>
          {user.phone && <p className="text-sm text-muted-foreground">{user.phone}</p>}
          {user.email && <p className="text-sm text-muted-foreground truncate">{user.email}</p>}
          <Badge variant="secondary" className="mt-1.5 text-xs rounded-lg">
            {ROLE_LABEL[user.role] ?? user.role}
          </Badge>
          {user.createdAt && (
            <p data-testid="member-since" className="text-xs text-muted-foreground mt-1">
              Участник с {new Date(user.createdAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>
      </div>

      {/* Master dashboard link */}
      {(user.role === 'MASTER' || user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
        <Link href="/master/dashboard">
          <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <LayoutDashboard size={18} className="text-primary" />
              </div>
              <div>
                <p className="font-medium">Кабинет мастера</p>
                <p className="text-xs text-muted-foreground">Управление записями и профилем</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-muted-foreground" />
          </div>
        </Link>
      )}

      {/* Stats */}
      <Link href="/profile/stats">
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <BarChart3 size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Моя статистика</p>
              <p className="text-xs text-muted-foreground">Визиты, расходы, избранное</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      {/* Help */}
      <Link href="/tickets">
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <HelpCircle size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Помощь</p>
              <p className="text-xs text-muted-foreground">Мои обращения в поддержку</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      {/* Promo codes */}
      <Link href="/profile/promo-codes">
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Tag size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Промокоды</p>
              <p className="text-xs text-muted-foreground">Персональные скидки и акции</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      {/* Saved cards */}
      <Link href="/profile/cards">
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <CreditCard size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Сохранённые карты</p>
              <p className="text-xs text-muted-foreground">Управление способами оплаты</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      {/* Notifications */}
      <Link href="/profile/notifications">
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Bell size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Уведомления</p>
              <p className="text-xs text-muted-foreground">Push, email, SMS — настройки каналов</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      {/* Trusted devices */}
      <Link href="/profile/devices">
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Smartphone size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Доверенные устройства</p>
              <p className="text-xs text-muted-foreground">Устройства для быстрой оплаты</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      {/* Privacy & consent */}
      <button
        type="button"
        onClick={() => useConsentUiStore.getState().openPreferences()}
        className="w-full"
      >
        <div className="rounded-2xl border border-border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors duration-[--duration-micro] cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Shield size={18} className="text-primary" />
            </div>
            <div className="text-left">
              <p className="font-medium">Конфиденциальность</p>
              <p className="text-xs text-muted-foreground">Аналитика, маркетинг, cookie</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </button>

      {/* Data export */}
      <DataExportButton />

      {/* Logout */}
      <Button
        variant="outline"
        className="w-full rounded-2xl h-12 text-destructive border-destructive/20 hover:bg-destructive/5"
        onClick={handleLogout}
      >
        <LogOut size={16} className="mr-2" />
        Выйти
      </Button>

      {/* Delete account */}
      {user.status === 'ACTIVE' && (
        <DeleteAccountDialog
          trigger={
            <Button
              variant="outline"
              className="w-full rounded-2xl h-12 text-destructive border-destructive/20 hover:bg-destructive/5"
              data-testid="delete-account-trigger"
            >
              <Trash2 size={16} className="mr-2" />
              Удалить аккаунт
            </Button>
          }
        />
      )}
    </div>
  )
}

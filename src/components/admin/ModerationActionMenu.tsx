'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { handleStaffError } from '@/lib/admin-api'
import {
  getModerationActions,
  type ModerationAction,
  type ModerationActionGroup,
  type ModerationActionSeverity,
  type ModerationSubject,
} from '@/lib/moderationActions'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

// One reusable moderation control, used from every admin panel. `compact` is a
// ⋮ dropdown for list rows; `full` is a labelled action bar for the detail hub.
interface ModerationActionMenuProps {
  subject: ModerationSubject
  /** Account (User) id — target for `account`-group actions. */
  userId: string
  /** Master-profile id — target for `moderation`-group actions (masters only). */
  masterId?: string | null
  variant: 'compact' | 'full'
  onDone?: () => void
}

const GROUP_LABEL: Record<ModerationActionGroup, string> = {
  moderation: 'Модерация профиля',
  account: 'Аккаунт',
}
const GROUP_ORDER: ModerationActionGroup[] = ['moderation', 'account']

const SUCCESS_MESSAGE: Record<string, string> = {
  approve: 'Профиль одобрен',
  unpause: 'Профиль снят с паузы',
  unblock: 'Профиль разблокирован',
  reactivate: 'Доступ восстановлен',
  pause: 'Профиль поставлен на паузу',
  reject: 'Профиль отклонён',
  suspend: 'Пользователь заблокирован',
  ban: 'Пользователь забанен',
  block: 'Профиль заблокирован',
}

/** Dropdown-item text color per severity (danger relies on the item variant). */
function itemToneClass(severity: ModerationActionSeverity): string {
  switch (severity) {
    case 'positive':
      return 'text-state-success focus:text-state-success'
    case 'warning':
      return 'text-amber-700 focus:text-amber-700 dark:text-amber-400 dark:focus:text-amber-400'
    default:
      return ''
  }
}

/** Button variant + extra classes per severity for the `full` action bar. */
function buttonTone(severity: ModerationActionSeverity): {
  variant: 'default' | 'outline' | 'destructive'
  className: string
} {
  switch (severity) {
    case 'positive':
      return { variant: 'default', className: 'bg-state-success-solid text-white hover:bg-state-success-solid/90' }
    case 'warning':
      return { variant: 'outline', className: 'text-amber-700 border-amber-300 hover:bg-amber-50 dark:text-amber-400 dark:border-amber-500/40 dark:hover:bg-amber-500/10' }
    case 'danger':
      return { variant: 'destructive', className: '' }
    default:
      return { variant: 'outline', className: '' }
  }
}

const CONFIRM_IMPACT_CLASS: Record<'info' | 'danger', string> = {
  info: 'border bg-surface-tinted text-foreground',
  danger: 'border-red-300 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200',
}

export function ModerationActionMenu({ subject, userId, masterId, variant, onDone }: ModerationActionMenuProps) {
  const qc = useQueryClient()
  const actions = getModerationActions(subject)
  const [active, setActive] = useState<ModerationAction | null>(null)
  const [pending, setPending] = useState(false)

  if (actions.length === 0) return null

  function invalidate() {
    qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
    qc.invalidateQueries({ queryKey: ['admin', 'users'] })
    qc.invalidateQueries({ queryKey: ['admin', 'moderation'] })
    qc.invalidateQueries({ queryKey: ['admin', 'bookings'] })
  }

  async function run(action: ModerationAction, reason?: string, category?: string) {
    // moderation-group actions hit /admin/masters/{masterId}; account-group hit
    // /admin/users/{userId}. Pick the right id — mixing them would 404 or worse.
    const targetId = action.group === 'moderation' ? masterId : userId
    if (!targetId) {
      toast.error('Не найден идентификатор для действия')
      return
    }
    setPending(true)
    try {
      await action.run(targetId, reason, category)
      toast.success(SUCCESS_MESSAGE[action.id] ?? 'Готово')
      invalidate()
      onDone?.()
    } catch (err) {
      handleStaffError(err)
    } finally {
      setPending(false)
      setActive(null)
    }
  }

  const groups = GROUP_ORDER
    .map((group) => ({ group, items: actions.filter((a) => a.group === group) }))
    .filter((g) => g.items.length > 0)

  const dialogs = (
    <>
      <ReasonDialog
        open={active !== null && active.requiresReason}
        onOpenChange={(v) => { if (!v) setActive(null) }}
        title={active?.label ?? ''}
        description="Укажите причину. Действие будет записано в аудит."
        actionLabel={active?.label ?? ''}
        actionVariant={active?.severity === 'danger' ? 'destructive' : 'default'}
        isPending={pending}
        impact={active?.bookingImpact}
        impactTone={active?.severity === 'danger' ? 'danger' : 'warning'}
        categories={active?.categories}
        onConfirm={(note, category) => { if (active) void run(active, note, category) }}
      />

      <AlertDialog open={active !== null && !active.requiresReason} onOpenChange={(v) => { if (!v) setActive(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{active?.label}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <div className={cn('rounded-xl px-3 py-2 text-sm font-medium', CONFIRM_IMPACT_CLASS[active?.severity === 'danger' ? 'danger' : 'info'])}>
                  {active?.bookingImpact}
                </div>
                <p>Подтвердите действие.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <Button
              variant={active?.severity === 'danger' ? 'destructive' : 'default'}
              className={active?.severity === 'positive' ? 'bg-state-success-solid text-white hover:bg-state-success-solid/90' : undefined}
              disabled={pending}
              onClick={() => { if (active) void run(active) }}
            >
              {pending ? 'Обработка...' : active?.label}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )

  if (variant === 'full') {
    const primary = actions.slice(0, 4)
    const overflow = actions.slice(4)
    return (
      <Card variant="flat" padding="sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold">Действия</span>
          {primary.map((a) => {
            const tone = buttonTone(a.severity)
            return (
              <Button
                key={a.id}
                variant={tone.variant}
                size="sm"
                className={cn('rounded-xl', tone.className)}
                disabled={pending}
                onClick={() => setActive(a)}
                title={a.bookingImpact}
              >
                <a.icon className="mr-1 h-4 w-4" /> {a.label}
              </Button>
            )
          })}
          {overflow.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="rounded-xl">
                  Ещё <MoreHorizontal className="ml-1 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {overflow.map((a) => (
                  <DropdownMenuItem
                    key={a.id}
                    variant={a.severity === 'danger' ? 'destructive' : 'default'}
                    className={cn('gap-2', itemToneClass(a.severity))}
                    title={a.bookingImpact}
                    onSelect={(e) => { e.preventDefault(); setActive(a) }}
                  >
                    <a.icon className="h-4 w-4" /> {a.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {dialogs}
      </Card>
    )
  }

  // compact
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" className="rounded-lg" aria-label="Действия модерации">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {groups.map((g, gi) => (
            <div key={g.group}>
              {gi > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel>{GROUP_LABEL[g.group]}</DropdownMenuLabel>
              {g.items.map((a) => (
                <DropdownMenuItem
                  key={a.id}
                  variant={a.severity === 'danger' ? 'destructive' : 'default'}
                  className={cn('gap-2', itemToneClass(a.severity))}
                  title={a.bookingImpact}
                  onSelect={(e) => { e.preventDefault(); setActive(a) }}
                >
                  <a.icon className="h-4 w-4" /> {a.label}
                </DropdownMenuItem>
              ))}
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialogs}
    </>
  )
}

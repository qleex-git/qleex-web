'use client'

import { Building2, User as UserIcon, Check, AlertCircle, Loader2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog'
import type { ProfileType } from './ProfileTypeSelector'

interface Point {
  icon: React.ElementType
  text: string
  muted?: boolean
}

const COPY: Record<ProfileType, { icon: React.ElementType; title: string; lead: string; points: Point[]; cta: string }> = {
  SALON_OWNER: {
    icon: Building2,
    title: 'Перейти на профиль салона?',
    lead: 'Вы сможете управлять командой мастеров, их расписанием и записями — всё в одном месте.',
    points: [
      { icon: Check, text: 'Будет создан салон на основе вашего профиля' },
      { icon: Check, text: 'Добавляйте мастеров и распределяйте записи между ними' },
      { icon: AlertCircle, text: 'Ваши услуги и расписание сохранятся, управление перейдёт на уровень салона', muted: true },
    ],
    cta: 'Перейти на салон',
  },
  INDIVIDUAL: {
    icon: UserIcon,
    title: 'Перейти на индивидуальный профиль?',
    lead: 'Вы снова будете принимать записи самостоятельно, без команды мастеров.',
    points: [
      { icon: Check, text: 'Вы продолжите принимать записи как мастер' },
      { icon: AlertCircle, text: 'Салон будет деактивирован — данные сохранятся, его можно восстановить позже', muted: true },
    ],
    cta: 'Перейти на индивидуальный',
  },
}

interface Props {
  /** The profile type we're switching TO. `null` keeps the dialog closed. */
  target: ProfileType | null
  isPending: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Centered confirmation modal for the profile-type switch (individual ↔ salon).
 * A deliberate, reassuring confirm step — the switch is a structural change, so we
 * explain exactly what happens (gains + the one reversible side-effect) before committing,
 * the way mature products gate any account-level mode change.
 */
export function ProfileTypeSwitchDialog({ target, isPending, onConfirm, onCancel }: Props) {
  const copy = target ? COPY[target] : null

  return (
    <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open && !isPending) onCancel() }}>
      <AlertDialogContent className="max-w-md gap-0 overflow-hidden p-0">
        {copy && (
          <>
            <div className="flex flex-col items-center px-6 pt-7 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <copy.icon size={26} />
              </div>
              <AlertDialogHeader className="space-y-2">
                <AlertDialogTitle className="text-center text-[18px] font-bold">{copy.title}</AlertDialogTitle>
                <AlertDialogDescription className="text-center text-[13px] leading-relaxed text-muted-foreground">
                  {copy.lead}
                </AlertDialogDescription>
              </AlertDialogHeader>
            </div>

            <ul className="mt-5 space-y-3 px-6">
              {copy.points.map((p) => (
                <li key={p.text} className="flex items-start gap-3">
                  <span
                    className={
                      p.muted
                        ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600'
                        : 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary'
                    }
                  >
                    <p.icon size={12} />
                  </span>
                  <span className={p.muted ? 'text-[13px] leading-snug text-muted-foreground' : 'text-[13px] leading-snug text-foreground'}>
                    {p.text}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex gap-3 border-t border-border-rest bg-surface-tinted/30 p-4">
              <button
                type="button"
                onClick={onCancel}
                disabled={isPending}
                className="flex-1 rounded-xl border border-border-rest bg-white py-2.5 text-[14px] font-medium text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-50"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isPending}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-[14px] font-bold text-white shadow-sm transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-60"
              >
                {isPending && <Loader2 size={15} className="animate-spin" />}
                {isPending ? 'Переключаем…' : copy.cta}
              </button>
            </div>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}

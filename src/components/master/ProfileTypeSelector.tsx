'use client'

import { User, Building2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ProfileType = 'INDIVIDUAL' | 'SALON_OWNER'

interface ProfileTypeSelectorProps {
  value: ProfileType | null
  onChange: (type: ProfileType) => void
}

const OPTIONS: { type: ProfileType; icon: React.ElementType; title: string; subtitle: string }[] = [
  {
    type: 'INDIVIDUAL',
    icon: User,
    title: 'Индивидуальный мастер',
    subtitle: 'Принимаю записи самостоятельно',
  },
  {
    type: 'SALON_OWNER',
    icon: Building2,
    title: 'Владелец салона',
    subtitle: 'Управляю командой мастеров',
  },
]

export function ProfileTypeSelector({ value, onChange }: ProfileTypeSelectorProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {OPTIONS.map(({ type, icon: Icon, title, subtitle }) => {
        const selected = value === type
        return (
          <button
            key={type}
            type="button"
            onClick={() => onChange(type)}
            className={cn(
              'flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition-all duration-150',
              selected
                ? 'border-primary bg-primary/5 shadow-sm shadow-primary/10'
                : 'border-border-rest bg-white hover:border-primary/30 hover:bg-surface-tinted/50',
            )}
          >
            <div className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors',
              selected
                ? 'bg-primary text-white'
                : 'bg-surface-tinted text-muted-foreground',
            )}>
              <Icon size={20} />
            </div>
            <div>
              <p className={cn(
                'text-[14px] font-semibold',
                selected ? 'text-primary' : 'text-foreground',
              )}>
                {title}
              </p>
              <p className="text-[12px] text-muted-foreground mt-0.5">{subtitle}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}

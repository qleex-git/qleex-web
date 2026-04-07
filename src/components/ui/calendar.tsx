'use client'

import { DayPicker } from 'react-day-picker'
import { ru } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight } from 'lucide-react'

function Calendar({
  className,
  classNames,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={ru}
      className={cn('p-3', className)}
      classNames={{
        months: 'relative flex flex-col',
        month: 'flex flex-col gap-4',
        month_caption: 'flex justify-center items-center h-8 text-sm font-semibold capitalize',
        nav: 'absolute top-3 inset-x-3 flex items-center justify-between z-10',
        button_previous: cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
          'border border-border-rest bg-white hover:bg-surface-tinted active:bg-surface-tinted',
        ),
        button_next: cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
          'border border-border-rest bg-white hover:bg-surface-tinted active:bg-surface-tinted',
        ),
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'text-muted-foreground w-9 font-normal text-[0.8rem] text-center',
        week: 'flex w-full mt-1',
        day: 'relative p-0 text-center text-sm',
        day_button: cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm font-normal transition-colors',
          'hover:bg-surface-tinted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
        ),
        selected: 'bg-primary text-white hover:bg-primary/90 rounded-lg',
        today: 'font-bold text-primary',
        outside: 'text-muted-foreground/40',
        disabled: 'text-muted-foreground/30 cursor-not-allowed hover:bg-transparent',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left'
            ? <ChevronLeft className="h-4 w-4" />
            : <ChevronRight className="h-4 w-4" />,
      }}
      {...props}
    />
  )
}

export { Calendar }

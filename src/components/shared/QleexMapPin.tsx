import { cn } from '@/lib/utils'

interface PricePillPinProps {
  label: string
  isSelected?: boolean
  isHovered?: boolean
}

/** Price pill pin for catalog map — Airbnb/Booking.com style */
export function PricePillPin({ label, isSelected = false, isHovered = false }: PricePillPinProps) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={cn(
          'rounded-full px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-all duration-150',
          'shadow-md border',
          isSelected
            ? 'bg-primary text-white border-primary shadow-lg scale-110'
            : isHovered
              ? 'bg-white text-foreground border-primary/40 shadow-lg scale-110'
              : 'bg-white text-foreground border-border-rest',
        )}
      >
        {label}
      </div>
      {/* Tail pointer */}
      <div
        className={cn(
          'h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent -mt-px transition-colors duration-150',
          isSelected ? 'border-t-primary' : 'border-t-white',
        )}
      />
    </div>
  )
}

interface SinglePinProps {
  isSelected?: boolean
}

/** Single location pin for master profile */
export function SinglePin({ isSelected = false }: SinglePinProps) {
  return (
    <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.268 21.732 0 14 0z"
        fill={isSelected ? 'var(--q-primary)' : '#6B5B6E'}
      />
      <circle cx="14" cy="14" r="5" fill="white" />
    </svg>
  )
}

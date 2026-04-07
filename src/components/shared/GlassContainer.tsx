import { cn } from '@/lib/utils'

interface GlassContainerProps {
  className?: string
  children: React.ReactNode
}

export function GlassContainer({ className, children }: GlassContainerProps) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-white/40 bg-white/75 backdrop-blur-xl shadow-2xl',
        className,
      )}
    >
      {children}
    </div>
  )
}

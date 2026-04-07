import { cn } from '@/lib/utils'

interface GradientTextProps {
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p'
  className?: string
  children: React.ReactNode
}

export function GradientText({
  as: Tag = 'span',
  className,
  children,
}: GradientTextProps) {
  return (
    <Tag
      className={cn(
        'font-display bg-[image:var(--gradient-brand)] bg-clip-text text-transparent',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

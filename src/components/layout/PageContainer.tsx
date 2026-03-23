'use client'

import { cn } from '@/lib/utils'

const variants = {
  narrow: 'max-w-lg',
  standard: 'max-w-3xl',
  wide: 'max-w-5xl',
  full: 'max-w-6xl',
} as const

type PageContainerVariant = keyof typeof variants

interface PageContainerProps {
  variant?: PageContainerVariant
  as?: 'main' | 'div'
  className?: string
  children: React.ReactNode
  id?: string
}

export function PageContainer({
  variant = 'wide',
  as: Tag = 'div',
  className,
  children,
  id,
}: PageContainerProps) {
  return (
    <Tag
      id={id ?? (Tag === 'main' ? 'main-content' : undefined)}
      className={cn('mx-auto w-full px-4 py-4 md:px-6 md:py-6', variants[variant], className)}
    >
      {children}
    </Tag>
  )
}

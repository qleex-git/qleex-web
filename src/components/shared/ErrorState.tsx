'use client'

import { useEffect, useRef } from 'react'
import { AlertTriangle, RefreshCw, Home, Copy } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  title?: string
  description?: string
  retryAction?: () => void
  retryLabel?: string
  homeHref?: string
  homeLabel?: string
  digest?: string
  className?: string
}

export function ErrorState({
  title = 'Что-то пошло не так',
  description = 'Произошла непредвиденная ошибка. Попробуйте обновить страницу',
  retryAction,
  retryLabel = 'Попробовать снова',
  homeHref = '/',
  homeLabel = 'На главную',
  digest,
  className,
}: ErrorStateProps) {
  const iconRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = iconRef.current
    if (!el) return
    el.classList.add('animate-error-shake')
    function handleEnd() { el?.classList.remove('animate-error-shake') }
    el.addEventListener('animationend', handleEnd)
    return () => el.removeEventListener('animationend', handleEnd)
  }, [])

  return (
    <div className={cn('flex min-h-[50vh] flex-col items-center justify-center px-5 text-center', className)}>
      <div ref={iconRef} className="relative mb-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-state-error/10">
          <AlertTriangle size={36} className="text-red-400" />
        </div>
        <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-red-100 ring-4 ring-surface-base" />
      </div>

      <h2 className="font-display text-[20px] font-bold text-foreground">{title}</h2>
      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-text-secondary">{description}</p>

      {digest && (
        <button
          onClick={() => { navigator.clipboard.writeText(digest); toast.success('Код ошибки скопирован', { duration: 1500 }) }}
          className="mt-3 flex items-center gap-1.5 rounded-lg bg-surface-tinted px-3 py-1.5 font-mono text-[11px] text-text-muted transition-colors hover:bg-surface-tinted/80 active:scale-[0.97]"
        >
          {digest}
          <Copy size={10} className="opacity-50" />
        </button>
      )}

      <div className="mt-6 flex gap-3">
        {retryAction && (
          <button
            onClick={retryAction}
            className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_2px_12px_rgba(var(--raw-violet-rgb),0.25)] transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <RefreshCw size={15} />
            {retryLabel}
          </button>
        )}
        <Link
          href={homeHref}
          className="flex items-center gap-2 rounded-xl border border-border-interactive px-5 py-2.5 text-[14px] font-medium text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <Home size={15} />
          {homeLabel}
        </Link>
      </div>
    </div>
  )
}

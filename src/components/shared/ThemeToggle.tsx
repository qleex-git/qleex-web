'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTMA } from '@/hooks/useTelegramApp'

/**
 * Light/dark theme switch (à la Yandex Eda: follows the OS by default, one tap
 * to override). Placed in the header actions row and in the account menu.
 *
 * - `icon`      — compact 44px round button for header/toolbar rows.
 * - `menuItem`  — full-width labelled row for popovers / the profile page.
 *
 * Inside a Telegram Mini App the theme is driven by Telegram (see Providers'
 * `forcedTheme`), so the control renders nothing there — a manual toggle would
 * be a no-op.
 */
export function ThemeToggle({
  variant = 'icon',
  className,
}: {
  variant?: 'icon' | 'menuItem' | 'sidebar'
  className?: string
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const { isTMA } = useTMA()
  // next-themes only knows the resolved theme after mount; render a stable
  // placeholder first paint to avoid a hydration mismatch + icon flip.
  const [mounted, setMounted] = useState(false)
  // Defer (not synchronous) to satisfy react-hooks/set-state-in-effect — same
  // pattern as TMAProvider. Flips to the resolved-theme icon after hydration.
  useEffect(() => {
    queueMicrotask(() => setMounted(true))
  }, [])

  // Telegram owns the theme inside the Mini App.
  if (isTMA === true) return null

  const isDark = resolvedTheme === 'dark'
  const next = isDark ? 'light' : 'dark'
  const label = isDark ? 'Светлая тема' : 'Тёмная тема'

  const toggle = () => setTheme(next)

  if (variant === 'sidebar') {
    // Flat row that matches staff-sidebar nav items (no icon chip).
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground',
          className,
        )}
      >
        {mounted && isDark ? <Sun size={16} className="shrink-0" /> : <Moon size={16} className="shrink-0" />}
        {mounted ? label : 'Тема'}
      </button>
    )
  }

  if (variant === 'menuItem') {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        className={cn(
          'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted',
          className,
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-tinted">
          {mounted && isDark ? <Sun size={18} /> : <Moon size={18} />}
        </span>
        <span>{mounted ? label : 'Тема'}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-11 w-11 items-center justify-center rounded-xl bg-surface-tinted text-foreground transition-colors hover:bg-border-rest active:scale-[0.97]',
        className,
      )}
    >
      {mounted && isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

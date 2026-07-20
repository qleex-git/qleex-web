'use client'

import { useEffect } from 'react'
import { useTheme } from 'next-themes'

/**
 * Keeps `<meta name="theme-color">` in sync with the ACTUAL app theme (the
 * next-themes `.dark` class), not the OS `prefers-color-scheme`. The static
 * metadata in layout.tsx can only key off the OS scheme, so a user who
 * force-toggles the theme would otherwise get browser chrome from the wrong
 * theme (a white mobile status bar over a dark page, or vice-versa).
 *
 * Colours mirror the body surface token `--q-surface-base`:
 * light `#FAFAF8` / dark `#16131C`.
 */
export function ThemeColorSync() {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const color = resolvedTheme === 'dark' ? '#16131C' : '#FAFAF8'
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', color)
  }, [resolvedTheme])

  return null
}

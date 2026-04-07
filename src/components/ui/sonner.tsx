"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
  Copy,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, toast, type ToasterProps } from "sonner"

/**
 * Copy toast message text to clipboard.
 * Finds the text content from the toast DOM element.
 */
function copyToastText(toastId: string | number) {
  const el = document.querySelector(`[data-sonner-toast][data-id="${toastId}"]`)
  if (!el) return
  const title = el.querySelector('[data-title]')?.textContent ?? ''
  const desc = el.querySelector('[data-description]')?.textContent ?? ''
  const text = [title, desc].filter(Boolean).join('\n')
  if (text) {
    navigator.clipboard.writeText(text)
    toast.success('Скопировано', { duration: 1500, id: 'copy-confirm' })
  }
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      toastOptions={{
        className: 'select-text cursor-text',
        style: { userSelect: 'text' },
      }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--q-surface-card)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--q-border-rest)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster, copyToastText }

'use client'

import { Copy, Check } from 'lucide-react'
import { useState, useCallback, useEffect, useRef } from 'react'
import { shortId } from '@/lib/format'
import { toast } from 'sonner'

export function CopyIdButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  // Track the pending "revert to uncopied" timer so we can clear it both on
  // unmount and on re-click. Without this, a button unmounted within 1.5s
  // (e.g. a dialog closes after the copy action) left a dangling state-update.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(id)
    toast.success('ID скопирован')
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setCopied(false)
      timerRef.current = null
    }, 1500)
  }, [id])

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 font-mono text-xs hover:text-primary transition-colors"
      title={id}
    >
      {shortId(id)}
      {copied ? <Check size={14} className="text-state-success" /> : <Copy size={14} className="opacity-50" />}
    </button>
  )
}

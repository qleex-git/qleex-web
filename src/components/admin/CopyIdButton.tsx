'use client'

import { Copy, Check } from 'lucide-react'
import { useState, useCallback } from 'react'
import { shortId } from '@/lib/format'
import { toast } from 'sonner'

export function CopyIdButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(id)
    toast.success('ID скопирован')
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [id])

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 font-mono text-xs hover:text-primary transition-colors"
      title={id}
    >
      {shortId(id)}
      {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} className="opacity-50" />}
    </button>
  )
}

'use client'

import { useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useQuickReplies, useQuickReplyMutations } from '@/hooks/useQuickReplies'
import { Trash2, Plus, Loader2 } from 'lucide-react'

interface QuickReplyManagerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Master-only: manage canned chat responses (defaults are read-only; add/delete your own). */
export function QuickReplyManager({ open, onOpenChange }: QuickReplyManagerProps) {
  const { data: replies, isLoading } = useQuickReplies(open)
  const { create, remove } = useQuickReplyMutations()
  const [text, setText] = useState('')

  const handleAdd = () => {
    const trimmed = text.trim()
    if (!trimmed) return
    create.mutate(trimmed, { onSuccess: () => setText('') })
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Шаблоны ответов" context="chat">
      <div className="flex flex-col gap-3 p-1">
        <div className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAdd() } }}
            placeholder="Новый шаблон…"
            maxLength={1000}
            className="flex-1 rounded-xl"
            data-testid="quick-reply-add-input"
          />
          <Button size="icon" className="shrink-0 rounded-xl" onClick={handleAdd} disabled={create.isPending || !text.trim()} aria-label="Добавить шаблон">
            {create.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="size-5 animate-spin text-text-muted" /></div>
        ) : (
          <ul className="divide-y divide-border" data-testid="quick-reply-manage-list">
            {(replies ?? []).map((qr) => (
              <li key={qr.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1 truncate text-sm text-text">{qr.text}</span>
                {qr.isDefault ? (
                  <span className="shrink-0 rounded-full bg-surface-tinted px-2 py-0.5 text-[10px] text-text-muted">по умолчанию</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => remove.mutate(qr.id)}
                    className="shrink-0 rounded-lg p-1.5 text-state-error hover:bg-surface-tinted"
                    aria-label="Удалить шаблон"
                    data-testid="quick-reply-delete"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </ResponsiveSheet>
  )
}

'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useClientNote, useUpsertClientNote } from '@/hooks/useClientCrm'

interface ClientCardNotesTabProps {
  clientId: string
}

export function ClientCardNotesTab({ clientId }: ClientCardNotesTabProps) {
  const { data: note, isLoading } = useClientNote(clientId)
  const upsert = useUpsertClientNote()
  const [value, setValue] = useState('')
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const savingRef = useRef(false)
  const initialized = useRef(false)

  // Sync from server on load
  useEffect(() => {
    if (note && !initialized.current) {
      setValue(note.note ?? '')
      initialized.current = true
    }
  }, [note])

  // Reset when clientId changes
  useEffect(() => {
    initialized.current = false
    setValue('')
    setSaveState('idle')
  }, [clientId])

  const save = useCallback(
    (text: string) => {
      if (savingRef.current) return
      savingRef.current = true
      setSaveState('saving')
      upsert.mutate(
        { clientId, data: { note: text } },
        {
          onSuccess: () => {
            setSaveState('saved')
            setTimeout(() => setSaveState('idle'), 2000)
          },
          onError: () => {
            setSaveState('idle')
          },
          onSettled: () => {
            savingRef.current = false
          },
        },
      )
    },
    [clientId, upsert],
  )

  const handleChange = useCallback(
    (text: string) => {
      setValue(text)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => save(text), 1500)
    },
    [save],
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        <div className="h-32 w-full bg-muted rounded-xl animate-pulse" />
      </div>
    )
  }

  return (
    <div data-testid="notes-tab" className="space-y-2 py-2">
      <label className="text-xs font-medium text-muted-foreground">
        Заметки о клиенте (видны только вам)
      </label>
      <textarea
        data-testid="notes-textarea"
        className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-ring min-h-[160px]"
        rows={6}
        maxLength={2000}
        placeholder="Предпочтения, особенности, история..."
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={() => {
          if (timerRef.current) {
            clearTimeout(timerRef.current)
            timerRef.current = null
          }
          const serverNote = note?.note ?? ''
          if (value !== serverNote) save(value)
        }}
      />
      <div className="flex items-center justify-between">
        <p data-testid="notes-save-state" className="text-[10px] text-muted-foreground">
          {saveState === 'saving' && 'Сохранение...'}
          {saveState === 'saved' && 'Сохранено'}
        </p>
        <p className="text-[10px] text-muted-foreground">{value.length} / 2000</p>
      </div>
    </div>
  )
}

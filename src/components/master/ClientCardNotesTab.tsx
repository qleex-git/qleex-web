'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useClientNote, useUpsertClientNote } from '@/hooks/useClientCrm'
import { AlertTriangle, Copy, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ClientCardNotesTabProps {
  clientId: string
}

export function ClientCardNotesTab({ clientId }: ClientCardNotesTabProps) {
  return <ClientCardNotesInner key={clientId} clientId={clientId} />
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function ClientCardNotesInner({ clientId }: ClientCardNotesTabProps) {
  const { data: note, isLoading } = useClientNote(clientId)
  const upsert = useUpsertClientNote()

  // ── Alert field ──
  const serverAlert = note?.alert ?? ''
  const [prevServerAlert, setPrevServerAlert] = useState(serverAlert)
  const [alertValue, setAlertValue] = useState('')
  if (serverAlert !== prevServerAlert) { setPrevServerAlert(serverAlert); setAlertValue(serverAlert) }

  // ── Notes field ──
  const serverNote = note?.note ?? ''
  const [prevServerNote, setPrevServerNote] = useState(serverNote)
  const [noteValue, setNoteValue] = useState('')
  if (serverNote !== prevServerNote) { setPrevServerNote(serverNote); setNoteValue(serverNote) }

  // ── Formula field ──
  const serverFormula = note?.formula ?? ''
  const [prevServerFormula, setPrevServerFormula] = useState(serverFormula)
  const [formulaValue, setFormulaValue] = useState('')
  if (serverFormula !== prevServerFormula) { setPrevServerFormula(serverFormula); setFormulaValue(serverFormula) }

  const [noteSaveState, setNoteSaveState] = useState<SaveState>('idle')
  const [alertSaveState, setAlertSaveState] = useState<SaveState>('idle')
  const [formulaSaveState, setFormulaSaveState] = useState<SaveState>('idle')
  const [copied, setCopied] = useState(false)

  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const formulaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const save = useCallback(
    (field: 'note' | 'alert' | 'formula', text: string, setSaveState: (s: SaveState) => void) => {
      setSaveState('saving')
      const data: Record<string, unknown> = {}
      if (field === 'note') data.note = text
      if (field === 'alert') { if (text) data.alert = text; else data.clearAlert = true }
      if (field === 'formula') { if (text) data.formula = text; else data.clearFormula = true }
      upsert.mutate(
        { clientId, data: data as Parameters<typeof upsert.mutate>[0]['data'] },
        {
          onSuccess: () => { setSaveState('saved'); setTimeout(() => setSaveState('idle'), 2000) },
          onError: () => setSaveState('error'),
        },
      )
    },
    [clientId, upsert],
  )

  // Factory that produces a debounced onChange handler. Refs are only passed
  // through — .current is touched inside the returned closure (on user input),
  // never during render — so the react-hooks/refs warning is a false positive here.
  const makeHandler = useCallback(
    (
      field: 'note' | 'alert' | 'formula',
      setValue: (s: string) => void,
      timerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
      setSaveState: (s: SaveState) => void,
    ) => (text: string) => {
      setValue(text)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => save(field, text, setSaveState), 1500)
    },
    [save],
  )

  // eslint-disable-next-line react-hooks/refs -- factory closure only; .current is read on input, not render
  const handleNoteChange = makeHandler('note', setNoteValue, noteTimerRef, setNoteSaveState)
  // eslint-disable-next-line react-hooks/refs -- factory closure only; .current is read on input, not render
  const handleAlertChange = makeHandler('alert', setAlertValue, alertTimerRef, setAlertSaveState)
  // eslint-disable-next-line react-hooks/refs -- factory closure only; .current is read on input, not render
  const handleFormulaChange = makeHandler('formula', setFormulaValue, formulaTimerRef, setFormulaSaveState)

  const handleBlur = (field: 'note' | 'alert' | 'formula', value: string, serverValue: string, timerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>, setSaveState: (s: SaveState) => void) => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
    if (value !== serverValue) save(field, value, setSaveState)
  }

  const handleCopyFormula = () => {
    if (formulaValue) {
      navigator.clipboard.writeText(formulaValue)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  useEffect(() => {
    // Capture ref values at effect run so cleanup reads the same timers we set up,
    // not whatever a later render might have changed them to.
    const noteT = noteTimerRef
    const alertT = alertTimerRef
    const formulaT = formulaTimerRef
    return () => {
      if (noteT.current) clearTimeout(noteT.current)
      if (alertT.current) clearTimeout(alertT.current)
      if (formulaT.current) clearTimeout(formulaT.current)
    }
  }, [])

  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        <div className="h-16 w-full rounded-xl motion-shimmer" />
        <div className="h-32 w-full rounded-xl motion-shimmer" />
        <div className="h-24 w-full rounded-xl motion-shimmer" />
      </div>
    )
  }

  return (
    <div data-testid="notes-tab" className="space-y-5 py-2">
      {/* ═══ ALERT ═══ */}
      <div>
        <label htmlFor="client-note-alert" className="flex items-center gap-1 text-[11px] font-semibold text-state-error/80 uppercase tracking-wide mb-1">
          <AlertTriangle size={11} /> Предупреждение
        
        <textarea
          id="client-note-alert"
          aria-label="Предупреждение"
          data-testid="alert-textarea"
          className="w-full rounded-lg border border-state-error/20 bg-state-error/5 px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-state-error/30 min-h-[60px]"
          rows={2}
          maxLength={500}
          placeholder="Аллергия, противопоказания, важные заметки..."
          value={alertValue}
          onChange={(e) => handleAlertChange(e.target.value)}
          onBlur={() => handleBlur('alert', alertValue, serverAlert, alertTimerRef, setAlertSaveState)}
        />
        </label>
        <SaveStatus state={alertSaveState} />
      </div>

      {/* ═══ NOTES ═══ */}
      <div>
        {/* eslint-disable-next-line jsx-a11y/label-has-for */}
        <label htmlFor="client-note-notes" className="text-[11px] font-semibold text-foreground/50 uppercase tracking-wide mb-1 block">
          Заметки
        </label>
        <textarea
          id="client-note-notes"
          aria-label="Заметки"
          data-testid="notes-textarea"
          className="w-full rounded-lg border border-border-rest bg-white px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-primary/20 min-h-[120px]"
          rows={5}
          maxLength={2000}
          placeholder="Предпочтения, особенности, история..."
          value={noteValue}
          onChange={(e) => handleNoteChange(e.target.value)}
          onBlur={() => handleBlur('note', noteValue, serverNote, noteTimerRef, setNoteSaveState)}
        />
        <div className="flex items-center justify-between">
          <SaveStatus state={noteSaveState} />
          <p className="text-[10px] text-foreground/30">{noteValue.length} / 2000</p>
        </div>
      </div>

      {/* ═══ FORMULA ═══ */}
      <div>
        <div className="flex items-center justify-between mb-1">
          {/* eslint-disable-next-line jsx-a11y/label-has-for */}
          <label htmlFor="client-note-formula" className="text-[11px] font-semibold text-foreground/50 uppercase tracking-wide">
            Формула / Рецептура
          </label>
          {formulaValue && (
            <button
              onClick={handleCopyFormula}
              className="flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 transition-colors"
            >
              {copied ? <Check size={10} /> : <Copy size={10} />}
              {copied ? 'Скопировано' : 'Копировать'}
            </button>
          )}
        </div>
        <textarea
          id="client-note-formula"
          aria-label="Формула / Рецептура"
          data-testid="formula-textarea"
          className="w-full rounded-lg border border-border-rest bg-white px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-1 focus:ring-primary/20 min-h-[80px] font-mono"
          rows={3}
          maxLength={5000}
          placeholder="Состав окрашивания, рецептура, особенности ухода..."
          value={formulaValue}
          onChange={(e) => handleFormulaChange(e.target.value)}
          onBlur={() => handleBlur('formula', formulaValue, serverFormula, formulaTimerRef, setFormulaSaveState)}
        />
        <div className="flex items-center justify-between">
          <SaveStatus state={formulaSaveState} />
          {note?.formulaUpdatedAt && (
            <p className="text-[10px] text-foreground/30">
              Обновлено: {new Date(note.formulaUpdatedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function SaveStatus({ state }: { state: SaveState }) {
  return (
    <p className={cn(
      'text-[10px]',
      state === 'saving' && 'text-foreground/40',
      state === 'saved' && 'text-state-success',
      state === 'error' && 'text-state-error',
      state === 'idle' && 'text-transparent',
    )}>
      {state === 'saving' && 'Сохранение...'}
      {state === 'saved' && 'Сохранено'}
      {state === 'error' && 'Ошибка сохранения'}
      {state === 'idle' && '\u00A0'}
    </p>
  )
}

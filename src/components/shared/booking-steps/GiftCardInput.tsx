'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { giftCardsApi } from '@/lib/api'
import { track } from '@/lib/analytics'
import { Gift } from 'lucide-react'

export function GiftCardInput({
  applied,
  deduction,
  onApply,
  onClear,
  disabled,
}: {
  applied: string | null
  deduction: number
  onApply: (code: string, deduction: number) => void
  onClear: () => void
  disabled?: boolean
}) {
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCheck() {
    if (!code.trim()) return
    setChecking(true)
    setError(null)
    try {
      const res = await giftCardsApi.check(code.trim())
      const result = res.data?.data
      if (!result || result.balance <= 0) {
        setError('Сертификат недействителен или израсходован')
        return
      }
      if (result.isRedeemed === false) {
        setError('Сертификат ещё не активирован')
        return
      }
      onApply(code.trim(), result.balance)
      track('gift_card_applied', { balance: result.balance })
    } catch {
      setError('Не удалось проверить сертификат')
    } finally {
      setChecking(false)
    }
  }

  if (applied) {
    return (
      <div data-testid="gift-card-applied" className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 space-y-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Gift size={14} className="text-primary" />
            Сертификат применён
          </span>
          <button
            onClick={onClear}
            className="text-xs text-muted-foreground hover:text-foreground"
            disabled={disabled}
          >
            Убрать
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Будет списано до {deduction} &#8381; с баланса сертификата
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Gift size={12} />
        Сертификат
      </label>
      <div className="flex gap-2">
        <Input
          data-testid="gift-card-input"
          value={code}
          onChange={(e) => { setCode(e.target.value); setError(null) }}
          placeholder="Код сертификата"
          className="rounded-xl text-sm h-9"
          disabled={disabled || checking}
        />
        <Button
          data-testid="gift-card-apply-btn"
          variant="outline"
          size="sm"
          className="rounded-xl h-9 shrink-0"
          onClick={handleCheck}
          disabled={!code.trim() || checking || disabled}
        >
          {checking ? '...' : 'Применить'}
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

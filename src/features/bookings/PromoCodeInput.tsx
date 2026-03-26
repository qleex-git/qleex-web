'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { useValidatePromo, useBestPromo } from '@/hooks/usePromoCode'
import { X, Loader2, Tag, Check } from 'lucide-react'
import type { PaymentMode } from '@/types/api'

type PromoValidationFailure =
  | 'NOT_FOUND'
  | 'DISABLED'
  | 'EXPIRED'
  | 'NOT_ACTIVE_YET'
  | 'MIN_ORDER_NOT_MET'
  | 'MAX_USES_REACHED'
  | 'ALREADY_USED'
  | 'FULL_CARD_REQUIRED'
  | 'SELF_USE_NOT_ALLOWED'

const FAILURE_MESSAGES: Record<PromoValidationFailure, string> = {
  NOT_FOUND: 'Промокод не найден',
  DISABLED: 'Промокод недоступен',
  EXPIRED: 'Промокод истёк',
  NOT_ACTIVE_YET: 'Промокод ещё не активен',
  MIN_ORDER_NOT_MET: 'Сумма заказа ниже минимальной',
  MAX_USES_REACHED: 'Промокод исчерпан',
  ALREADY_USED: 'Вы уже использовали этот промокод',
  FULL_CARD_REQUIRED: 'Только при оплате картой целиком',
  SELF_USE_NOT_ALLOWED: 'Нельзя использовать собственный код',
}

type PromoInputState =
  | { kind: 'hidden' }
  | { kind: 'checking' }
  | { kind: 'suggested'; code: string; discountRubles: number }
  | { kind: 'applied'; code: string; discountRubles: number }
  | { kind: 'manual'; error?: string; errorCode?: PromoValidationFailure }

interface PromoCodeInputProps {
  serviceId: string
  masterId: string
  paymentMode: PaymentMode
  onApply: (code: string, discountRubles: number) => void
  onClear: () => void
}

export function PromoCodeInput({
  serviceId,
  masterId,
  paymentMode,
  onApply,
  onClear,
}: PromoCodeInputProps) {
  const [state, setState] = useState<PromoInputState>({ kind: 'hidden' })
  const [inputValue, setInputValue] = useState('')

  const validatePromo = useValidatePromo()
  const { data: bestPromo, isLoading: bestLoading } = useBestPromo(
    serviceId,
    masterId,
    paymentMode,
  )

  // Derive state from best promo query
  const derivedState = (() => {
    if (paymentMode !== 'FULL_CARD') return { kind: 'hidden' as const }
    // If user has manually interacted, preserve that state
    if (state.kind === 'applied' || state.kind === 'manual') return state
    if (bestLoading) return { kind: 'checking' as const }
    if (bestPromo && bestPromo.valid) {
      return { kind: 'suggested' as const, code: bestPromo.code, discountRubles: bestPromo.discountRubles }
    }
    return { kind: 'manual' as const }
  })()

  // Sync derived state to component state for interactive transitions
  useEffect(() => {
    if (paymentMode !== 'FULL_CARD') {
      setState({ kind: 'hidden' })
      onClear()
      return
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMode])

  // Reset on service change
  useEffect(() => {
    if (paymentMode !== 'FULL_CARD') return
    setState({ kind: 'checking' })
    onClear()
    setInputValue('')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId])

  // Use derived state for rendering
  const renderState = state.kind === 'applied' || state.kind === 'manual' ? state : derivedState

  const handleApplySuggested = useCallback(() => {
    if (renderState.kind !== 'suggested') return
    setState({ kind: 'applied', code: renderState.code, discountRubles: renderState.discountRubles })
    onApply(renderState.code, renderState.discountRubles)
  }, [renderState, onApply])

  const handleRemove = useCallback(() => {
    setState({ kind: 'manual' })
    setInputValue('')
    onClear()
  }, [onClear])

  const handleManualSubmit = useCallback(async () => {
    const code = inputValue.trim().toUpperCase()
    if (!code) return

    try {
      const result = await validatePromo.mutateAsync({
        code,
        serviceId,
        masterId,
        paymentMode,
      })

      if (result.valid) {
        setState({ kind: 'applied', code: result.code, discountRubles: result.discountRubles })
        onApply(result.code, result.discountRubles)
      } else {
        const errorCode = result.reasonCode as PromoValidationFailure | undefined
        setState({
          kind: 'manual',
          error: errorCode ? FAILURE_MESSAGES[errorCode] : 'Промокод недействителен',
          errorCode,
        })
      }
    } catch {
      setState({ kind: 'manual', error: 'Ошибка проверки промокода' })
    }
  }, [inputValue, serviceId, masterId, paymentMode, validatePromo, onApply])

  if (renderState.kind === 'hidden') return null

  if (renderState.kind === 'checking') {
    return (
      <div data-testid="promo-checking" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        <span>Проверяем промокоды...</span>
      </div>
    )
  }

  if (renderState.kind === 'suggested') {
    return (
      <div data-testid="promo-suggested" className="rounded-xl border border-primary/30 bg-primary/5 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag size={14} className="text-primary shrink-0" />
            <span className="text-sm">
              <span className="font-medium">{renderState.code}</span>
              <span className="text-muted-foreground"> — скидка {renderState.discountRubles} ₽</span>
            </span>
          </div>
          <Button
            data-testid="promo-apply-suggested"
            size="sm"
            variant="outline"
            className="h-7 px-3 text-xs rounded-lg"
            onClick={handleApplySuggested}
          >
            Применить
          </Button>
        </div>
      </div>
    )
  }

  if (renderState.kind === 'applied') {
    return (
      <div data-testid="promo-applied" className="rounded-xl border border-green-500/30 bg-green-50 dark:bg-green-950/20 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Check size={14} className="text-green-600 shrink-0" />
            <span className="text-sm">
              <span className="font-medium">{renderState.code}</span>
              <span className="text-green-700 dark:text-green-400"> — скидка {renderState.discountRubles} ₽</span>
            </span>
          </div>
          <button
            data-testid="promo-remove"
            onClick={handleRemove}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Убрать промокод"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    )
  }

  // manual state
  return (
    <div data-testid="promo-manual" className="space-y-1.5">
      <div className="flex gap-2">
        <input
          data-testid="promo-input"
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value.toUpperCase())
            if (state.kind === 'manual' && state.error) setState({ kind: 'manual' })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleManualSubmit()
            }
          }}
          placeholder="Промокод"
          className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <Button
          data-testid="promo-apply-btn"
          size="sm"
          variant="outline"
          className="h-9 px-4 rounded-xl"
          onClick={handleManualSubmit}
          disabled={!inputValue.trim() || validatePromo.isPending}
        >
          {validatePromo.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            'Применить'
          )}
        </Button>
      </div>
      {renderState.kind === 'manual' && renderState.error && (
        <p data-testid="promo-error" className="text-xs text-destructive px-1">
          {renderState.error}
        </p>
      )}
    </div>
  )
}

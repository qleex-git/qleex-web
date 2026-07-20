'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'
import { useValidatePromo, useBestPromo } from '@/hooks/usePromoCode'
import { showPromoCodesUi } from '@/lib/payment-visibility'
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

  const derivedState = (() => {
    if (paymentMode !== 'FULL_CARD') return { kind: 'hidden' as const }
    if (state.kind === 'applied' || state.kind === 'manual') return state
    if (bestLoading) return { kind: 'checking' as const }
    if (bestPromo && bestPromo.valid) {
      return { kind: 'suggested' as const, code: bestPromo.code, discountRubles: bestPromo.discountRubles }
    }
    return { kind: 'manual' as const }
  })()

  // Latest-prop refs: onClear is not memoized by every caller, so including it in
  // effect deps would re-fire on every parent render. Refs give us the current
  // function without subscribing to it.
  const onClearRef = useRef(onClear)
  useEffect(() => {
    onClearRef.current = onClear
  })

  useEffect(() => {
    if (paymentMode !== 'FULL_CARD') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- derive "hidden" state from prop
      setState({ kind: 'hidden' })
      onClearRef.current()
    }
  }, [paymentMode])

  useEffect(() => {
    if (paymentMode !== 'FULL_CARD') return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to "checking" on service change
    setState({ kind: 'checking' })
    onClearRef.current()
    setInputValue('')
  }, [serviceId, paymentMode])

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

  // Offline Settlement Mode — defense-in-depth after all hooks (Rules of
  // Hooks). Caller (BookingStepConfirm) gates mount; this protects future
  // unwrapped call sites.
  if (!showPromoCodesUi()) return null

  if (renderState.kind === 'hidden') return null

  if (renderState.kind === 'checking') return null

  if (renderState.kind === 'suggested') {
    return (
      <div data-testid="promo-suggested" className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
        <div className="flex items-center gap-2">
          <Tag size={14} className="text-primary shrink-0" />
          <span className="text-sm">
            <span className="font-medium text-foreground">{renderState.code}</span>
            <span className="text-text-muted"> — скидка {renderState.discountRubles} ₽</span>
          </span>
        </div>
        <button
          data-testid="promo-apply-suggested"
          onClick={handleApplySuggested}
          className="shrink-0 rounded-lg border border-primary/30 bg-card px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/5"
        >
          Применить
        </button>
      </div>
    )
  }

  if (renderState.kind === 'applied') {
    return (
      <div data-testid="promo-applied" className="flex items-center justify-between rounded-xl border border-state-success/30 bg-state-success/5 px-4 py-3">
        <div className="flex items-center gap-2">
          <Check size={14} className="text-state-success shrink-0" />
          <span className="text-sm">
            <span className="font-medium text-foreground">{renderState.code}</span>
            <span className="text-state-success"> — скидка {renderState.discountRubles} ₽</span>
          </span>
        </div>
        <button
          data-testid="promo-remove"
          onClick={handleRemove}
          className="flex h-7 w-7 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
          aria-label="Убрать промокод"
        >
          <X size={14} />
        </button>
      </div>
    )
  }

  // manual state
  return (
    <div data-testid="promo-manual" className="space-y-2">
      <div className="flex gap-2">
        <input
          aria-label="Промокод"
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
          {...fieldErrorProps(renderState.kind === 'manual' && !!renderState.error, 'promo-error')}
          className="flex-1 rounded-xl border border-border-rest bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20 aria-invalid:border-state-error"
        />
        <button
          data-testid="promo-apply-btn"
          onClick={handleManualSubmit}
          disabled={!inputValue.trim() || validatePromo.isPending}
          className="shrink-0 rounded-xl border border-border-rest bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-40"
        >
          {validatePromo.isPending ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            'Применить'
          )}
        </button>
      </div>
      <FormError
        id="promo-error"
        data-testid="promo-error"
        className="px-1 text-xs"
      >
        {renderState.kind === 'manual' ? renderState.error : undefined}
      </FormError>
    </div>
  )
}

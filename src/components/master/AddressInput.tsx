'use client'

import { useId, useCallback, useRef } from 'react'
import { AddressSuggestions } from 'react-dadata'
import type { DaDataSuggestion, DaDataAddress } from 'react-dadata'
import { cn } from '@/lib/utils'

import './AddressInput.css'

interface AddressInputProps {
  value: string
  onChange: (value: string, lat?: number, lng?: number) => void
  placeholder?: string
  error?: boolean
  disabled?: boolean
}

export function AddressInput({
  value,
  onChange,
  placeholder = 'Начните вводить адрес...',
  error,
  disabled,
}: AddressInputProps) {
  const uid = useId()
  // Track whether the last value came from a DaData suggestion (with coordinates)
  const hadSuggestionRef = useRef(false)

  const handleChange = useCallback(
    (suggestion: DaDataSuggestion<DaDataAddress> | undefined) => {
      if (!suggestion) return
      hadSuggestionRef.current = true
      const lat = suggestion.data.geo_lat ? parseFloat(suggestion.data.geo_lat) : undefined
      const lng = suggestion.data.geo_lon ? parseFloat(suggestion.data.geo_lon) : undefined
      onChange(suggestion.value, lat, lng)
    },
    [onChange],
  )

  // Sync free-form text on blur (react-dadata only calls onChange on suggestion selection)
  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      const text = e.target.value
      if (text !== value && !hadSuggestionRef.current) {
        // User typed manually without selecting a suggestion — no coordinates
        onChange(text)
      }
      hadSuggestionRef.current = false
    },
    [onChange, value],
  )

  // Also sync on every keystroke so form validation works in real-time
  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      hadSuggestionRef.current = false
      onChange(e.target.value)
    },
    [onChange],
  )

  return (
    <AddressSuggestions
      token=""
      url="/api/dadata"
      uid={uid}
      defaultQuery={value}
      onChange={handleChange}
      delay={300}
      minChars={3}
      count={7}
      inputProps={{
        placeholder,
        disabled,
        autoComplete: 'off',
        onBlur: handleBlur,
        onChange: handleInput,
        className: cn(
          'h-11 w-full rounded-xl border bg-surface-base pl-4 pr-4 text-[14px] text-foreground outline-none transition-colors',
          'placeholder:text-muted-foreground/50',
          'focus:border-primary focus:ring-2 focus:ring-primary/10',
          error ? 'border-state-error' : 'border-border-rest',
        ),
      }}
      containerClassName="qleex-dadata-container"
      suggestionsClassName="qleex-dadata-suggestions"
      suggestionClassName="qleex-dadata-suggestion"
      currentSuggestionClassName="qleex-dadata-suggestion--current"
      highlightClassName="qleex-dadata-highlight"
    />
  )
}

'use client'

import { useCallback, useMemo, useRef, useEffect } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'

// --- Codecs ---

export interface FilterCodec<T> {
  parse: (raw: string | null) => T
  serialize: (value: T) => string | undefined // undefined = remove from URL
  default: T
}

export function stringCodec(defaultVal = ''): FilterCodec<string> {
  return {
    parse: (raw) => raw ?? defaultVal,
    serialize: (value) => (value === defaultVal ? undefined : value),
    default: defaultVal,
  }
}

export function numberCodec(defaultVal: number): FilterCodec<number> {
  return {
    parse: (raw) => {
      if (raw == null) return defaultVal
      const n = Number(raw)
      return Number.isFinite(n) ? n : defaultVal
    },
    serialize: (value) => (value === defaultVal ? undefined : String(value)),
    default: defaultVal,
  }
}

export function enumCodec<E extends string>(values: readonly E[], defaultVal: E): FilterCodec<E> {
  return {
    parse: (raw) => (raw != null && (values as readonly string[]).includes(raw) ? (raw as E) : defaultVal),
    serialize: (value) => (value === defaultVal ? undefined : value),
    default: defaultVal,
  }
}

// --- Hook ---

type CodecMap<T extends Record<string, unknown>> = {
  [K in keyof T]: FilterCodec<T[K]>
}

interface UseFilterParamsConfig<T extends Record<string, unknown>> {
  codecs: CodecMap<T>
  debounceKeys?: (keyof T)[]
  debounceMs?: number
}

export function useFilterParams<T extends Record<string, unknown>>(config: UseFilterParamsConfig<T>) {
  const { codecs, debounceKeys = [], debounceMs = 300 } = config
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const timerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  // Parse current values from URL
  const filters = useMemo(() => {
    const result = {} as T
    for (const key of Object.keys(codecs) as (keyof T & string)[]) {
      result[key] = codecs[key].parse(searchParams.get(key))
    }
    return result
  }, [codecs, searchParams])

  // Count non-default values (exclude 'page')
  const activeCount = useMemo(() => {
    let count = 0
    for (const key of Object.keys(codecs) as (keyof T & string)[]) {
      if (key === 'page') continue
      const serialized = codecs[key].serialize(filters[key])
      if (serialized !== undefined) count++
    }
    return count
  }, [codecs, filters])

  // Write to URL (always replace, never push)
  const writeToUrl = useCallback(
    (updates: Partial<Record<keyof T & string, unknown>>, resetPage = false) => {
      const params = new URLSearchParams(searchParams.toString())

      for (const [key, value] of Object.entries(updates)) {
        const codec = codecs[key as keyof T]
        if (!codec) continue
        const serialized = (codec as FilterCodec<unknown>).serialize(value)
        if (serialized !== undefined) {
          params.set(key, serialized)
        } else {
          params.delete(key)
        }
      }

      if (resetPage && 'page' in codecs) {
        params.delete('page')
      }

      const qs = params.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [codecs, searchParams, router, pathname],
  )

  const setFilter = useCallback(
    <K extends keyof T & string>(key: K, value: T[K]) => {
      const isDebounced = debounceKeys.includes(key)
      const resetPage = key !== 'page'

      if (isDebounced) {
        if (timerRef.current[key]) clearTimeout(timerRef.current[key])
        timerRef.current[key] = setTimeout(() => {
          writeToUrl({ [key]: value } as Partial<Record<keyof T & string, unknown>>, resetPage)
        }, debounceMs)
      } else {
        writeToUrl({ [key]: value } as Partial<Record<keyof T & string, unknown>>, resetPage)
      }
    },
    [debounceKeys, debounceMs, writeToUrl],
  )

  // Batch update: writes several keys in ONE router.replace. Required when a single
  // handler sets multiple filters — sequential setFilter calls each read the same
  // pre-render searchParams snapshot, so the last write would clobber the others.
  const setFilters = useCallback(
    (updates: Partial<{ [K in keyof T & string]: T[K] }>) => {
      const resetPage = Object.keys(updates).some((k) => k !== 'page')
      writeToUrl(updates as Partial<Record<keyof T & string, unknown>>, resetPage)
    },
    [writeToUrl],
  )

  const resetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    for (const key of Object.keys(codecs)) {
      params.delete(key)
    }
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [codecs, searchParams, router, pathname])

  // Cleanup debounce timers
  useEffect(() => {
    const timers = timerRef.current
    return () => {
      for (const timer of Object.values(timers)) {
        clearTimeout(timer)
      }
    }
  }, [])

  return { filters, setFilter, setFilters, resetFilters, activeCount }
}

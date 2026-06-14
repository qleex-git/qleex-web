'use client'

import { useCallback, useState } from 'react'
import { usePermission, type PermissionUXState } from '@/hooks/usePermission'
import type { LatLng } from './types'

/**
 * Generic geolocation primitive — reusable across catalog, booking flow,
 * client profile "Мои адреса", and AddressPicker. Keeps catalog-specific
 * URL/sort logic out of the hook.
 *
 * Consumers:
 * - `useCatalogGeo` (thin wrapper in src/hooks) — orchestrates URL + sort
 * - `AddressPicker`/`MasterAddressPicker` — used directly via the geolocate button
 * - `Home "рядом с вами"` section — one-shot geolocate for initial sort
 */

export type GeolocationErrorCode =
  | 'unsupported'
  | 'denied'
  | 'timeout'
  | 'unavailable'

export interface GeolocationError {
  code: GeolocationErrorCode
  message: string
}

export interface UseCurrentLocationReturn {
  permission: PermissionUXState
  isRequesting: boolean
  error: GeolocationError | null
  /**
   * Request the user's current position. Returns null on failure; the reason
   * lives in `error` state so UI can render the proper prompt/hint.
   * Default timeout 10s, no high accuracy (fast cold-start over meters).
   */
  request: (opts?: { highAccuracy?: boolean; timeoutMs?: number }) => Promise<LatLng | null>
  /** Reset error state, e.g. when the user retries via a new UI action. */
  clearError: () => void
}

/**
 * Heads-up: this hook never auto-prompts. Call `request()` from a user
 * gesture (tap) so browsers don't treat it as an abuse vector.
 */
export function useCurrentLocation(): UseCurrentLocationReturn {
  const permissionHook = usePermission('geolocation')
  const [isRequesting, setIsRequesting] = useState(false)
  const [error, setError] = useState<GeolocationError | null>(null)

  const clearError = useCallback(() => setError(null), [])

  const request = useCallback<UseCurrentLocationReturn['request']>(
    ({ highAccuracy = false, timeoutMs = 10_000 } = {}) => {
      return new Promise<LatLng | null>((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setError({ code: 'unsupported', message: 'Геолокация не поддерживается' })
          resolve(null)
          return
        }
        if (permissionHook.isDenied) {
          setError({
            code: 'denied',
            message: 'Геолокация отключена. Включите в настройках браузера.',
          })
          resolve(null)
          return
        }
        setIsRequesting(true)
        setError(null)
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setIsRequesting(false)
            resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude })
          },
          (err) => {
            setIsRequesting(false)
            const code: GeolocationErrorCode =
              err.code === err.PERMISSION_DENIED
                ? 'denied'
                : err.code === err.TIMEOUT
                  ? 'timeout'
                  : 'unavailable'
            setError({
              code,
              message:
                code === 'denied'
                  ? 'Геолокация отключена. Включите в настройках браузера.'
                  : code === 'timeout'
                    ? 'Не удалось определить местоположение — попробуйте ещё раз'
                    : 'Не удалось определить местоположение',
            })
            resolve(null)
          },
          { enableHighAccuracy: highAccuracy, timeout: timeoutMs, maximumAge: 60_000 },
        )
      })
    },
    [permissionHook.isDenied],
  )

  return {
    permission: permissionHook.state,
    isRequesting,
    error,
    request,
    clearError,
  }
}

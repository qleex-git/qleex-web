import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { identitiesApi, type IdentityListResponse, type ProviderName } from '@/lib/api/identities'
import { handleMutationError } from '@/lib/handle-mutation-error'

/**
 * React Query mutations + queries for the Stage-4 connected-accounts
 * surface. Thin wrappers around `identitiesApi` that route errors through
 * the standard `handleMutationError` toast pipeline. Each mutation
 * invalidates the `['identities']` query on success so the FE list
 * refreshes.
 *
 * The actual OAuth picker flow + step-up coordination lives in the
 * component layer (StepUpModal, GoogleSignInButton, AppleSignInButton) —
 * these hooks just expose the wire calls.
 */

const IDENTITIES_QUERY_KEY = ['identities'] as const

export function useIdentities(enabled = true) {
  return useQuery({
    queryKey: IDENTITIES_QUERY_KEY,
    queryFn: async () => {
      const res = await identitiesApi.list()
      return res.data.data as IdentityListResponse
    },
    staleTime: 30_000,
    enabled,
  })
}

/**
 * Fetch a fresh server-issued nonce before each Google/Apple connect.
 * Returns just the nonce string for caller convenience. Not cached —
 * each connect attempt needs a fresh single-use nonce.
 */
export function useRequestConnectNonce() {
  return useMutation({
    mutationFn: async () => {
      const res = await identitiesApi.connectNonce()
      return res.data.data!.nonce
    },
    onError: (e) => handleMutationError(e, 'Не удалось подготовить безопасное подключение'),
  })
}

export function useConnectGoogleIdentity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ idToken, nonce }: { idToken: string; nonce: string }) =>
      identitiesApi.connectGoogle(idToken, nonce),
    onSuccess: () => qc.invalidateQueries({ queryKey: IDENTITIES_QUERY_KEY }),
    onError: (e) => handleMutationError(e, 'Не удалось подключить Google'),
  })
}

export function useConnectAppleIdentity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ idToken, nonce }: { idToken: string; nonce: string }) =>
      identitiesApi.connectApple(idToken, nonce),
    onSuccess: () => qc.invalidateQueries({ queryKey: IDENTITIES_QUERY_KEY }),
    onError: (e) => handleMutationError(e, 'Не удалось подключить Apple'),
  })
}

/**
 * Start the Telegram link flow — returns the deeplink for the FE to open
 * in a new tab. The actual identity creation happens out-of-band when the
 * user taps Start in TG; FE should poll [useIdentities] for ~90s after
 * opening the deeplink to detect the new identity row.
 */
export function useConnectTelegramIdentity() {
  return useMutation({
    mutationFn: () => identitiesApi.connectTelegram(),
    onError: (e) => handleMutationError(e, 'Не удалось подготовить ссылку Telegram'),
  })
}

export function useDisconnectIdentity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ provider }: { provider: ProviderName }) => identitiesApi.disconnect(provider),
    onSuccess: () => qc.invalidateQueries({ queryKey: IDENTITIES_QUERY_KEY }),
    onError: (e) => handleMutationError(e, 'Не удалось отключить'),
  })
}

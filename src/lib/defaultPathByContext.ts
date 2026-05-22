/**
 * Per-ctx default landing path. Single source of truth — imported by both
 * `auth/utils.ts.getDefaultRedirect` AND `urls.ts.buildLocalAuthUrl` to
 * detect default-collision returnTo collapse.
 *
 * Owner: routing — see CODEOWNERS.
 */
import type { HostContext } from './routes'

export const DEFAULT_PATH_BY_CTX: Record<Exclude<HostContext, 'dev' | 'unknown'>, string> = {
  client: '/masters',
  master: '/dashboard',
  admin: '/dashboard',
  support: '/dashboard',
}

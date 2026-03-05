import { retrieveLaunchParams } from '@telegram-apps/sdk'

/** Synchronous check: are we inside Telegram Mini App? */
export function isTelegramMiniApp(): boolean {
  if (typeof window === 'undefined') return false
  try { retrieveLaunchParams(); return true } catch { return false }
}

/** Get raw initData string for auth. Returns undefined outside TMA. */
export function getRawInitData(): string | undefined {
  if (typeof window === 'undefined') return undefined
  try { return retrieveLaunchParams().initDataRaw as string | undefined } catch { return undefined }
}

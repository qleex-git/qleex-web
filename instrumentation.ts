// Точка входа серверного и edge-Sentry для Next.js 15.3+ / SDK 10.
//
// Аудит прода 2026-07-30 (парная правка к `instrumentation-client.ts`):
// `sentry.server.config.ts` и `sentry.edge.config.ts` — конвенция SDK ≤8. С v9
// Next выполняет серверную инициализацию только через `register()` в этом файле,
// поэтому оба конфига лежали мёртвым грузом и `Sentry.init` на сервере не звался.
//
// Конфиги не переписываем — импортируем ради side-effect'а, по одному на рантайм:
// Node и Edge инициализируются разными сборками SDK, и импорт node-версии в
// edge-рантайме падает на отсутствующих модулях.
import * as Sentry from '@sentry/nextjs'

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config')
  }
  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config')
  }
}

/**
 * Ошибки серверных компонентов и route handler'ов. Без этого экспорта до Sentry
 * доезжают только те исключения, которые перехватили error-boundary на клиенте.
 */
export const onRequestError = Sentry.captureRequestError

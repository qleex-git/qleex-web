// Контракт: Sentry действительно инициализируется, а не просто лежит в зависимостях.
//
// Аудит прода 2026-07-30. В репозитории были `sentry.client.config.ts`,
// `sentry.server.config.ts`, `withSentryConfig` в next.config и вызовы
// `Sentry.captureException` в error-boundary — всё выглядело настроенным. Но SDK 10
// с Next 15.3+ выполняет инициализацию ТОЛЬКО из `instrumentation-client.ts` (клиент)
// и `register()` в `instrumentation.ts` (сервер/edge). Обоих файлов не было, поэтому
// `Sentry.init` не вызывался нигде: в бандле лежал мёртвый SDK.
//
// Тест — скан исходников: он ловит и удаление файлов, и «тихий» апгрейд SDK, после
// которого точка входа снова переедет.

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const read = (f: string) => readFileSync(join(root, f), 'utf8')

describe('Sentry wiring', () => {
  it('клиентская точка входа существует там, где её ищет Next', () => {
    expect(existsSync(join(root, 'instrumentation-client.ts'))).toBe(true)
  })

  it('серверная точка входа существует и экспортирует register()', () => {
    expect(existsSync(join(root, 'instrumentation.ts'))).toBe(true)
    expect(read('instrumentation.ts')).toMatch(/export async function register\(\)/)
  })

  it('клиентская точка входа подключает конфиг с init и PII-скраббером', () => {
    const entry = read('instrumentation-client.ts')
    expect(entry).toContain('./sentry.client.config')
    const config = read('sentry.client.config.ts')
    expect(config).toContain('Sentry.init')
    // Скраббер обязателен: без него в Sentry уедут телефоны и email из хлебных крошек.
    expect(config).toContain('scrubSentryEvent')
  })

  it('серверная точка входа разводит node и edge по рантаймам', () => {
    const entry = read('instrumentation.ts')
    expect(entry).toContain('./sentry.server.config')
    expect(entry).toContain('./sentry.edge.config')
    expect(entry).toContain('NEXT_RUNTIME')
  })

  it('инструментирование навигации и серверных ошибок подключено', () => {
    expect(read('instrumentation-client.ts')).toContain('captureRouterTransitionStart')
    expect(read('instrumentation.ts')).toContain('captureRequestError')
  })

  it('init выключается сам, когда DSN не задан — сборка без DSN не должна падать', () => {
    expect(read('sentry.client.config.ts')).toMatch(/enabled:\s*!!process\.env\.NEXT_PUBLIC_SENTRY_DSN/)
  })
})

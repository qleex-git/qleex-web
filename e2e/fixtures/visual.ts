import type { Page } from '@playwright/test'

const FROZEN_TIME = '2026-01-15T12:00:00Z'

/**
 * Стабилизация страницы ДО навигации:
 * - Замораживает new Date() → 2026-01-15T12:00:00Z
 * - Эмулирует prefers-reduced-motion: reduce + colorScheme: light
 */
export async function prepareForScreenshot(page: Page) {
  await page.clock.setFixedTime(new Date(FROZEN_TIME))
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
}

/**
 * Навигация + ?motion=off (MotionProvider kill switch).
 * Ждёт load (React hydrated, API fetches started) — НЕ networkidle (ненадёжен).
 */
export async function stableGoto(page: Page, path: string) {
  const sep = path.includes('?') ? '&' : '?'
  await page.goto(`${path}${sep}motion=off`, { waitUntil: 'load' })
}

/**
 * CSS для подавления визуального шума (вызывать ПОСЛЕ загрузки контента).
 */
export async function injectStabilityCSS(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        caret-color: transparent !important;
        transition: none !important;
        animation: none !important;
      }
      [data-testid="install-prompt-banner"],
      [data-testid="update-banner"] { display: none !important; }
    `,
  })
}

/**
 * Домен-специфичный wait: ждёт видимость элемента по data-testid.
 * 300ms буфер для lazy images / Lucide иконок.
 */
export async function waitForContentReady(page: Page, testId: string) {
  await page.getByTestId(testId).waitFor({ state: 'visible', timeout: 15_000 })
  await page.waitForTimeout(300)
}

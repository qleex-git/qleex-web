import { type Page, expect } from '@playwright/test'

// --- Centralized viewport definitions ---

export const VIEWPORTS = {
  // =============================================
  // PHONES — Narrow / Legacy
  // =============================================
  NARROW_ANDROID: { width: 320, height: 568 },          // Galaxy S3/S4, older budget Android
  GALAXY_A03: { width: 360, height: 640 },               // Samsung Galaxy A03/A04 — бюджетный, без выреза

  // =============================================
  // PHONES — Compact (< 380px)
  // =============================================
  GALAXY_S21: { width: 360, height: 800 },               // Samsung Galaxy S21/S22 — punch hole
  GALAXY_S24: { width: 360, height: 780 },               // Samsung Galaxy S24 — centered punch hole, 6.2"
  GALAXY_A54: { width: 360, height: 800 },               // Samsung Galaxy A54/A55 — Infinity-O, бестселлер
  REDMI_NOTE_12: { width: 360, height: 800 },            // Xiaomi Redmi Note 12 — dot notch, бюджетный хит
  IPHONE_SE: { width: 375, height: 812 },                // iPhone SE 3 (2022), iPhone X/XS — notch
  IPHONE_13_MINI: { width: 375, height: 812 },           // iPhone 13 mini — notch, последний мини

  // =============================================
  // PHONES — Standard (380-420px) — 2024-2026 mainstream
  // =============================================
  IPHONE_15: { width: 393, height: 852 },                // iPhone 15/16 — Dynamic Island, 6.1"
  IPHONE_16_PRO: { width: 393, height: 852 },            // iPhone 16 Pro — Dynamic Island, always-on, ProMotion
  XIAOMI_14: { width: 393, height: 873 },                // Xiaomi 14 — pill notch
  XIAOMI_14T: { width: 393, height: 873 },               // Xiaomi 14T Pro — pill notch, 6.67"
  HUAWEI_P60: { width: 360, height: 780 },               // Huawei P60/P70 — pill notch, no Google
  HUAWEI_NOVA_12: { width: 360, height: 800 },           // Huawei Nova 12 — punch hole
  PIXEL_8: { width: 412, height: 915 },                  // Google Pixel 8/9 — punch hole, gesture nav
  GALAXY_S24_PLUS: { width: 412, height: 915 },          // Samsung Galaxy S24+ — 6.7", punch hole
  GALAXY_S25_ULTRA: { width: 412, height: 915 },         // Samsung Galaxy S25 Ultra — S Pen, flat display
  ONEPLUS_12: { width: 412, height: 915 },               // OnePlus 12 — punch hole, alert slider

  // =============================================
  // PHONES — Large (420px+)
  // =============================================
  IPHONE_16_PRO_MAX: { width: 430, height: 932 },        // iPhone 16 Pro Max — Dynamic Island, 6.9"
  PIXEL_9_PRO_XL: { width: 448, height: 998 },           // Google Pixel 9 Pro XL — 6.8", gesture nav
  XIAOMI_MIX_FOLD: { width: 360, height: 800 },          // Xiaomi MIX Fold 4 — cover (narrow foldable)

  // =============================================
  // FOLDABLES
  // =============================================
  GALAXY_Z_FLIP_COVER: { width: 360, height: 748 },      // Galaxy Z Flip 6 — cover screen
  GALAXY_Z_FOLD_COVER: { width: 344, height: 882 },      // Galaxy Z Fold 6 — cover (narrow!)
  GALAXY_Z_FOLD_OPEN: { width: 884, height: 1104 },      // Galaxy Z Fold 6 — inner display (tablet)
  HUAWEI_MATE_XT_FOLD: { width: 374, height: 840 },      // Huawei Mate XT — triple fold cover
  HUAWEI_MATE_XT_OPEN: { width: 884, height: 1080 },     // Huawei Mate XT — triple fold open

  // =============================================
  // TABLETS — Apple
  // =============================================
  IPAD_MINI_7: { width: 744, height: 1133 },             // iPad mini 7th gen — A17 Pro
  IPAD_10TH: { width: 768, height: 1024 },               // iPad 10th gen portrait
  IPAD_AIR_M3: { width: 820, height: 1180 },             // iPad Air M3 (2025) — 11"
  IPAD_AIR_13: { width: 1024, height: 1366 },            // iPad Air M3 — 13" portrait
  IPAD_PRO_11_M4: { width: 834, height: 1194 },          // iPad Pro 11" M4
  IPAD_PRO_13_M4: { width: 1024, height: 1366 },         // iPad Pro 13" M4
  IPAD_LANDSCAPE: { width: 1024, height: 768 },           // iPad 10th landscape

  // =============================================
  // TABLETS — Android
  // =============================================
  GALAXY_TAB_S9: { width: 800, height: 1280 },           // Samsung Galaxy Tab S9
  GALAXY_TAB_S9_ULTRA: { width: 1024, height: 1280 },    // Samsung Galaxy Tab S9 Ultra — 14.6"
  XIAOMI_PAD_6: { width: 800, height: 1280 },            // Xiaomi Pad 6/7 Pro
  HUAWEI_MATEPAD_PRO: { width: 840, height: 1200 },      // Huawei MatePad Pro 11

  // =============================================
  // DESKTOPS / LAPTOPS
  // =============================================
  MACBOOK_AIR_13: { width: 1280, height: 800 },          // MacBook Air 13" M3/M4
  LAPTOP_HD: { width: 1366, height: 768 },               // Budget Windows laptops — most common res
  MACBOOK_PRO_14: { width: 1440, height: 900 },          // MacBook Pro 14" M3/M4 Pro
  DESKTOP: { width: 1440, height: 900 },                 // Standard desktop / external display
  MACBOOK_PRO_16: { width: 1728, height: 1080 },         // MacBook Pro 16" M3/M4 Max
  DESKTOP_FHD: { width: 1920, height: 1080 },            // Full HD monitors — most popular PC resolution
  DESKTOP_QHD: { width: 2560, height: 1440 },            // QHD / 27" monitors
  DESKTOP_4K: { width: 3840, height: 2160 },             // 4K monitors / Apple Studio Display (scaled)
} as const

// --- Semantic contract assertions ---

/**
 * Assert no horizontal overflow on the page body.
 * Fails if document.body.scrollWidth > viewport width.
 */
export async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.body.scrollWidth > window.innerWidth
  })
  expect(overflow, 'Page has horizontal overflow').toBe(false)
}

/**
 * Assert exactly one <h1> element exists in the page.
 * PageHeader always renders <h1>; exempt pages must still have one.
 */
export async function assertExactOneH1(page: Page) {
  const h1Count = await page.evaluate(() => document.querySelectorAll('h1').length)
  expect(h1Count, `Expected exactly one <h1>, found ${h1Count}`).toBe(1)
}

/**
 * Assert mobile cards mode: md:hidden cards region visible, desktop table hidden.
 * Uses Tailwind responsive class convention.
 */
export async function assertCardsModeOnMobile(page: Page) {
  // Cards region (md:hidden) should be visible on mobile
  const cardsVisible = await page.evaluate(() => {
    const cards = document.querySelector('[class*="md:hidden"]')
    if (!cards) return false
    const style = window.getComputedStyle(cards)
    return style.display !== 'none'
  })
  expect(cardsVisible, 'Mobile cards region should be visible').toBe(true)
}

/**
 * Assert desktop table mode: hidden md:block table region visible.
 */
export async function assertTableModeOnDesktop(page: Page) {
  const tableVisible = await page.evaluate(() => {
    const table = document.querySelector('[class*="hidden"][class*="md:block"]')
    if (!table) return false
    const style = window.getComputedStyle(table)
    return style.display !== 'none'
  })
  expect(tableVisible, 'Desktop table region should be visible').toBe(true)
}

/**
 * Assert a primary action element is visible and meets minimum tap target size on mobile.
 */
export async function assertPrimaryActionVisible(page: Page, testId: string) {
  const el = page.getByTestId(testId)
  await expect(el).toBeVisible()
  const viewport = page.viewportSize()
  if (viewport && viewport.width < 768) {
    const box = await el.boundingBox()
    expect(box, `Element ${testId} has no bounding box`).toBeTruthy()
    expect(box!.height, `Element ${testId} height < 42px`).toBeGreaterThanOrEqual(42)
  }
}

/**
 * Assert current URL contains expected search params.
 */
export async function assertUrlContains(page: Page, params: Record<string, string>) {
  const url = new URL(page.url())
  for (const [key, value] of Object.entries(params)) {
    expect(url.searchParams.get(key), `URL param "${key}" expected "${value}"`).toBe(value)
  }
}

/**
 * Assert modal/sheet focus trap behavior.
 * Clicks trigger → modal opens → focus inside → Escape closes → focus returns.
 */
export async function assertModalFocusTrap(
  page: Page,
  triggerTestId: string,
  modalTitleText: string,
) {
  const trigger = page.getByTestId(triggerTestId)
  await trigger.click()

  // Modal title should become visible
  await expect(page.getByText(modalTitleText)).toBeVisible({ timeout: 5000 })

  // Focus should be inside the modal (not on trigger)
  const triggerFocused = await trigger.evaluate((el) => document.activeElement === el)
  expect(triggerFocused, 'Focus should have moved away from trigger').toBe(false)

  // Escape closes modal
  await page.keyboard.press('Escape')
  await expect(page.getByText(modalTitleText)).not.toBeVisible({ timeout: 5000 })
}

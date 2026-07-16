// Admin analytics chart palette — the single source of series colors for every
// analytics page, replacing the per-page inline hex that used to drift (the same
// "records" series was #8b5cf6 on one page and #3b82f6 on another).
//
// Brand + semantic-state colors are sourced from design-system CSS custom
// properties so they stay theme-aware (violet brand, success/error tokens follow
// light/dark). Purely-categorical accents stay as brand-neutral literals — they
// carry no semantic meaning, so a fixed hue keeps series distinguishable without
// a token per accent. recharts accepts `var(--x)` strings for SVG fill/stroke.
//
// This module lives under the admin zone (admin-owned); it is not a shared token.
export const chartColor = {
  brand: 'var(--color-primary)', // violet brand — was #8b5cf6
  success: 'var(--color-state-success)', // was #10b981
  error: 'var(--color-state-error)', // was #ef4444
  blue: '#3b82f6',
  indigo: '#6366f1',
  amber: '#f59e0b',
} as const

// Categorical ramp for pie / multi-series charts, deterministic order.
export const chartSeries: readonly string[] = [
  chartColor.brand,
  chartColor.blue,
  chartColor.success,
  chartColor.amber,
  chartColor.error,
  chartColor.indigo,
]

import { Unbounded, Manrope, Lora } from 'next/font/google'

/**
 * Fonts for the shareable master story image (ShareAssetsCard → makeStory).
 * Loaded via next/font/google so they are self-hosted (served from our own
 * origin) — Google Fonts via <link> would be blocked by the prod CSP
 * (style-src/font-src 'self'). Cyrillic subset is required: master names render
 * in Cyrillic on the story canvas.
 *
 * The canvas reads each family via `.style.fontFamily` and awaits
 * `document.fonts.load(...)` before drawing. Apply the `.variable` classNames
 * to a rendered element so next/font actually injects the @font-face.
 */
export const storyDisplay = Unbounded({
  subsets: ['cyrillic', 'latin'],
  weight: ['800'], // name only
  display: 'swap',
  variable: '--font-story-display',
})

export const storyBody = Manrope({
  subsets: ['cyrillic', 'latin'],
  weight: ['600', '700'], // kicker 700, rating/url 600
  display: 'swap',
  variable: '--font-story-body',
})

export const storyBrand = Lora({
  subsets: ['cyrillic', 'latin'],
  weight: ['700'],
  display: 'swap',
  variable: '--font-story-brand',
})

/** First (real) family name from a next/font family string, for canvas `ctx.font`. */
export function primaryFamily(fontFamily: string): string {
  const first = fontFamily.split(',')[0]?.trim() ?? fontFamily
  return first.replace(/^['"]|['"]$/g, '')
}

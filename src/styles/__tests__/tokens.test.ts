import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const GLOBALS_CSS_PATH = resolve(__dirname, '../../app/globals.css')

function readGlobals(): string {
  return readFileSync(GLOBALS_CSS_PATH, 'utf-8')
}

describe('Design Token Integrity', () => {
  const css = readGlobals()

  describe('Foundation tokens (--raw-*)', () => {
    const expectedRaw = [
      '--raw-violet',
      '--raw-violet-rgb',
      '--raw-gold',
      '--raw-gold-rgb',
      '--raw-dark',
      '--raw-dark-rgb',
      '--raw-white',
      '--raw-warm-white',
      '--raw-violet-light',
      '--raw-violet-border',
      '--raw-violet-focus',
      '--raw-violet-muted',
      '--raw-gold-light',
      '--raw-gold-border',
      '--raw-gold-text',
      '--raw-text-deep',
      '--raw-text-secondary',
      '--raw-text-muted',
      '--raw-text-placeholder',
      '--raw-footer-surface',
      '--raw-success',
      '--raw-error',
    ]

    it.each(expectedRaw)('declares %s', (token) => {
      expect(css).toContain(`${token}:`)
    })
  })

  describe('Semantic tokens (--q-*)', () => {
    const expectedSemantic = [
      '--q-primary',
      '--q-accent',
      '--q-foreground',
      '--q-surface-base',
      '--q-surface-card',
      '--q-surface-tinted',
      '--q-surface-gold',
      '--q-surface-footer',
      '--q-border-rest',
      '--q-border-interactive',
      '--q-border-focus',
      '--q-border-gold',
      '--q-text-deep',
      '--q-text-secondary',
      '--q-text-muted',
      '--q-text-placeholder',
      '--q-text-gold',
      '--q-state-success',
      '--q-state-error',
    ]

    it.each(expectedSemantic)('declares %s', (token) => {
      expect(css).toContain(`${token}:`)
    })

    it.each(expectedSemantic)('%s references a foundation token (var(--raw-*))', (token) => {
      const regex = new RegExp(`${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*var\\(--raw-`)
      expect(css).toMatch(regex)
    })
  })

  describe('Tailwind @theme inline mappings', () => {
    const expectedThemeMappings = [
      '--color-surface-tinted',
      '--color-surface-gold',
      '--color-surface-base',
      '--color-surface-footer',
      '--color-border-rest',
      '--color-border-interactive',
      '--color-border-focus',
      '--color-border-gold',
      '--color-text-deep',
      '--color-text-secondary',
      '--color-text-muted',
      '--color-text-placeholder',
      '--color-text-gold',
      '--color-state-success',
      '--color-state-error',
      '--font-display',
    ]

    it.each(expectedThemeMappings)('maps %s in @theme inline', (token) => {
      expect(css).toContain(`${token}:`)
    })
  })

  describe('Gradient and shadow tokens', () => {
    it('declares --gradient-brand', () => {
      expect(css).toContain('--gradient-brand:')
    })

    it('--gradient-brand uses foundation token references, not raw hex', () => {
      const match = css.match(/--gradient-brand:\s*([^;]+);/)
      expect(match).toBeTruthy()
      expect(match![1]).toContain('var(--raw-violet)')
      expect(match![1]).toContain('var(--raw-gold)')
      expect(match![1]).not.toMatch(/#[0-9A-Fa-f]{6}/)
    })

    it('declares shadow tokens', () => {
      expect(css).toContain('--shadow-elevated:')
      expect(css).toContain('--shadow-lifted:')
      expect(css).toContain('--shadow-glow-violet:')
      expect(css).toContain('--shadow-glow-gold:')
    })
  })

  describe('Font token', () => {
    it('declares --font-display in @theme with Lora', () => {
      expect(css).toContain('--font-display:')
      expect(css).toMatch(/--font-display:.*Lora/)
    })
  })
})

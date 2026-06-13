import { describe, it, expect } from 'vitest'
import { buildStyledQrSvg } from '../styledQr'

describe('buildStyledQrSvg', () => {
  it('produces a self-contained SVG with gradient, modules and centre logo', () => {
    const svg = buildStyledQrSvg('https://qleex.com/m/anna?source=shared')
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('linearGradient id="gqr"') // module gradient
    expect(svg).toContain('linearGradient id="qqr"') // centre «Q» gradient
    expect(svg).toContain('<rect') // modules + eyes
    expect(svg).toContain('<path') // inlined «Q» mark (not a nested <image>)
    expect(svg).not.toContain('<image') // must be inline for clean PNG raster
  })

  it('encodes different data into a different matrix', () => {
    const a = buildStyledQrSvg('https://qleex.com/m/anna')
    const b = buildStyledQrSvg('https://qleex.com/m/dasha')
    expect(a).not.toEqual(b)
  })

  it('uses a unique gradient id per idSuffix (no cross-QR bleed on one page)', () => {
    const svg = buildStyledQrSvg('https://qleex.com', { idSuffix: 'card-12345678' })
    expect(svg).toContain('id="gcard-12345678"')
    expect(svg).toContain('fill="url(#gcard-12345678)"')
  })

  it('respects the quiet-zone option (tighter quiet → larger modules)', () => {
    const tight = buildStyledQrSvg('https://qleex.com/m/anna', { size: 500, quiet: 2 })
    const loose = buildStyledQrSvg('https://qleex.com/m/anna', { size: 500, quiet: 8 })
    // module rects (those with x/y) differ in width because cell = size / (n + quiet*2)
    const w = (s: string) => s.match(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)"/)?.[1]
    expect(w(tight)).toBeDefined()
    expect(w(tight)).not.toEqual(w(loose))
  })
})

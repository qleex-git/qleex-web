import { describe, it, expect } from 'vitest'
import { classifyUnknownHost } from '../classifyUnknownHost'

describe('classifyUnknownHost', () => {
  it.each([
    ['', 'empty'],
    ['sdf.localhost', 'unknown_subdomain'],
    ['asia.localhost', 'unknown_subdomain'],
    ['random.qleex.com', 'unknown_subdomain'],
    ['xn--ttt.localhost', 'idn'],
    ['xn--support-ngg.localhost', 'idn'],
    ['кьюлиикс.рф', 'non_ascii'],
    ['🚀.com', 'non_ascii'],
    ['qleex.com.', 'trailing_dot'],
    ['127.0.0.1', 'ipv4'],
    ['10.0.0.5', 'ipv4'],
    ['1.2.3.4:8080', 'ipv4'],
    ['[::1]:3000', 'ipv6'],
    ['[fe80::1]', 'ipv6'],
  ] as const)('classifyUnknownHost(%s) → %s', (input, expected) => {
    expect(classifyUnknownHost(input)).toBe(expected)
  })
})

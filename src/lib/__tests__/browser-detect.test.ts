import { describe, it, expect } from 'vitest'
import { detectBrowser } from '../browser-detect'

// Representative real-world UA strings per browser family.
const UA = {
  chromeDesktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  chromeIOS:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.0.0 Mobile/15E148 Safari/604.1',
  safariIOS:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  firefoxDesktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0',
  firefoxIOS:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15',
  edgeDesktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  yandex:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 YaBrowser/24.6.0.0 Safari/537.36',
  telegram:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Telegram-Android/11.0.0',
}

describe('detectBrowser', () => {
  it('detects desktop Chrome', () => {
    expect(detectBrowser(UA.chromeDesktop)).toBe('chrome')
  })

  it('detects Android Chrome', () => {
    expect(detectBrowser(UA.chromeAndroid)).toBe('chrome')
  })

  it('detects iOS Chrome (CriOS) as chrome, not safari-ios', () => {
    expect(detectBrowser(UA.chromeIOS)).toBe('chrome')
  })

  it('detects iOS Safari', () => {
    expect(detectBrowser(UA.safariIOS)).toBe('safari-ios')
  })

  it('detects macOS Safari', () => {
    expect(detectBrowser(UA.safariMac)).toBe('safari-macos')
  })

  it('detects desktop Firefox', () => {
    expect(detectBrowser(UA.firefoxDesktop)).toBe('firefox')
  })

  it('detects iOS Firefox (FxiOS) as firefox', () => {
    expect(detectBrowser(UA.firefoxIOS)).toBe('firefox')
  })

  it('detects Edge over its embedded Chrome token', () => {
    expect(detectBrowser(UA.edgeDesktop)).toBe('edge')
  })

  it('detects Yandex Browser over its embedded Chrome token', () => {
    expect(detectBrowser(UA.yandex)).toBe('yandex')
  })

  it('detects Telegram WebView over its embedded Chrome token', () => {
    expect(detectBrowser(UA.telegram)).toBe('telegram-webview')
  })

  it('falls back to other for an empty UA', () => {
    expect(detectBrowser('')).toBe('other')
  })

  it('falls back to other for an unrecognised UA', () => {
    expect(detectBrowser('SomeRandomCrawler/1.0')).toBe('other')
  })

  it('detects iPadOS-as-MacIntel Safari via injected maxTouchPoints', () => {
    // iPadOS 13+ reports a desktop-Safari UA on "MacIntel" with touch points.
    const iPadSafariUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Safari/605.1.15'
    expect(detectBrowser(iPadSafariUa, 'MacIntel', 5)).toBe('safari-ios')
    // Same UA on a real desktop Mac (no touch) → macOS Safari, not iOS.
    expect(detectBrowser(iPadSafariUa, 'MacIntel', 0)).toBe('safari-macos')
  })
})

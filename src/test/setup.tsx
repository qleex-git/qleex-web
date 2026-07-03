import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// IntersectionObserver mock
export const ioInstances: MockIntersectionObserver[] = []

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null
  readonly rootMargin = ''
  readonly thresholds = [0]
  private cb: IntersectionObserverCallback
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb
    ioInstances.push(this)
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] { return [] }
  trigger(entries: Partial<IntersectionObserverEntry>[]) {
    this.cb(entries as IntersectionObserverEntry[], this)
  }
}

Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  value: MockIntersectionObserver,
})

// ResizeObserver mock — jsdom omits it; embla-carousel (catalog card carousel,
// portfolio strip) instantiates one on mount.
class MockResizeObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.defineProperty(window, 'ResizeObserver', {
  writable: true,
  configurable: true,
  value: MockResizeObserver,
})
Object.defineProperty(globalThis, 'ResizeObserver', {
  writable: true,
  configurable: true,
  value: MockResizeObserver,
})

// matchMedia mock for useMediaQuery / useReducedMotion
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// DOM polyfills for jsdom
if (!Element.prototype.setPointerCapture) {
  Element.prototype.setPointerCapture = function () {}
}
if (!Element.prototype.releasePointerCapture) {
  Element.prototype.releasePointerCapture = function () {}
}
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = function () { return false }
}
if (!Element.prototype.scrollTo) {
  Element.prototype.scrollTo = function () {}
}

// jsdom getComputedStyle returns empty string for transform but vaul expects a value it can .match()
const origGetComputedStyle = window.getComputedStyle
window.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
  const style = origGetComputedStyle.call(this, elt, pseudoElt)
  if (!style.transform) {
    Object.defineProperty(style, 'transform', { value: 'none', configurable: true, writable: true })
  }
  return style
}

// Offline Settlement Mode: default env to 'true' so legacy tests assuming
// payments-on keep passing. Individual flag=false tests use vi.stubEnv()
// in beforeEach; the afterEach below restores the default via unstubAllEnvs.
vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  ioInstances.length = 0
  vi.unstubAllEnvs()
  vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
})

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  // No-op so a feature-flag-off page that calls notFound() in a test (e.g. calendar-sync,
  // which is default-off) doesn't crash with "No notFound export on the mock". Tests that
  // assert notFound() behaviour override this with their own per-file mock.
  notFound: vi.fn(),
}))

// Mock next/image
vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    const { fill: _fill, priority: _priority, ...rest } = props as Record<string, unknown>
    void _fill; void _priority
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)} />
  },
}))

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

// Mock sonner
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    dismiss: vi.fn(),
  },
  Toaster: () => null,
}))

// Mock @telegram-apps/sdk (the React-friendly variant `@telegram-apps/sdk-react`
// is no longer a declared dep — code uses the bare SDK; phantom-dep entry
// removed in audit-2026-05-09 Phase 8).
const mockSdkFn = () => Object.assign(vi.fn(), { isAvailable: () => false })
vi.mock('@telegram-apps/sdk', () => ({
  init: vi.fn(() => vi.fn()),
  retrieveLaunchParams: vi.fn(() => { throw new Error('not in TMA') }),
  miniApp: { mountSync: mockSdkFn(), ready: mockSdkFn(), bindCssVars: mockSdkFn(), close: mockSdkFn() },
  viewport: { expand: mockSdkFn(), bindCssVars: mockSdkFn() },
  themeParams: { mountSync: mockSdkFn(), bindCssVars: mockSdkFn() },
  closingBehavior: { mount: mockSdkFn(), enableConfirmation: mockSdkFn() },
  backButton: {
    mount: mockSdkFn(), show: mockSdkFn(), hide: mockSdkFn(),
    onClick: mockSdkFn(), offClick: mockSdkFn(), unmount: vi.fn(),
  },
  hapticFeedback: {
    impactOccurred: mockSdkFn(), notificationOccurred: mockSdkFn(),
    selectionChanged: mockSdkFn(),
  },
  mainButton: {
    mount: mockSdkFn(), setParams: mockSdkFn(),
    onClick: mockSdkFn(), offClick: mockSdkFn(), unmount: vi.fn(),
  },
}))

// Mock useTelegramApp hook — default: not in TMA
vi.mock('@/hooks/useTelegramApp', () => ({
  useTMA: () => ({ isTMA: false, rawInitData: undefined }),
  TMAProvider: ({ children }: { children: React.ReactNode }) => children,
}))

// `server-only` throws during import in any non-server bundling context. Vitest is
// neither a Server Component nor a Client Component build, so it trips the guard
// even for server-only modules we want to unit-test (e.g. rate-limit, redis).
// Replacing it with a no-op lets those tests run; the runtime guard is unaffected.
vi.mock('server-only', () => ({}))

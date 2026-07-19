// iOS `apple-touch-startup-image` splash screens for the installed PWA.
//
// iOS does NOT auto-generate a launch image for Home Screen web apps — without
// these tags the app cold-starts on a blank canvas (falls back to
// manifest `background_color`). Coverage:
//   • light + dark variant per device — iOS honours `prefers-color-scheme` in
//     the startup-image `media` query since iOS 13; both schemes are pinned
//     explicitly so exactly one matches (no source-order dependence).
//   • iPad also gets landscape variants — iPadOS does NOT enforce the manifest
//     `orientation: portrait` lock for Home Screen web apps, so an iPad can
//     cold-launch in landscape; a portrait-only image then renders blank.
//     iPhone honours the portrait hint in practice → portrait only.
//
// PNGs live in `public/splash/`, named by PHYSICAL px `<WxH>`:
//   light  → `splash-<WxH>.png`      (bg #ffffff)
//   dark   → `splash-dark-<WxH>.png` (bg #16131C — the dark-surface token)
// generated from `public/favicon.svg`. `device-width`/`device-height` in the
// media query are the device's PORTRAIT CSS size and do NOT swap with
// orientation — only the image dimensions swap for landscape.
//
// NOTE: iOS caches startup images at install time. If the artwork changes,
// bump the filenames (not just the bytes) or installed users keep the stale
// image until they re-add to Home Screen.
//
// Rendered inside <head> in `layout.tsx`.

type Device = { w: number; h: number; dpr: number; landscape?: boolean }

// Portrait CSS size + device-pixel-ratio. Physical px = w*dpr × h*dpr.
const DEVICES: ReadonlyArray<Device> = [
  { w: 320, h: 568, dpr: 2 }, // iPhone SE 1st gen / 5s
  { w: 375, h: 667, dpr: 2 }, // iPhone SE 2/3, 8, 7, 6s
  { w: 414, h: 736, dpr: 3 }, // iPhone 8 Plus / 7 Plus
  { w: 375, h: 812, dpr: 3 }, // iPhone X, XS, 11 Pro, 12/13 mini
  { w: 414, h: 896, dpr: 2 }, // iPhone XR, 11
  { w: 414, h: 896, dpr: 3 }, // iPhone XS Max, 11 Pro Max
  { w: 390, h: 844, dpr: 3 }, // iPhone 12, 12 Pro, 13, 13 Pro, 14
  { w: 428, h: 926, dpr: 3 }, // iPhone 12/13 Pro Max, 14 Plus
  { w: 393, h: 852, dpr: 3 }, // iPhone 14 Pro, 15, 15 Pro, 16
  { w: 402, h: 874, dpr: 3 }, // iPhone 16 Pro
  { w: 430, h: 932, dpr: 3 }, // iPhone 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { w: 440, h: 956, dpr: 3 }, // iPhone 16 Pro Max
  { w: 768, h: 1024, dpr: 2, landscape: true }, // iPad 9.7 / mini / Air (legacy)
  { w: 834, h: 1112, dpr: 2, landscape: true }, // iPad Pro 10.5 / Air 10.5
  { w: 834, h: 1194, dpr: 2, landscape: true }, // iPad Pro 11
  { w: 820, h: 1180, dpr: 2, landscape: true }, // iPad Air 10.9 / iPad 10.9
  { w: 1024, h: 1366, dpr: 2, landscape: true }, // iPad Pro 12.9
]

function media(d: Device, scheme: 'light' | 'dark', orientation: 'portrait' | 'landscape'): string {
  return (
    `screen and (device-width: ${d.w}px) and (device-height: ${d.h}px) ` +
    `and (-webkit-device-pixel-ratio: ${d.dpr}) ` +
    `and (prefers-color-scheme: ${scheme}) and (orientation: ${orientation})`
  )
}

function splashLink(px: string, d: Device, scheme: 'light' | 'dark', orientation: 'portrait' | 'landscape') {
  const href = scheme === 'dark' ? `/splash/splash-dark-${px}.png` : `/splash/splash-${px}.png`
  return (
    <link
      key={`${px}-${scheme}-${orientation}`}
      rel="apple-touch-startup-image"
      href={href}
      media={media(d, scheme, orientation)}
    />
  )
}

export function AppleSplashLinks() {
  return (
    <>
      {DEVICES.flatMap((d) => {
        const portrait = `${d.w * d.dpr}x${d.h * d.dpr}`
        const links = [
          splashLink(portrait, d, 'light', 'portrait'),
          splashLink(portrait, d, 'dark', 'portrait'),
        ]
        if (d.landscape) {
          const landscape = `${d.h * d.dpr}x${d.w * d.dpr}` // swap → wide
          links.push(
            splashLink(landscape, d, 'light', 'landscape'),
            splashLink(landscape, d, 'dark', 'landscape'),
          )
        }
        return links
      })}
    </>
  )
}

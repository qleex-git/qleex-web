'use client'

import { useCallback, useSyncExternalStore } from 'react'

export type BrowserPermission = 'geolocation' | 'notifications' | 'camera' | 'microphone'
export type PermissionUXState = 'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported'

interface UsePermissionReturn {
  state: PermissionUXState
  isGranted: boolean
  isDenied: boolean
  canRequest: boolean
  isSupported: boolean
}

/**
 * One shared browser-permission subscription per permission name.
 *
 * Rather than each consumer mounting its own navigator.permissions.query() +
 * live onchange listener, all consumers of a given permission name share a
 * single module-level registry entry: the FIRST subscriber lazily fires the
 * query once and attaches ONE onchange that fans out to every subscriber; the
 * LAST unsubscriber tears the listener down (ref-counted). The hook itself is a
 * thin useSyncExternalStore subscription over that shared state.
 */
interface PermissionEntry {
  state: PermissionUXState
  status: PermissionStatus | null
  subscribers: Set<() => void>
  started: boolean
}

const registry = new Map<BrowserPermission, PermissionEntry>()

/**
 * Does the underlying capability exist at all?
 *
 * This is NOT the same question as "can the Permissions API report its state",
 * and conflating the two was a real bug. `navigator.permissions.query()` rejects
 * with a TypeError for any permission NAME the engine does not recognise
 * (https://developer.mozilla.org/en-US/docs/Web/API/Permissions/query), which
 * says nothing about whether the capability itself works. Mapping that rejection
 * onto `'unsupported'` made the UI announce "ваш браузер не поддерживает
 * геолокацию" — and hide the nearby-search controls entirely — for a browser
 * that simply could not answer the question.
 *
 * So: a rejected query means "we cannot READ the state" → `'unknown'`, which
 * `canRequest` already treats as requestable (the gesture-driven request is the
 * source of truth). `'unsupported'` is reserved for the capability genuinely
 * being absent, which is what every consumer of `isSupported` actually means.
 *
 * Field notes, verified 2026-07 against MDN browser-compat-data and WebKit:
 *  - Safari 16+ DOES implement `permissions.query` and DOES accept the
 *    'geolocation' name — but its answer is not a denial oracle: WebKit reports
 *    'prompt' for an origin the user blocked until `getCurrentPosition()` has
 *    actually been called in the current document. Never gate the ask on a
 *    queried 'denied'; attempt, then branch on the error code.
 *  - Safari ships `PermissionStatus.onchange` but the event NEVER FIRES
 *    (bugs.webkit.org/show_bug.cgi?id=259432, still open). Live recovery is a
 *    Chromium/Gecko-only bonus, not a mechanism to depend on.
 *  - Android WebView has no `navigator.permissions` at all — handled by the
 *    feature-detect below, which is why it must stay a detect and not a
 *    try/catch.
 */
const CAPABILITY_PRESENT: Record<BrowserPermission, () => boolean> = {
  geolocation: () => typeof navigator !== 'undefined' && 'geolocation' in navigator,
  notifications: () => typeof window !== 'undefined' && 'Notification' in window,
  camera: () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
  microphone: () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
}

function getEntry(name: BrowserPermission): PermissionEntry {
  let entry = registry.get(name)
  if (!entry) {
    entry = { state: 'unknown', status: null, subscribers: new Set(), started: false }
    registry.set(name, entry)
  }
  return entry
}

function notify(entry: PermissionEntry): void {
  for (const cb of entry.subscribers) cb()
}

function setEntryState(entry: PermissionEntry, next: PermissionUXState): void {
  if (entry.state !== next) {
    entry.state = next
    notify(entry)
  }
}

function startQuery(name: BrowserPermission, entry: PermissionEntry): void {
  entry.started = true

  // The capability itself is missing — the only honest 'unsupported'.
  if (typeof navigator !== 'undefined' && !CAPABILITY_PRESENT[name]()) {
    setEntryState(entry, 'unsupported')
    return
  }

  // navigator absent (SSR), Permissions API absent, or — the WebView edge the
  // codebase worries about elsewhere — query is not a function → stay 'unknown'
  // without throwing (never crash an embedded WebView).
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return
  }

  navigator.permissions
    .query({ name: name as PermissionName })
    .then((status) => {
      // The last subscriber may have left (tearing down + deleting this entry)
      // while the query was in flight, and a new subscriber may have re-queried
      // into a fresh entry. If so, this entry is orphaned — do NOT touch the
      // (possibly shared) PermissionStatus: attaching a stale onchange here could
      // overwrite the live entry's listener and silence it forever.
      if (registry.get(name) !== entry) return
      entry.status = status
      setEntryState(entry, status.state as PermissionUXState)
      // ONE onchange for the shared entry — fans out to all subscribers.
      status.onchange = () => {
        if (registry.get(name) !== entry) return
        setEntryState(entry, status.state as PermissionUXState)
      }
    })
    .catch(() => {
      // The Permissions API cannot report THIS name — it rejects with TypeError
      // for anything the engine does not recognise. That says nothing about
      // whether the capability works, so stay 'unknown' and let the UI offer the
      // ask instead of declaring the browser incapable. See CAPABILITY_PRESENT.
      if (registry.get(name) !== entry) return
      setEntryState(entry, 'unknown')
    })
}

function subscribe(name: BrowserPermission, cb: () => void): () => void {
  const entry = getEntry(name)
  entry.subscribers.add(cb)
  if (!entry.started) startQuery(name, entry)

  return () => {
    entry.subscribers.delete(cb)
    if (entry.subscribers.size === 0) {
      // Last subscriber left — detach the live listener and drop the entry so a
      // future first subscriber re-queries fresh. Otherwise each mount/unmount
      // cycle (every dialog open/close) leaks a closure on PermissionStatus.
      if (entry.status) entry.status.onchange = null
      registry.delete(name)
    }
  }
}

// Stable server snapshot — first client render must match SSR ('unknown').
const SERVER_SNAPSHOT: PermissionUXState = 'unknown'
const getServerSnapshot = (): PermissionUXState => SERVER_SNAPSHOT

export function usePermission(name: BrowserPermission): UsePermissionReturn {
  const subscribeFn = useCallback((cb: () => void) => subscribe(name, cb), [name])
  const getSnapshot = useCallback(() => getEntry(name).state, [name])

  const state = useSyncExternalStore(subscribeFn, getSnapshot, getServerSnapshot)

  return {
    state,
    isGranted: state === 'granted',
    isDenied: state === 'denied',
    canRequest: state === 'prompt' || state === 'unknown',
    isSupported: state !== 'unsupported',
  }
}

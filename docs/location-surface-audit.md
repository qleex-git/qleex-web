# Location Surface Audit — Qleex

**Status**: v1 — source of truth for Location OS rollout (phases 1-6)
**Last updated**: 2026-04-18

Inventory of every surface where a user enters, edits, confirms, or consumes
a location. Each row locks six decisions so precision / UI / privacy logic
does not sprawl across the codebase.

## Legend

- **Precision** — minimum `PrecisionLevel` the surface operates on.
  `EXACT` = point; `GENERALIZED` = 300m snap; `AREA` = district/metro label;
  `NONE` = text only, no coordinates.
- **Default method** — which input path opens first on the `LocationPicker`.
  `search` = DaData autocomplete; `geolocate` = "my location"; `saved` = Home/Work chip;
  `recent` = recent addresses row; `drop-pin` = drag on map; `manual` = free text.
- **Saved?** — whether Home/Work/Other chips are offered.
- **Exact visible?** — derived from privacy matrix. `Y` = full lat/lng + address;
  `snap` = 300m grid + shortAddress; `text` = only `displayAddress`; `N` = not shown.
- **Success / failure UX** — what the user sees on happy path and on
  (DaData fail / geolocation denied / no coordinates). Written terse — copy
  comes from the component library.

---

## Master / Salon side

### master onboarding (first-time profile create)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Discovery + routing — master must be findable & reachable | `EXACT` required; we refuse save without lat/lng | search → drop-pin fallback | N (master, not client) | Y (owner) | ✓ pin dropped, address confirmed, optional arrival notes / ✗ DaData down → drop-pin only path; ✗ no coords → cannot save (blocker) |

### master profile edit

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Update address after moving | `EXACT` required | search (last-known prefilled) | N | Y (owner) | ✓ update + `geoUpdatedAt` bumped / ✗ new coords fail validation → preserve old + inline error |

### salon onboarding (Phase 3 — new surface)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Salon is a physical place — always `EXACT` | `EXACT` required | search | N | Y (always public) | ✓ salon pin published / ✗ mirror master onboarding |

### salon profile edit

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Salon address change | `EXACT` required | search (prefilled) | N | Y | Same as master edit |

### master "travel radius" (foreseeable — at-home services)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Master defines how far they travel to clients | `AREA` (circle around home base) | read-only slider over map | N | `GENERALIZED` (private masters) | ✓ circle renders / ✗ no home address → disable feature |

---

## Client side

### client profile "Мои адреса" (Phase 3 — new surface)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Client pre-saves home/work for fast at-home booking | `EXACT` required | search → drop-pin | Y (offered as label=HOME/WORK/OTHER) | Y (owner only; never exposed to masters until booking) | ✓ address saved with optional arrival notes / ✗ DaData fail → drop-pin; ✗ no consent → empty list preserved |

### booking flow — address step (at-home services; phase 3+)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Master needs exact arrival address | `EXACT` required | saved HOME chip → search → geolocate | Y (HOME prefilled if present) | Y (to master after CONFIRMED) | ✓ one-tap via HOME chip / ✗ no saved → standard picker; ✗ coords absent → booking blocked |

### booking flow — master location (studio services)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Client confirms where they'll go | read-only `LocationCard` | — (display only) | — | per privacy matrix | ✓ `LocationCard` with route button / ✗ private master → fuzzy circle + "точный адрес после подтверждения" |

### reschedule flow

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Address does NOT change on reschedule | read-only display | — | — | inherits original booking | ✓ same `LocationCard` as booking detail |

### catalog "use my location"

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Sort by distance / radius filter | `EXACT` (client side only — never persisted to BE) | geolocate | HOME fallback if saved | — (not shown — used for ranking only) | ✓ re-sort by distance / ✗ permission denied → `LocationPrePrompt`; ✗ timeout → show error chip + allow retry |

### route opening — booking detail / master / salon

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Open route in external maps app | whatever is public for that entity | `RouteChoiceSheet` (first time) → persisted choice after | — | — | ✓ opens Yandex Maps / Yandex Go / 2GIS / Google / Apple per user preference / ✗ `isRouteSafeToOpen=false` (no coords) → button disabled + tooltip "Адрес появится после подтверждения" |

---

## Support / Admin

### booking detail map preview (support)

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Triage disputes, confirm master/client were at right place | `EXACT` (staff override) | — | — | Y (SUPPORT, ADMIN) | ✓ exact pin for both master and client's home address / ✗ missing coords → text-only display with warning badge |

### dispute flow map preview

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Evidence for refund/no-show disputes | `EXACT` (staff override) | — | — | Y | Same as above |

### admin override master location

| Why | Precision | Default method | Saved? | Exact visible? | Success / failure |
|---|---|---|---|---|---|
| Fix `LOW_CONFIDENCE` locations (Phase 6) | `EXACT` | search + drop-pin + manual | N | Y | ✓ override with `geoSource=ADMIN_OVERRIDE` + audit log / ✗ require reason text before save |

---

## Privacy matrix (server-enforced, referenced from every surface)

| Owner | Viewer | precisionLevel returned | address returned | accessNotes returned |
|---|---|---|---|---|
| Salon / master-in-salon | anonymous / any client | `EXACT` | full | N |
| MasterStudio (rented cabinet) | anonymous / any client | `EXACT` | full | N |
| MasterHome — default | anonymous / client without confirmed booking | `GENERALIZED` (ST_SnapToGrid 300m) | `shortAddress` + `landmarkFallback` | N |
| MasterHome | client with CONFIRMED/CLIENT_ARRIVED/COMPLETED booking | `EXACT` | full | Y (if set by master) |
| MasterHome | master (owner) | `EXACT` | full | Y |
| Any master | ADMIN / SUPPORT | `EXACT` | full | Y |
| client saved address | owner | `EXACT` | full | Y |
| client saved address | anyone else (including master) | never returned on API — **hard rule** | — | — |
| client booking address | assigned master | `EXACT` (reveals at CONFIRMED) | full | Y |

**Hard rule — precision leakage tripwire:** anonymous/unauthorized viewers must
never receive lat/lng with more than 3 decimal places for a `GENERALIZED` owner.
Contract test enforces this across every public endpoint.

## Decision rules (derived; for type-checker and server guards)

1. Every entity with coordinates carries `precisionLevel`, `geoSource`, and
   `geoUpdatedAt`. No bare `{ lat, lng }` in schemas.
2. Every `Location` consumed by client UI carries `isRouteSafeToOpen` and
   `isPubliclyVisible` — UI does not recompute these, trusts the server.
3. Every write of a persistent location triggers audit log entry
   (`geoSource`, actorId, timestamp, precision).
4. Saved client addresses are never joined into any master-facing or
   public-facing response. Single serialization layer
   (`LocationProjection.forViewer`) enforces the matrix.
5. Arrival notes are revealed under the same rules as exact coordinates.
6. "Recent addresses" never leave the client — localStorage only, cleared on logout.

## Out of scope for v1

- Service-area polygons for traveling masters (foreseen; reuse
  `GEOMETRY(Polygon,4326)` when added — schema leaves room).
- Corporate multi-client addresses.
- Real-time client location tracking during arrival (requires separate ToS).

## Changelog

- 2026-04-18 — Initial audit written concurrent with Phase 0 of Location OS rollout.

# Location / Geo — Competitive Audit & Gap Analysis

**Date:** 2026-07-18 · **Scope:** Qleex client web (`qleex-web`) location experience vs. top RU/global platforms · **Status:** report only — pick what to build next.

Benchmark set: **Yandex Eda / Yandex Go, 2GIS, Avito, HeadHunter (hh.ru), Ozon, Airbnb, Uber, DoorDash, Booking.com, Google Maps.**

Legend: ✅ shipped · 🟡 partial · ❌ missing · ⭐ high-value gap

---

## ✅ Shipped in the 2026-07-18 pass (not yet committed)

Auto-location + city-pinning brought to top tier, verified (4092/4092 full suite green, tsc + lint clean):

- **Auto-shown GPS priming card on first entry** (`LocationAutoPrompt`) — native dialog only on tap; browser-adaptive; home/catalog only.
- **Bottom IP-confirm plate redesign** (`CityConfirmBanner`) — "Ваш город — Москва?" / `Да, верно` · `Не мой город`, top-company pattern.
- **1.2 — Travel city-mismatch nudge** (`CityTravelNudge`) — closes the pinned-forever hole.
- **1.4 — Confidence fix** — `qc_geo='4'` no longer silently pins (satellite-town guard).
- **1.6 — Recent cities** in the picker.
- **2.1 — Per-browser denied-recovery guide** (`LocationHelpSheet`) — turns the dead-end into a fix.
- **4.1 — Distance badges** on master/favorite/map cards (shared `formatDistance`).
- **4.2 — Radius filter chips** in the catalog (one-tap acquire+refine, coordinated with the priming card).
- Correctness hardening: `?city=` re-clobber guard, GeoIP-miss caching, reverse-geocode abort→quota save, Strict-Mode guards, 3-way bottom-card mutual exclusion.
- Typed analytics for the new funnels (`trackTravelNudge`, `trackLocationHelpOpened`, `trackRadiusFilter`).

Remaining gaps below are the next tier (district/metro precision, map/list split, `FALLBACK_CITIES` codegen, `usePermission` hoisting).

---

## 0. What Qleex already does well (baseline)

Qleex's location stack is already stronger than most RU marketplaces at this stage:

| Capability | Status | Notes |
|---|---|---|
| IP-based city auto-detect on first paint | ✅ | middleware → GeoIP → cookie + SSR header, 800 ms budget, no permission needed |
| Soft city-confirm banner ("Похоже, вы в Москве?") | ✅ | 3-state clarified cookie, HH.ru/Avito pattern |
| Silent GPS refine when already granted | ✅ | Uber/DoorDash pattern, never prompts |
| **Auto-shown priming card on first entry** | ✅ *(this pass)* | native dialog only on tap; confidence-aware pin vs. confirm |
| Manual "Определить автоматически" button | ✅ | permission-primed, denied-recovery hint |
| Confidence gating (high pin / low confirm) | ✅ | `CITY_GRADE_ACCURACY_M = 10 km`, DaData `qc_geo` |
| Reverse geocode (anonymous, quota-guarded) | ✅ | `/api/dadata?op=reverse`, LRU + in-flight dedup |
| Saved addresses (home/work) | ✅ | `useSavedAddresses`, "От дома" origin fallback |
| "Рядом с вами" home section | ✅ | DISTANCE sort, 3 km radius |
| Catalog map view + clustering | ✅ | `CatalogMapView` |
| Directions deep-links (Yandex/2GIS/Google/Apple) | ✅ | `DirectionsButton`, `RouteChoiceSheet` |
| Permissions API state machine | ✅ | `usePermission`, live onchange |
| Telegram WebView / old-Safari degradation | ✅ | function-guarded, IP fallback |

The gaps below are refinements on an already-mature base, not foundational holes.

---

## 1. Location detection & pinning — gaps

| # | Gap | Who does it | Value | Effort |
|---|---|---|---|---|
| 1.1 ⭐ | **"Search this area" re-query on map pan** | Yandex Eda, Airbnb, 2GIS | Users pan the catalog map, results don't update until a manual button. Verify `map_search_this_area_clicked` actually re-queries — event exists in analytics but confirm the round-trip. | S |
| 1.2 ⭐ | **City-mismatch nudge after travel** | Yandex Eda, Ozon | Once `clarified=TRUE`, GPS refine is fully disabled. A user who travels Moscow→Sochi is stuck on Moscow forever. Offer a one-shot "Вы сейчас в Сочи — переключить?" when a granted-GPS fix disagrees with the pinned city by >X km. | M |
| 1.3 | **District / metro-level precision** ("Центр", "м. Тверская") | Yandex Eda, 2GIS, Avito | City is coarse for a big metro. Show district/metro in the chip and filter. DaData already returns `data.metro[]`. | M |
| 1.4 | **"Определить" ignores low-confidence in CitySheet** | — | `CitySheet.tsx:93` drops the confidence flag → a coarse desktop-WiFi fix hard-switches city with no confirm. Route low through the confirm path like the new auto-prompt does. | S |
| 1.5 | **Reverse-geocode timeout → silent no-op** | Uber (retry w/ backoff) | On a 3 s DaData timeout the detect just fails quietly. Add one retry + a "не удалось, попробуйте ещё" affordance. | S |
| 1.6 | **No "recent cities" memory** | Ozon, Avito, hh.ru | Frequent travellers re-search. Persist last 3 picked cities, surface at top of the sheet. | S |

## 2. Permission UX & recovery — gaps

| # | Gap | Who does it | Value | Effort |
|---|---|---|---|---|
| 2.1 ⭐ | **Denied-state recovery deep-help** | Airbnb, Uber, Google Maps | Denied users see a text hint only. Add a per-browser illustrated "how to re-enable" (Chrome/Safari/Firefox/iOS Telegram differ). Detect browser, show the right 2-step guide. | M |
| 2.2 | **Post-grant success toast** | DoorDash, Uber | After a successful detect, no confirmation ("Готово — показываем мастеров в Казани"). Small trust signal. | XS |
| 2.3 | **`usePermission` per-instance query duplication** | — | Each consumer mounts its own `permissions.query` + onchange. Hoist to a single context/provider. Perf + fewer listeners. | S |
| 2.4 | **In-context re-ask on the feature that needs it** | Yandex Eda, Airbnb | Beyond the one first-visit card, re-offer priming *at the moment* a user taps "Рядом" / opens the map, if still `prompt`. (Auto-prompt is once-global; contextual re-ask is separate and legitimate.) | S |

## 3. Address entry & saved places — gaps

| # | Gap | Who does it | Value | Effort |
|---|---|---|---|---|
| 3.1 | **Map-drag-pin fine adjust with live reverse** | Yandex Eda, 2GIS | Confirm exact point by dragging a pin (already partly in `useMapReverse`) — ensure it's exposed in booking/address flows, not just catalog. | M |
| 3.2 | **"Entrance / подъезд / домофон" access notes** | Yandex Eda, Uber | For at-home beauty services this is critical. `hasAccessNotes` exists in analytics — confirm the field is captured + shown to the master. | S |
| 3.3 | **Address autocomplete: house-level + apartment** | Yandex Eda, DaData | `searchHouses` / `isStreetLevel` exist — verify the picker enforces house-level precision before booking a home visit. | S |
| 3.4 | **Label taxonomy (Дом/Работа/custom)** | Booking, Airbnb | `PlaceLabel` exists; ensure custom labels + emoji, and quick-swap at booking time. | S |

## 4. Discovery & ranking — gaps

| # | Gap | Who does it | Value | Effort |
|---|---|---|---|---|
| 4.1 ⭐ | **Distance shown on every card + "X мин пешком/на авто"** | Yandex Eda, 2GIS | Cards should show "1.2 км" (and ETA) once location is known. Highest-signal geo feature for conversion. | M |
| 4.2 ⭐ | **Radius filter chip ("до 3 км")** | Yandex Eda, Avito | Explicit, adjustable radius control in the catalog, not just the hidden `radiusKm`. | S |
| 4.3 | **"Выезд на дом" vs "в салоне" geo-aware toggle** | domain-specific | Filter masters by who serves the user's exact address (travel radius intersect). Backend `ST_DWithin` already indexed. | M |
| 4.4 | **Map/list split view on desktop** | Airbnb, 2GIS | Sticky map beside the list, hover-sync pins. `CatalogMapView` exists — elevate to a first-class split layout. | M |
| 4.5 | **Sort by "ближайшие свободные" (distance × availability)** | Uber, Booking | Blend proximity with next-free-slot — the killer sort for instant booking. | M |

## 5. Trust, privacy, compliance — gaps

| # | Gap | Who does it | Value | Effort |
|---|---|---|---|---|
| 5.1 | **Explicit "why we ask" + "мы не храним координаты" in the card** | Airbnb, Apple-review norms | Priming copy mentions it; make it a persistent 1-liner + a link to the privacy note. Raises grant rate. | XS |
| 5.2 | **152-ФЗ: geo data residency note** | RU compliance | Confirm reverse-geocode via DaData (RU host) is documented in the privacy policy for geolocation. (Memory notes a 152-ФЗ Yandex-host pin already.) | S |
| 5.3 | **Coarse-location option** | iOS 14+, Android 12+ | Respect OS "approximate location" — city-grade is enough for Qleex; never force precise. Already effectively true (enableHighAccuracy:false); document it. | XS |

## 6. Resilience & correctness — gaps

| # | Gap | Who does it | Value | Effort |
|---|---|---|---|---|
| 6.1 | **`FALLBACK_CITIES` hand-maintained mirror drift** | — | 57-city list must stay in sync with backend `GEONAME_ID_MAP` by comment only. Codegen from a shared city manifest endpoint. | M |
| 6.2 | **Geo events → product analytics dashboard** | all | `trackCityDetect` funnel exists; build the dashboard (prompt-shown → granted → high/low → notfound/denied) to tune the flow. | S |
| 6.3 | **A/B the priming delay & copy** | Uber, DoorDash | 1.2 s delay + "мастеров рядом" copy are guesses; make them experiment-tunable. | S |

---

## Recommended next 3 (highest value / effort)

1. **Distance + ETA on cards & radius chip (4.1 + 4.2)** — the single biggest geo-driven conversion lever; location is now reliably known after this pass.
2. **City-mismatch nudge after travel (1.2)** — closes the one real hole in the pin lifecycle (pinned-forever).
3. **Per-browser denied-recovery guide (2.1)** — converts the dead-end grey state in the screenshot into a recoverable one.

Everything above is additive; nothing blocks the auto-location feature shipped in this pass.

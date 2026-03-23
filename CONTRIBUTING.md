# Contributing to qleex-web

## Responsive Primitive Rules

### Required primitives

| Rule | Primitive | Enforcement |
|------|-----------|-------------|
| New pages MUST use `PageContainer` | `layout/PageContainer.tsx` | Code review |
| Tables >3 columns MUST use `DataSurface` | `shared/DataSurface.tsx` | Code review |
| Forms with submit MUST use `StickyActionBar` on mobile | `layout/StickyActionBar.tsx` | Code review |
| Admin/support filters MUST use `FilterDrawer` | `shared/FilterDrawer.tsx` | Code review |
| `PageHeader` required for standard page-shell routes | `layout/PageHeader.tsx` | Code review |
| Status/role rendering MUST use meta registries | `getBookingStatusMeta`, `getRoleMeta`, `getUserStatusMeta` | Code review |
| All interactive controls >= 44px on mobile | CSS/design tokens | Visual regression |

### PageHeader exemptions

These page types are exempt from `PageHeader` but MUST still have exactly one `<h1>`:

- **Multi-step flows** (e.g., auth) — step-specific headings
- **Composite dashboards** (e.g., master/dashboard) — hero/KPI layout
- **Custom layouts** (e.g., master/schedule, master/profile) — calendar/tabs layout

### Meta registries

Never use inline `STATUS_LABELS`, `ROLE_COLORS`, or `BADGE_VARIANT` constants. Always import from:

- `@/features/bookings/statusMeta` — `getBookingStatusMeta(status)` with fallback
- `@/lib/userRoleMeta` — `getRoleMeta(role)` with fallback
- `@/lib/userStatusMeta` — `getUserStatusMeta(status)` with fallback

Unknown values render with neutral fallback (outline badge, gray-100 tone), never crash.

---

## Responsive Certification

### Certification model

| Status | Meaning |
|--------|---------|
| **Certified** | Automated regression suite exists + baselines approved + executed successfully |
| **Regression-covered** | Automated test exists, not yet baseline-approved or executed |
| **Manual only** | No automated coverage, verified by manual testing |

### Invalidation triggers

Re-certification required after any of:
- Page shell structure change
- Responsive primitive API change (DataSurface, PageHeader, FilterDrawer, SplitViewLayout)
- Breakpoint or container width change
- Sticky action / bottom nav behavior change
- Filter URL sync behavior change

### Representative route strategy

Phase D certifies **master/operator responsive primitives through representative route patterns**, not the entire product. Client shell (qleex.com) is already 8.5-9.5/10.

| Route Pattern | Representative Route | Contracts Tested |
|---------------|---------------------|-----------------|
| List/table + filters | `master/bookings` | DataSurface mode switch, filter URL sync, cards/table |
| List + PageHeader action + modal | `master/services` | PageHeader, modal open/focus/dismiss, exact-one-h1 |
| Search/list + header wrapping | `master/clients` | PageHeader actions wrapping, search, overflow |
| Dashboard density | `master/dashboard` | KPI grid, chart responsive, overflow |
| Calendar/dense layout | `master/schedule` | Horizontal overflow containment, narrow width |

### Device coverage matrix

#### Phones

| Width | Representative Devices | Display Feature | Status |
|-------|----------------------|----------------|--------|
| 320px | Galaxy S3/S4, budget Android | None | Regression-covered |
| 344px | Galaxy Z Fold 6 (cover) | Punch hole | Regression-covered |
| 360px | Galaxy S21-S24, A54/A55, Redmi Note 12, Huawei P60/Nova 12, Z Flip cover | Punch hole / dot notch | Regression-covered |
| 374px | Huawei Mate XT (cover) | Pill notch | Regression-covered |
| 375px | iPhone SE 3, iPhone 13 mini, iPhone X/XS | Notch | Regression-covered |
| 393px | iPhone 15/16, iPhone 16 Pro, Xiaomi 14/14T | Dynamic Island / pill | Regression-covered |
| 412px | Pixel 8/9, Galaxy S24+/S25 Ultra, OnePlus 12 | Punch hole | Regression-covered |
| 430px | iPhone 16 Pro Max | Dynamic Island | Regression-covered |
| 448px | Pixel 9 Pro XL | Punch hole | Regression-covered |

#### Foldables (open)

| Width | Device | Status |
|-------|--------|--------|
| 884px | Galaxy Z Fold 6 (inner), Huawei Mate XT (open) | Regression-covered |

#### Tablets

| Width | Device | Status |
|-------|--------|--------|
| 744px | iPad mini 7th | Regression-covered |
| 768px | iPad 10th gen portrait | Regression-covered |
| 800px | Galaxy Tab S9, Xiaomi Pad 6/7 | Regression-covered |
| 820px | iPad Air M3 11" | Regression-covered |
| 834px | iPad Pro 11" M4 | Regression-covered |
| 840px | Huawei MatePad Pro 11 | Regression-covered |
| 1024px | iPad landscape, iPad Pro 13", Galaxy Tab S9 Ultra | Regression-covered |

#### Desktops / Laptops

| Width | Device | Status |
|-------|--------|--------|
| 1280px | MacBook Air 13" M3/M4 | Regression-covered |
| 1366px | Budget Windows laptops (most common PC res) | Regression-covered |
| 1440px | MacBook Pro 14" M3/M4, standard external display | Regression-covered |
| 1728px | MacBook Pro 16" M3/M4 Max | Regression-covered |
| 1920px | Full HD monitors (most popular) | Regression-covered |
| 2560px | QHD / 27" monitors | Regression-covered |
| 3840px | 4K / Apple Studio Display | Regression-covered |

### Snapshot governance

- Snapshots updated only in snapshot-only commits
- Baseline update requires human review of diff
- Deterministic seeds required (via `seedTestData()`)
- Animations and transitions disabled via `prepareForScreenshot()`
- Time frozen to `2026-01-15T12:00:00Z`
- Viewport definitions centralized in `e2e/fixtures/responsive.ts`
- Screenshot filenames encode: `{route}-{viewport-width}.png`

---

## Test obligations

When modifying page shells or responsive primitives:

1. Run `npm run lint` — 0 problems
2. Run `npx tsc --noEmit` — 0 errors
3. Run `npx vitest run` — all tests green
4. Run relevant Playwright specs if page shell changed:
   - `npx playwright test e2e/responsive-contracts.spec.ts`
   - `npx playwright test e2e/operator-workflows.spec.ts`
   - `npx playwright test e2e/visual-responsive.spec.ts --project=visual`
5. If visual snapshots changed — commit separately, request review

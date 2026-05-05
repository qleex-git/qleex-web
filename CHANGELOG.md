# Changelog

All notable changes to the Qleex frontend are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.5.0](https://github.com/qleex-git/qleex-web/compare/qleex-web-v1.4.0...qleex-web-v1.5.0) (2026-05-05)


### Features

* account deletion UI — DeleteAccountDialog + PendingDeletionBanner ([9601088](https://github.com/qleex-git/qleex-web/commit/9601088ddfadc591f4fd4a97435f47e854e5e853))
* activate TurnstileWidget on auth page (I24-3) ([f2b2ce9](https://github.com/qleex-git/qleex-web/commit/f2b2ce98307c42b605eb46f06d23463a1f6a5b2a))
* **activation:** onboarding celebration, EmptyState primitive, checklist analytics (T3-6) ([7801eb1](https://github.com/qleex-git/qleex-web/commit/7801eb12b91abd06bc32bbdb23c552aa0e298369))
* add NEXT_PUBLIC_PAYMENTS_ENABLED flag to hide payment UI ([d8618bf](https://github.com/qleex-git/qleex-web/commit/d8618bf8f369ea4928b24595021e277ea1d42908))
* admin portfolio moderation page + nav (Batch 1: G1) ([4ed3e60](https://github.com/qleex-git/qleex-web/commit/4ed3e60ce1f27f2d84a09e4c049c9febf0da5a57))
* **admin:** featured master toggle in user detail page ([9c1a992](https://github.com/qleex-git/qleex-web/commit/9c1a992bfcbaa353f4f9acd72cc2f438e138ffa3))
* **admin:** payment/payout admin & support pages ([2d5ed16](https://github.com/qleex-git/qleex-web/commit/2d5ed16a3c23faacacc0cd39df96541ddafef79e))
* **admin:** payout settings section, AccessDenied, date range, CSV export ([bc5da72](https://github.com/qleex-git/qleex-web/commit/bc5da7236f3fef9b7e972520a9a2c39b47a1133e))
* **admin:** RBAC alignment — permissions, ReasonDialog, 6-role support ([94d0949](https://github.com/qleex-git/qleex-web/commit/94d0949ee1a0b25e575e52662f27784f901a2804))
* **admin:** reusable QueryErrorCard + error states for admin pages ([cc184f0](https://github.com/qleex-git/qleex-web/commit/cc184f0315249112f38074a430ea7188c2ac9136))
* **analytics:** add event_version to track() payload ([f3160e3](https://github.com/qleex-git/qleex-web/commit/f3160e36b929946c4bdaeef6e53285d374aaf339))
* **analytics:** observability frontend — 6 pages, health banner, audit filters ([80254bf](https://github.com/qleex-git/qleex-web/commit/80254bf611ae9dc61fe9f8910eb9e37bafea435a))
* **analytics:** Phase 4 frontend — 11 missing events with dedupe ([0532342](https://github.com/qleex-git/qleex-web/commit/05323426245a40803db4e4ff208f81ad5988a6f8))
* **analytics:** Phase 7 frontend — client stats, geo, subs, search pages ([18a9004](https://github.com/qleex-git/qleex-web/commit/18a9004f91706732488c3333a9d7ea247791c104))
* Batch L — team chat page, unread badge, live flow calendar ([f13ac69](https://github.com/qleex-git/qleex-web/commit/f13ac69d44eac47debfa8a9c322ea3d392894ed0))
* **bookings:** BookingDetailSheet, enriched cards, trust badges ([dc69177](https://github.com/qleex-git/qleex-web/commit/dc6917756bb0e0781559c33cb020da5f3ffa3222))
* **bookings:** client reputation UI — trust+risk signals for masters (Batch 7.2) ([413b173](https://github.com/qleex-git/qleex-web/commit/413b173f018a940e59968a0460aa9922577e9e6e))
* **bookings:** CLIENT_ARRIVED status, arrive action, centralized status meta (Batch 5) ([802bc49](https://github.com/qleex-git/qleex-web/commit/802bc498055b30b0a688ffee54c3423d0b00c531))
* **bookings:** display review in booking card and detail sheet ([bdb6a99](https://github.com/qleex-git/qleex-web/commit/bdb6a99044b27159d6104b587b7b742a5f2b303e))
* **bookings:** payment status badge in BookingDetailSheet (Batch 5.1) ([f264a0b](https://github.com/qleex-git/qleex-web/commit/f264a0bcb2b77b4b7b6fb2af696fde0ab1d58d2f))
* **bookings:** receipt check button in booking detail and card ([739e755](https://github.com/qleex-git/qleex-web/commit/739e755385333ca90be01bc2715d9cbbff37af34))
* **bookings:** reschedule UI — 3-step flow, conflict recovery, blocked states (Batch 9.2+9.3) ([a467819](https://github.com/qleex-git/qleex-web/commit/a46781999600a88e385059613bb3086dce6248fd))
* **bookings:** use server-side ?status= filter on master bookings page ([48a28cd](https://github.com/qleex-git/qleex-web/commit/48a28cd394b2d025492cc76d04728f525c1a6038))
* calendar redesign — 3-day view, booking blocks, quick add, week view improvements ([bfc9439](https://github.com/qleex-git/qleex-web/commit/bfc9439a400acb9f553aa926d70a1f146290c142))
* **calendar-qr:** calendar download button, QR preview/download in master cabinet (T4-2 FE) ([5629705](https://github.com/qleex-git/qleex-web/commit/56297058fc9455311bd9a64a39a27bc65e768f68))
* **catalog:** FilterBar UI — category, price, rating, available today (T2-6) ([e2eed1a](https://github.com/qleex-git/qleex-web/commit/e2eed1a2a4f617da1df99d84afc1c8c44fa6c48d))
* **chat:** chat UI — ChatSheet, ChatBubble, cursor polling, optimistic send (T3-3) ([037186e](https://github.com/qleex-git/qleex-web/commit/037186e1c2390a822166c04b65b8379f2c373ea8))
* **cities:** fetch from backend + cityId writes + no-supply empty state ([55ebe6d](https://github.com/qleex-git/qleex-web/commit/55ebe6dbf29029000c72dd3cb6bdce0e3560b648))
* **consent:** Batch 2 — frontend consent state + sync layer ([cad8f08](https://github.com/qleex-git/qleex-web/commit/cad8f08cd5dbc52f3477f2108cde6f5f88c39428))
* **consent:** Batch 4 — frontend runtime surface ([73c8542](https://github.com/qleex-git/qleex-web/commit/73c8542bbe4ce41a90ed3340af8540507604bee1))
* **consent:** Batch 5 — browser permission UX + polish ([dbb632f](https://github.com/qleex-git/qleex-web/commit/dbb632fc612854eed617b4b78eebb9a54f9ce5ec))
* **crm-v3:** aftercare field, client CSV export, visit photo API, codegen (T4-4 FE) ([34f7c7f](https://github.com/qleex-git/qleex-web/commit/34f7c7f369bc2098cdd337da33da389b3663c114))
* **crm:** client CRM frontend — client list, card, tags, booking CRM (T2-4) ([06195e0](https://github.com/qleex-git/qleex-web/commit/06195e091e8397190e8290ddf49f2c28b250d67e))
* **daily-tools:** time blocks UI, reschedule suggestions, schedule integration (T4-3 FE) ([21f21fc](https://github.com/qleex-git/qleex-web/commit/21f21fc4dbe5780900c3bb9d2ee9a4f0fc1bcc9d))
* **earnings:** earnings dashboard — period selector, chart, avg check, CSV export (T2-8) ([547741e](https://github.com/qleex-git/qleex-web/commit/547741efae2113ec64ff612ec8a5c7986fc1d75b))
* **favorites:** heart toggle, smart rebook, enriched hub, retention prompts (Batch 8) ([afc5680](https://github.com/qleex-git/qleex-web/commit/afc5680c43aba923075d30c81206f528952ad3ca))
* footer trust surface — 5 new pages, all links live ([054e72e](https://github.com/qleex-git/qleex-web/commit/054e72e0edc131c2e36e5cb1dc0d0702273b1247))
* **geo:** nearby toggle, distance badge, DISTANCE sort (T3-1) ([59ad55c](https://github.com/qleex-git/qleex-web/commit/59ad55c48c154c748a6978b25c6643f3381fc32e))
* **infra:** W2 /settings/privacy + W3 Dockerfile hardening ([a184b80](https://github.com/qleex-git/qleex-web/commit/a184b807b475dc4d7e97ee23a6c3069a0f25a675))
* **infra:** W5.8 — synthetic uptime smoke (Playwright every 15min) ([92a66ed](https://github.com/qleex-git/qleex-web/commit/92a66ed1b0036de06ea1f021ef66bc0d5e637c90))
* **infra:** W7 — frontend quality (jsx-a11y warn, axe-core, keyboard, Lighthouse, size-limit, web-vitals, Husky/commitlint) ([9447ded](https://github.com/qleex-git/qleex-web/commit/9447ded9bb296575c2e79afd3eebcccbb8d1b66a))
* **launch-prep:** premium drift cleanup, OpenAPI int64 regen, W7.x a11y ([a2b2a78](https://github.com/qleex-git/qleex-web/commit/a2b2a786b6d45c79a0d980c077a1bebbe357adaf))
* Location OS phase 0+1+2 — audit + shared lib + Location primitives ([6a20f07](https://github.com/qleex-git/qleex-web/commit/6a20f0755defb0f1b080ec980088154086e921b4))
* **location-os phase 1+:** shared types, saved addresses page, arrival badge, admin quality ([88e195e](https://github.com/qleex-git/qleex-web/commit/88e195ebd295a5ca78d25d0815973fd96f707518))
* **location-os phase 2A:** saved+recent chips in picker, quality bar, arrival badge ([8678bdd](https://github.com/qleex-git/qleex-web/commit/8678bddb913b876429c40c41bd9b3f867b0e5cc6))
* **location-os phase 2C:** salon location — owner edit + public LocationCard ([4ec20f6](https://github.com/qleex-git/qleex-web/commit/4ec20f6123739fd6666aa83d23a8a93500b3a2c3))
* **location-os phase 2:** widen types with precisionLevel + accessNotes shim ([f9e6cb5](https://github.com/qleex-git/qleex-web/commit/f9e6cb53f6e681fba5f89633bb5da79fab782934))
* **location-os phase 4 follow-up:** cluster rendering in CatalogMapView ([38f59ea](https://github.com/qleex-git/qleex-web/commit/38f59eac3f5f23f63308d61ba660a9424d881164))
* **location-os phase 4:** bbox viewport + search-this-area banner + zero-dep clusterer ([63cc5ec](https://github.com/qleex-git/qleex-web/commit/63cc5ec4469a18a6193b80deb8ceb718203507eb))
* **location-os phase 5 UI:** degraded modes + a11y + BookingDetail address gate ([52f404e](https://github.com/qleex-git/qleex-web/commit/52f404e22226a3b879e2058fe9adb5bdaed8e85f))
* **location-os phase 6 UI:** home "Рядом с вами" + master profile public context ([9f90b23](https://github.com/qleex-git/qleex-web/commit/9f90b23c2d6c4a3f834f01bead54af564a0e5afc))
* **location-os phase 6 UI:** RouteChoiceSheet upgraded to from + mode + provider ([fd72be1](https://github.com/qleex-git/qleex-web/commit/fd72be14372e443a3b8aa3ec1c9cf7667f71f465))
* **location-os phase 6-7 UI:** save studio, salon external map links, salon quality bar ([c1c95cd](https://github.com/qleex-git/qleex-web/commit/c1c95cd787c84bd78878ca6d2a011cbd130b8f48))
* map view + DaData address input + calendar/booking hook refactors ([c0c6549](https://github.com/qleex-git/qleex-web/commit/c0c654924705970075c214d9e160d2de306561c4))
* **master:** analytics dashboard page ([12adb21](https://github.com/qleex-git/qleex-web/commit/12adb21b4b9752c2a39f5a7d6d11033380d91f46))
* **masters:** trust signals, profile completeness, stats dashboard (Batch 2.2) ([0b74d4d](https://github.com/qleex-git/qleex-web/commit/0b74d4d57b7dca7aced085b8794414f557073724))
* migrate auth tokens to HttpOnly cookies (B+ security model) ([f45bb73](https://github.com/qleex-git/qleex-web/commit/f45bb73af7cba1682a43b22854e1be752f9040f0))
* **monetization:** gift card + package APIs, booking funding UI (T4-6 FE) ([c4e4d08](https://github.com/qleex-git/qleex-web/commit/c4e4d086c9491a51f9ad5b8580d89b4135529b46))
* **notifications:** bell badge, inbox page, date grouping, unread polling (Batch 4.2) ([16c04dd](https://github.com/qleex-git/qleex-web/commit/16c04dd58a0086253676d2ff8b1c0696883b49c7))
* **notifications:** deep linking — ?open={id} booking sheet + typed targets (T1-5) ([6006b8c](https://github.com/qleex-git/qleex-web/commit/6006b8c92e7bdcf7d8c0c046eb6a7a84972f58d3))
* **offline-settlement:** booking surfaces ([81c4c60](https://github.com/qleex-git/qleex-web/commit/81c4c60fd03aa9d893ba09b3d366bfb10af36d7d))
* **offline-settlement:** dashboard & analytics ([a68ff56](https://github.com/qleex-git/qleex-web/commit/a68ff568b35bb927d194d16db7f25af14b6cb1b4))
* **offline-settlement:** foundation — policy, routing, returnTo, test env, nav ([b5f0d5e](https://github.com/qleex-git/qleex-web/commit/b5f0d5e894ffb2db38d84ab82ac43974121db86d))
* **offline-settlement:** legal, help, admin ([ca920bb](https://github.com/qleex-git/qleex-web/commit/ca920bbf94963b695bb519bd66224475f0075eff))
* **payments:** add T-Bank domains to payment URL allowlist ([2eee6b7](https://github.com/qleex-git/qleex-web/commit/2eee6b7a2a1a249383a0fbc2287117f711891e1f))
* **payments:** feature flag, payment mode label, breakdown for all statuses (Batch 5.1) ([b11f7aa](https://github.com/qleex-git/qleex-web/commit/b11f7aa1097d0ea6e0bfd76e78eb9b102313e1ff))
* **payments:** payment mode selector, breakdown helper, AUTHORIZED polling fix (Batch 5.1) ([e44bda5](https://github.com/qleex-git/qleex-web/commit/e44bda51c8bd48206b4d9658fe967424a0408a50))
* **payments:** saved cards UI — card selector, autopay, device trust pages (Batch 4) ([5789289](https://github.com/qleex-git/qleex-web/commit/5789289ca22a7c904d66bf2270fe2bc87f1fc29d))
* **profile:** data export button — download personal data (T1-6) ([16aee18](https://github.com/qleex-git/qleex-web/commit/16aee18e3b8352547ea7c5215f7d6afebc8b0913))
* **promo:** promo code UI — PromoCodeInput, booking integration, promo page ([64d4679](https://github.com/qleex-git/qleex-web/commit/64d467901ebe1641708a94d27575961f7c82fec5))
* **push:** Web Push frontend — SW handlers, subscription hook, preferences UI (T3-2) ([acaa4ed](https://github.com/qleex-git/qleex-web/commit/acaa4ed56a7b088102832d3b03eb0ae37bf296c3))
* **quick-fields:** service description/reorder, client request, booking number, socials, advance limits (T4-1 FE) ([9fe2d01](https://github.com/qleex-git/qleex-web/commit/9fe2d018ef75f13f2aa507a9def7a0636228c0b0))
* **recovery:** booking intent tracking hook, BookingSheet integration (T5-2 FE) ([e4b8891](https://github.com/qleex-git/qleex-web/commit/e4b889178a4524565fa9ebdacae88caf850e86da))
* redesign favorites page — photo cards with 3-col grid ([3900680](https://github.com/qleex-git/qleex-web/commit/3900680c2fbe9e09f693fcb0ab9f4d84713d054e))
* **responsive:** Phase A — platform contract enforcement ([3ec71aa](https://github.com/qleex-git/qleex-web/commit/3ec71aa95cee4e4824b4cad6922c795f468805ba))
* **responsive:** Track 2 — admin/payments + admin/audit DataSurface migration ([0b97481](https://github.com/qleex-git/qleex-web/commit/0b974817f3acec9b7459fe4ecf63504a11bd139b))
* **responsive:** Track 2 — admin/payouts + support/payouts DataSurface migration ([f2eefba](https://github.com/qleex-git/qleex-web/commit/f2eefba7d4c7a56d0378e2d4821f442adc5fea9c))
* **responsive:** Track 3 — dashboards DataSurface + grid fix + PageHeader ([c960b48](https://github.com/qleex-git/qleex-web/commit/c960b486433a960a6aaf37d7c2c30784f92fe8d5))
* **responsive:** Track 3 — tickets, portfolio, analytics PageHeader standardization ([9ffd93a](https://github.com/qleex-git/qleex-web/commit/9ffd93a993b994ecd879d99aa1fc8e0f3de8cdcf))
* **responsive:** Track 3.5 — client/master polish ([9fe94b6](https://github.com/qleex-git/qleex-web/commit/9fe94b6ce88fb882c3d0f41f353188d11aa3bed7))
* **responsive:** Track 4 — SplitView for admin bookings and support tickets ([a492ab9](https://github.com/qleex-git/qleex-web/commit/a492ab9cfd2f65b729f718af66b7ef712b091e47))
* **responsive:** Track B — 7 shared primitives with 44 tests ([a5ba902](https://github.com/qleex-git/qleex-web/commit/a5ba90275207893d0577467cd1b09872c06bceb5))
* **responsive:** Track C — admin/support DataSurface migration (4 pages) ([0b443c2](https://github.com/qleex-git/qleex-web/commit/0b443c20c445dec701b401b0fbbce3f096d974e0))
* **responsive:** Tracks D-F — master nav reorder, desktop density, polish ([1772dd1](https://github.com/qleex-git/qleex-web/commit/1772dd107bdda305d2fd13ba3831a11cb886c413))
* **retention:** rebook reminder UI — notification item, MASTER entity routing, category preferences (T3-4) ([6df7704](https://github.com/qleex-git/qleex-web/commit/6df7704f6d16382a9f696fc79502535b84464f49))
* **reviews:** reply UI, master reviews page, notification updates (Batch 5.2) ([08a6bfb](https://github.com/qleex-git/qleex-web/commit/08a6bfb4b6bf2ab47f023cb90d86f4f1f93737c8))
* **rich-content:** intake forms API, review photos, portfolio link, codegen (T4-7 FE) ([2fa1875](https://github.com/qleex-git/qleex-web/commit/2fa1875fcfadfcb4c58a97563cbd205cb003e0d4))
* **safety-nets:** service delete confirmation dialog with force cancel (T5-1 FE) ([eefb4dd](https://github.com/qleex-git/qleex-web/commit/eefb4ddad449d9bcf3c442fd28151f1e35a7d0c5))
* salon LK redesign + go-live hardening (batches D-L, waves 1-4) ([3ff5171](https://github.com/qleex-git/qleex-web/commit/3ff51713c77d3a879677560cb73de685c21692cb))
* salon service catalog — frontend API types + codegen (V12) ([a402662](https://github.com/qleex-git/qleex-web/commit/a402662de96fecb5dd3f6cf209de07165ad528f5))
* salon service catalog UI — catalog tab, checklist assignment ([bf8a93f](https://github.com/qleex-git/qleex-web/commit/bf8a93fe1331a2f3265abf0cc74dd7d98514855d))
* **schedule:** schedule exceptions, buffer, vacation — frontend (T1-1) ([51fa2bf](https://github.com/qleex-git/qleex-web/commit/51fa2bf6d42b6d2502f0791ab27e1eec4f622f8c))
* **ssr:** public-route SSR substrate + server-rendered detail & catalog pages ([625940f](https://github.com/qleex-git/qleex-web/commit/625940fca03a1842b53e74c1c83b50af8e654d50))
* **support:** analytics dashboard page ([f4706ce](https://github.com/qleex-git/qleex-web/commit/f4706ce61642e7e40cd7f9aa6eac50ac48c8a0c1))
* **support:** scenario-first tickets, waiting states, staff tooling (Batch 3.2) ([0c63de0](https://github.com/qleex-git/qleex-web/commit/0c63de04679b5ad2697b241e8ad5ed6cbe43ddeb))
* **tips:** TipSheet, PostVisitFlow, notification updates (Batch 6.2) ([39ef7c1](https://github.com/qleex-git/qleex-web/commit/39ef7c1d4d389d5276fcc58f3478698196ef1ec3))
* **ui:** shared useStepFlow hook for multi-step flows ([6299699](https://github.com/qleex-git/qleex-web/commit/6299699acfd71e55e539fc6c2e7046fe721faff7))
* **users:** show avatarUrl across all user-facing surfaces ([7d57a05](https://github.com/qleex-git/qleex-web/commit/7d57a05d8212e20a3e305734a16e9c4fcec951db))
* **ux:** haptic feedback, shape skeletons, card animations, tab transitions (Batch 10.2) ([fdf2e00](https://github.com/qleex-git/qleex-web/commit/fdf2e002a8f0b0872547bb403f18cdec6cad60ae))
* **ux:** offline banner, skip-to-content, PTR on all lists, network error tracking (Batch 10.1) ([17984a5](https://github.com/qleex-git/qleex-web/commit/17984a5baa49db18764c3d512e4fcf80b23a2e51))
* **variants:** variant selector, booking flow, any-master slots, pricing (T4-5 FE) ([176c234](https://github.com/qleex-git/qleex-web/commit/176c2348fd442ee08d81b9909dd7a37acb8c600d))
* **waitlist:** waitlist UI — WaitlistSheet, useWaitlist hooks, notification rendering (T3-5) ([d975f45](https://github.com/qleex-git/qleex-web/commit/d975f45b5bcb1000566224bd12748129213040d3))


### Bug Fixes

* /about — full-page gradient background with decorative blobs ([bc1a3dc](https://github.com/qleex-git/qleex-web/commit/bc1a3dce45907829ce2ec616336690298e6972c0))
* 6 frontend bugs from audit + test mock fixes ([2cdb0ec](https://github.com/qleex-git/qleex-web/commit/2cdb0ecf09c736a612892d5ef4b4bff72ec05af0))
* 9 frontend bugs — hooks violation, race conditions, stale closures, UI z-index ([b35295a](https://github.com/qleex-git/qleex-web/commit/b35295a6cf0d44917534cab117fbb624f11c6ccb))
* **a11y:** W7.1 — surface 142 jsx-a11y violations to 0 lint warnings ([7ce26c2](https://github.com/qleex-git/qleex-web/commit/7ce26c27bacc01484cd5ca6f7c35f5dd4388640f))
* admin bugs — CSS typo, silent export errors, useEffect deps ([c0f333e](https://github.com/qleex-git/qleex-web/commit/c0f333ed93098211bf45d22b92a80586c8561fd4))
* admin payments type safety, audit page AuditEvent type ([4709713](https://github.com/qleex-git/qleex-web/commit/47097134bace17c8500f842ee91d7c325c9daef4))
* **api audit:** OpenAPI regen — O-M1 + catalog drift (B-FE resync) ([400cea6](https://github.com/qleex-git/qleex-web/commit/400cea6ab64890505cf1089debe3956de081176a))
* **api:** DaData proxy — reject non-object JSON body with 400 ([f55e881](https://github.com/qleex-git/qleex-web/commit/f55e88101ba01bbeb52fb97fca4302732b38b119))
* **api:** DaData proxy hardening — env wiring + observable degrade + tests ([11f633c](https://github.com/qleex-git/qleex-web/commit/11f633cde5f4d9527022adb3388bdbaa15e85c97))
* **audit 9b review:** exhaustive migrate switch + typed field pick in stores ([913db52](https://github.com/qleex-git/qleex-web/commit/913db52314f30a79e191b124ba5416330fa1c541))
* **audit batch 6a:** CSP style tightening + GIF sync (S-FE-H1, S-FE-H2) ([19aa448](https://github.com/qleex-git/qleex-web/commit/19aa44826d306d475eaae553c1d9cba6c4bc9ff4))
* **audit batch 6c:** frontend bugs MED + sec MED ([6310887](https://github.com/qleex-git/qleex-web/commit/63108878b79493f349dc65b96fd59eabbda226b5))
* **audit batch 7b:** frontend LOW — dev CVEs + dadata sameOrigin parity ([24b2c56](https://github.com/qleex-git/qleex-web/commit/24b2c56492e726708a67f760bbe8d43dec30205e))
* **audit batch 9b:** frontend re-audit MED — 6 findings ([f4e2d42](https://github.com/qleex-git/qleex-web/commit/f4e2d422816af31315d6487355bf08010a686a50))
* **audit batch 9c frontend:** memoryBuckets prune + deploy workflow docs ([4bf20d1](https://github.com/qleex-git/qleex-web/commit/4bf20d1e6ac4555d0f3dd428fcbdf4227ccd512e))
* audit review fixes — staleTime on 5 missed pages, reset paymentMode ([d482ec2](https://github.com/qleex-git/qleex-web/commit/d482ec2dd73fd3c2928950d96b09d4bab9a50997))
* **audit S-FE-MED-4:** drop catch-all /api/:path* → backend rewrite ([1df9fb6](https://github.com/qleex-git/qleex-web/commit/1df9fb653b8c5aa103fce84a18868c9e3207e9ee))
* **axios paths:** drop doubled /api/v1 prefix — Saved Addresses + admin location-quality were 404ing ([463754d](https://github.com/qleex-git/qleex-web/commit/463754d003f15c08f5e6c5d25fbf698b032f9163))
* **bookings:** stop click propagation on BookingCard action buttons ([0a9702c](https://github.com/qleex-git/qleex-web/commit/0a9702c36dff631ec6c9aa2ee99ac8e874de6f7d))
* **bugs audit:** render booking times in master's timezone on admin/support views ([48ed248](https://github.com/qleex-git/qleex-web/commit/48ed248142c7c7d467f30993b17f3b67698f9bf2))
* CalendarDayView grid click — remove double-counted scroll offset ([1e680ae](https://github.com/qleex-git/qleex-web/commit/1e680aeba357ae457885aeb2eb78b1baa3186458))
* **ci:** E2E postgres service needs PostGIS for V1 Flyway migration ([d30c0d0](https://github.com/qleex-git/qleex-web/commit/d30c0d088cdd362e85a4d963c650c9b4a3ca527d))
* **ci:** use postgis/postgis:18-3.6 — the :18-3.5 tag was never published ([14a0ed7](https://github.com/qleex-git/qleex-web/commit/14a0ed73816612635e33d6cacdf7e626b3702081))
* **ci:** W4 review fixes — Trivy auth + CodeQL/Dependabot ops notes ([c309199](https://github.com/qleex-git/qleex-web/commit/c309199f8b5ec4515941ec884bab3c044658b8ff))
* **CollectionsSection:** use static mastersApi import (not dynamic) ([b637c19](https://github.com/qleex-git/qleex-web/commit/b637c19eaa45f224cae9978acfd7f2f304ae6e89))
* complete deferred frontend audit — pagination, a11y, SSR seed fix ([0a32e52](https://github.com/qleex-git/qleex-web/commit/0a32e52526ef7cd77d461ffdebacd320bae1a9fa))
* **consent:** banner dismiss bug + floating popup on desktop ([73cabfc](https://github.com/qleex-git/qleex-web/commit/73cabfc059a6b61aeb1422f2ccd86b10257453a1))
* **consent:** default toggles ON in preferences UI (opt-out model) ([2fda027](https://github.com/qleex-git/qleex-web/commit/2fda027d73b88e40d7575cea3db12b2076125e65))
* **consent:** merge banner + preferences into single popup with view toggle ([c987e07](https://github.com/qleex-git/qleex-web/commit/c987e0730434106b66561fa8c8533b28c80fcb8e))
* **consent:** preferences popup instead of sheet + subtle hover on settings button ([d82dc61](https://github.com/qleex-git/qleex-web/commit/d82dc619ce105bd62d69469ec57f2377edec6f1d))
* **crm:** replace useEffect sync with React-approved pattern, add formatNextSlot + useNextSlot tests ([9382d11](https://github.com/qleex-git/qleex-web/commit/9382d1185facdda6a39f079d97e88c4f91cf8682))
* CrossDomainLink dev mode — use cross-origin URLs when NEXT_PUBLIC_*_URL configured ([85c9622](https://github.com/qleex-git/qleex-web/commit/85c96225ea1ce0a5ef8d995c598d2fcbed036c74))
* CSP allows maplibre-gl tiles + worker blob ([8ea9bac](https://github.com/qleex-git/qleex-web/commit/8ea9bac14df1a7213f4161c870c89434551cec1c))
* CTA 'Написать в поддержку' → /tickets (not /tickets/new) ([1967333](https://github.com/qleex-git/qleex-web/commit/1967333fd09516ed54c232594db787f019d36d53))
* CTA card — bg-surface-tinted, visible violet/gold blobs, gradient top bar, primary/15 border ([5118783](https://github.com/qleex-git/qleex-web/commit/5118783a3c1c00a5e153647fa1721c5a226868f9))
* CTA card — gradient-tinted background (#F8F3FF→white→#FFFBF5) + gradient border, not plain white ([4cacacd](https://github.com/qleex-git/qleex-web/commit/4cacacd3ecbb457dca5d60baf92e3850b644b44e))
* CTA gradient border — double-div padding technique (violet→gold→violet) ([25aa198](https://github.com/qleex-git/qleex-web/commit/25aa19819126cf8f2a9326430fe63ec43daef5de))
* CTA redesign — full-width gradient section matching homepage CtaBannerSection style ([e19e937](https://github.com/qleex-git/qleex-web/commit/e19e93758adbb4741cd72efce8158e7dee436e52))
* **deps:** bump axios to ^1.16.0 — 13 GHSA advisories on 1.15.0 ([1499291](https://github.com/qleex-git/qleex-web/commit/1499291d667be9d666e1d8a7ecf28ca5b6141a98))
* **deps:** override postcss → 8.5.10 (Dependabot [#50](https://github.com/qleex-git/qleex-web/issues/50), GHSA-qx2v-qp2m-jg93) ([3baedab](https://github.com/qleex-git/qleex-web/commit/3baedab53d4034558f02c365d7ddcf6c9d7f9abd))
* **deps:** override uuid → 14.0.0 (GHSA-w5hq-g745-h8pq, Dependabot [#49](https://github.com/qleex-git/qleex-web/issues/49)) ([21164ef](https://github.com/qleex-git/qleex-web/commit/21164ef30c5bed51333864e21ccdb6f3b827fbb7))
* **deps:** resolve all Dependabot security alerts ([d664522](https://github.com/qleex-git/qleex-web/commit/d6645226a0da8382b500ea486e670cc4b2a0a2ae))
* **e2e:** W5.8 synthetic — selectors that would never match in production ([293bc19](https://github.com/qleex-git/qleex-web/commit/293bc19b5fa9d202fb4977d763bff1a24d0ce096))
* **fe audit:** full sweep — Batch 1 security + Batch 3 bugs + cleanup ([c6b403b](https://github.com/qleex-git/qleex-web/commit/c6b403b44cc29931c5af5f3590c49f2d7f8aaa77))
* **final audit 10b frontend:** Suspense, invalidate key, cast drop, timer cleanup, migrate switch ([366b0b3](https://github.com/qleex-git/qleex-web/commit/366b0b30b23803084c41e9431e6a234dd4b00381))
* **final audit 11b frontend:** drop NEXT_PUBLIC_GA legacy fallback + N17 docs ([d9a7e31](https://github.com/qleex-git/qleex-web/commit/d9a7e3181abab05a3a96bcf45c0ef46c252e2311))
* frontend security audit + bug fixes + DaData proxy ([29ed1cb](https://github.com/qleex-git/qleex-web/commit/29ed1cb9d47eea9ff01e997f1885886048a5ee9c))
* full frontend audit W1-W5 — critical bugs, dead code, performance, UX ([c52e420](https://github.com/qleex-git/qleex-web/commit/c52e4205cb340d1562a6b83b3f675c1e79508d5e))
* full-page gradient backgrounds on all footer pages, white CTA with gradient accents ([7ee1602](https://github.com/qleex-git/qleex-web/commit/7ee16020e3bc2e6dd9def4f5767b21db615d5ca6))
* improve E2E backend log output on failure ([bc6e59b](https://github.com/qleex-git/qleex-web/commit/bc6e59b7e66e432686459c97796673481e4e010e))
* **infra:** W3 audit follow-ups — master 404, healthz, profile cleanup, typed mocks ([1e7c918](https://github.com/qleex-git/qleex-web/commit/1e7c9183307ce38a085f265e544dfbad9d9db5ed))
* **infra:** W4 audit pass — Cosign verify owner pin ([ff426bc](https://github.com/qleex-git/qleex-web/commit/ff426bc139b68aa8b84271d4adb5955794230457))
* **location-os audit:** geoSource mapping + useDebounced + widen types + arrival badge ([4409303](https://github.com/qleex-git/qleex-web/commit/4409303523316b0f4ee79e665c3a612a37895127))
* master /help — bypass auth in master layout, remove /master-help workaround ([0826900](https://github.com/qleex-git/qleex-web/commit/08269005030ad26926a3b35c6226d24fd0f7875c))
* master dashboard mobile — portfolio grid, Section padding, salon tabs ([d947e3f](https://github.com/qleex-git/qleex-web/commit/d947e3f47eb80ac97f81d6d27350bb46d6c29cc2))
* master help — public page at /master-help (no auth required) ([5e9c902](https://github.com/qleex-git/qleex-web/commit/5e9c9025a4a8a68e442a12eb11e54f789f060f7e))
* master help — replace 'Подписка и тарифы' with 'Профиль и портфолио' ([4bb1084](https://github.com/qleex-git/qleex-web/commit/4bb1084daf0fcde82bcd0abb437cbb06e89aa54f))
* mobile audit — touch targets, responsive grids, TopBar search scope ([07430de](https://github.com/qleex-git/qleex-web/commit/07430de86b81f27dd11d21560bdcd797b9a82e9e))
* mobile responsive — tighter stats gap, responsive legal layout gap, smaller card padding on mobile ([80a30c2](https://github.com/qleex-git/qleex-web/commit/80a30c2b4e39ea0f2175ce52bdbb49b3b64b30ac))
* **mobile:** close LOW mobile findings + text-[9px] sweep to zero ([c7db1a4](https://github.com/qleex-git/qleex-web/commit/c7db1a4bfebddc90b8917ecc1d317daf6289bca8))
* **mobile:** close remaining MED — booking calendar, catalog panel, schedule row, block text, route modes ([6b77007](https://github.com/qleex-git/qleex-web/commit/6b77007919ca55d1c01130d5577eeaa05f7cf97a))
* **mobile:** viewport units + touch targets + schedule overflow ([8b29d05](https://github.com/qleex-git/qleex-web/commit/8b29d0549ba88b7ec1dbce4d682dfd3df583783c))
* **offline-settlement:** skip payment hooks' network calls at flag=off ([bd2d2ad](https://github.com/qleex-git/qleex-web/commit/bd2d2ad4f3a15602c454e669674e21a05661c196))
* override express-rate-limit 8.2.2 (Dependabot [#14](https://github.com/qleex-git/qleex-web/issues/14), IPv4-mapped IPv6 bypass) ([fff7a48](https://github.com/qleex-git/qleex-web/commit/fff7a48967e0ca0f0416303b1ca3d0bb3530d6a2))
* **payments:** AUTHORIZED badge wording — "Средства зарезервированы" ([c4c1d7e](https://github.com/qleex-git/qleex-web/commit/c4c1d7e04bdcf40a0e7339550d4fd8b2df7fc518))
* **payments:** close payment-rail UI leaks under Offline Settlement Mode ([8be6fb5](https://github.com/qleex-git/qleex-web/commit/8be6fb5ed115d5d8a2ea9fdfdf3bbb3701c601f8))
* **re-audit batch 8:** GA4 env name mismatch + .env.example missing vars (N6-N7) ([c5198c6](https://github.com/qleex-git/qleex-web/commit/c5198c6050420e5de44ab3ebc0350ca7596ebf9e))
* **re-audit batch 8:** SSR localStorage guard + 5 Suspense boundaries (N4-N5) ([be8eaf9](https://github.com/qleex-git/qleex-web/commit/be8eaf9200f4695af540c8eb31165e411c3e60dc))
* redesign footer pages — layered gradients, decorative blobs, glass cards, gold accents ([ca2a520](https://github.com/qleex-git/qleex-web/commit/ca2a5207c4511c201f082bffd8fdc33917253c4e))
* redesign help center — layered hero, gradient-tinted FAQ sections, glow CTA ([60d4f30](https://github.com/qleex-git/qleex-web/commit/60d4f3086a3f29f6452c3494492e6785355af36e))
* resolve all skipped and failing frontend tests (0 skipped, 0 failing) ([77d4a88](https://github.com/qleex-git/qleex-web/commit/77d4a88723a071188dbc7cb2e8a612f6d3b73389))
* **responsive:** H-0b — dvh→svh on stable overlay surfaces ([f4a19ac](https://github.com/qleex-git/qleex-web/commit/f4a19ac4bc86d8d64b54ec8b780ffd839acfe047))
* **responsive:** Phase B — lint cleanup, useFilterParams migration, test fixes ([470da7e](https://github.com/qleex-git/qleex-web/commit/470da7ecfd368105d97ea0cbd145ce1cc6733b4a))
* salon booking — serviceKey→serviceId, API contract alignment ([fef608f](https://github.com/qleex-git/qleex-web/commit/fef608fa8e6d04cb6e5a6a8b0b580f43dae68351))
* security & rules-of-hooks audit — 10 issues across 3 CRITICAL, 7 HIGH ([b604493](https://github.com/qleex-git/qleex-web/commit/b60449397b51c63005b35c63bd87b78d33d6cd70))
* **security-hotfix audit:** sameOrigin guard, server-only API URL, DaData auth gate, PII wipe ([ff1a050](https://github.com/qleex-git/qleex-web/commit/ff1a05083c7f61c3c4164c6fd6c4614c33afa61e))
* show search bar on all pages except homepage ([aa39f5e](https://github.com/qleex-git/qleex-web/commit/aa39f5e71eac92ef8c0740a26cba5098dabce16d))
* support audit — broken isInternal flag, lost-input on error, type safety ([b4020ff](https://github.com/qleex-git/qleex-web/commit/b4020ffdc451857c6f3089f608652fd8b5a6324b))
* **test:** PhoneInput — userEvent delay:null to deflake under parallel load ([baf6323](https://github.com/qleex-git/qleex-web/commit/baf6323210cf7d4652a913a98b2f08ebef66fb84))
* tickets page — rename button to 'Создать обращение' with + icon ([7b64c27](https://github.com/qleex-git/qleex-web/commit/7b64c279cd15727d627adf38095bdf35d72c823c))
* **time picker:** unify all time selectors on custom TimeInput (drop native &lt;input type="time"&gt;) ([3c48359](https://github.com/qleex-git/qleex-web/commit/3c48359b74a23822d8320cf765b3483e9a94ba8b))
* **ux batch 5 followup:** CollectionsSection cards now link to real filter ([40a0ec7](https://github.com/qleex-git/qleex-web/commit/40a0ec7d8743e0603c2b6b65153172e4f4a78f72))
* **ux batch 5 followup:** wire salon CSV export button + OpenAPI regen ([10fd060](https://github.com/qleex-git/qleex-web/commit/10fd0608668bce77feec0df3e88202dbfe99e5e8))
* **ux batch 5:** activate 3 dead buttons (logo, Telegram CTA, cards undo) ([d3c16de](https://github.com/qleex-git/qleex-web/commit/d3c16dea01755ecb57e0c320a4d26a679c04c02f))
* **ux batch 5:** admin/payments provider modal → Radix Dialog (a11y) ([9aa2e1d](https://github.com/qleex-git/qleex-web/commit/9aa2e1d8e587205fece3cf6d92d1f5754c2808d5))
* **ux batch 5:** WCAG — BottomNav labels text-[10px] → text-xs (12px) ([45dd784](https://github.com/qleex-git/qleex-web/commit/45dd7842e5378b78f58026c0a317c41095bb826c))
* widen all footer pages (max-w-4xl/6xl), remove commission FAQ ([857e85f](https://github.com/qleex-git/qleex-web/commit/857e85f5dbe3787de07ffb8c2d661bf6008f2c93))


### Refactoring

* **analytics:** migrate 13 analytics pages to AnalyticsCard primitive ([0d02f0c](https://github.com/qleex-git/qleex-web/commit/0d02f0ce144967d4dcedd476a35296be62a94f70))
* **auth:** extract 4 step components + utils (656→366) ([cd315e0](https://github.com/qleex-git/qleex-web/commit/cd315e0c2b762df6a09cb4d5879e6b53c127303b))
* **auth:** extract PhoneInput component ([1362649](https://github.com/qleex-git/qleex-web/commit/1362649dae4bd214b6be3b206e593f6d8905decd))
* **booking-detail:** extract policy models + 3 sections (787→334) ([9054fa5](https://github.com/qleex-git/qleex-web/commit/9054fa5c284c49099b8f3f8f660e5d7b526216be))
* **booking:** extract GiftCardInput + PackageSelector from BookingSheet (798→619 lines) ([863abd1](https://github.com/qleex-git/qleex-web/commit/863abd1c6009db7ed9f07a679df65eaff32e3ff0))
* **booking:** extract useBookingFlow + narrow step boundaries (619→150) ([318acdb](https://github.com/qleex-git/qleex-web/commit/318acdb98a78b82afe4268ae845ef3abcab41439))
* **frontend:** type codegen, error policy, component decomposition, AnalyticsCard ([b4a5a2d](https://github.com/qleex-git/qleex-web/commit/b4a5a2d6282af870ca11bed92aada2892bfe6532))
* **master:** drop premium master tier — remove subscription page, API, types ([cd924e6](https://github.com/qleex-git/qleex-web/commit/cd924e64800006caf2a09799b375172e24045df0))
* **masters:** W4 — split catalog + profile pages into focused sections ([b0603e1](https://github.com/qleex-git/qleex-web/commit/b0603e1755183b5ad54017267ca9b3b3a1f5a54a))
* **openapi:** migrate src/openapi.yaml → src/openapi.json (byte-identical cross-repo) ([56890cf](https://github.com/qleex-git/qleex-web/commit/56890cf7a983eb1c8c4840023062073fe9456446))
* **payments:** remove YooKassa references, T-Bank only ([0662273](https://github.com/qleex-git/qleex-web/commit/0662273f088a7c5394828dd09de596bd3303df7e))
* **responsive:** Phase C — semantic contract enforcement ([4a8d013](https://github.com/qleex-git/qleex-web/commit/4a8d013bccd68db06e105e120c23fdf186c70943))
* **responsive:** Track 1 — primitive hardening per RESPONSIVE_CONTRACTS ([dae5e11](https://github.com/qleex-git/qleex-web/commit/dae5e114b0ee77db9fd06c9e985c3f31076d0531))
* **types:** regenerate OpenAPI spec, replace manual types with generated aliases ([96423ab](https://github.com/qleex-git/qleex-web/commit/96423abb694ac4429656d49da9cdbc8bd9776819))
* W4 audit — component splits + security hardening ([07dbbe8](https://github.com/qleex-git/qleex-web/commit/07dbbe85670f7c90ad5a8f346ec5d8a3bc9514ce))

## [Unreleased]

_No unreleased changes._

---

## [1.1.0] - 2026-04-14

### Added

- **PAYMENTS_ENABLED feature flag** — `NEXT_PUBLIC_PAYMENTS_ENABLED` (default: unset = off). Hides payment mode picker, saved cards, tips, payouts, promo codes in booking flow. Earnings display unaffected. ([d8618bf])
- **Batch L: Team chat page** — `/master/team-chat` with messages, quick actions (Опаздываю, Нужна помощь, Клиент пришёл), input with Enter send. Salon owners only. ([f13ac69])
- **Team chat unread badge** — MasterSidebar shows unread count on "Чат команды" link, polls only for salon owners. ([f13ac69])
- **Live flow calendar** — `CalendarBookingBlock` shows elapsed timer for CLIENT_ARRIVED bookings, pulsing status dot, red overdue ring. ([f13ac69])
- **131 new tests** — W4 (home/catalog/profile sections, 43 tests), W5 (booking detail/steps, 57 tests), W8 (calendar/chat/providers, 31 tests). ([5d985d0])

### Fixed

- **Team chat polling** — `useTeamUnreadCount` only polls for salon owners, preventing 403 spam for individual masters. ([2cdb0ec])
- **Team chat guard** — `/master/team-chat` redirects non-salon-owners to dashboard. ([2cdb0ec])
- **Reschedule timezone** — `RescheduleSheet` uses `booking.master.timezone` instead of hardcoded `"UTC"`. ([2cdb0ec])
- **Booking confirm button** — label now accounts for gift card deduction. ([2cdb0ec])
- **Status highlight leak** — `useStatusHighlight` uses `useRef` instead of module-level Map. ([2cdb0ec])
- **Test mocks** — 4 test files updated with `isPaymentsEnabled` mock for payment badge tests. ([2cdb0ec])

---

## [1.0.0] - 2026-04-13

First production-ready release. Complete frontend for the Qleex instant beauty booking platform — a single Next.js application serving 4 subdomains: client, master, admin, and support.

### Highlights

- **266 commits** since initial prototype
- **2213 unit tests** (Vitest 4 + React Testing Library + MSW), 0 failures
- **80 E2E tests** (Playwright: chromium + mobile-safari + visual regression)
- **91 pages** across 4 subdomains
- **45-device visual regression matrix** (320px to 3840px)
- **Next.js 16** with App Router, React 19, Tailwind CSS v4

### Auth & Identity

- Phone OTP auth — country picker with 200+ countries, phone masks, trunk prefix handling
- Email OTP auth — validation, format hints
- Telegram Mini App auth — auto-login via `@telegram-apps/sdk-react`, tri-state hook
- JWT storage in Zustand (persist) with Axios Bearer interceptor
- Auto-refresh on 401 — single-flight token rotation, retry queued requests
- Rate limit (429) handling with user-facing notification
- Cloudflare Turnstile CAPTCHA on auth page
- Device ID generation and binding
- Parallel accounts — `X-Registration-Context` header, host-aware auth branding
- Cross-domain auth links (client <-> master via `CrossDomainLink`)
- Account deletion — 2-phase GDPR: `DeleteAccountDialog` + `PendingDeletionBanner`

### Booking Engine

- Multi-step booking flow — service → date → slot → payment → confirmation
- `useBookingFlow` state machine — extracted, tested (30 dedicated tests)
- Booking cards with status badges, payment info, review inline
- Booking detail sheet with receipt check, reschedule, cancel actions
- Reschedule — 3-step flow with conflict recovery and blocked states
- Client reputation — trust/risk signals in master's booking view
- CLIENT_ARRIVED status with arrive action for masters
- Payment mode selector — `FULL_CARD` / `DEPOSIT_PLUS_CASH` with breakdown
- Abandoned booking recovery — intent tracking hook

### Catalog & Discovery

- Master catalog — search, sort (rating/popular/newest/distance/price), filters
- FilterBar — category, price range, rating, available today
- Geo-search — nearby toggle, distance badge, DISTANCE sort
- City picker with search, auto-timezone detection
- Master profile page — services, schedule, portfolio, reviews, trust signals
- Salon page with master list and service catalog
- Vanity URLs — `/m/[slug]` SSR with SlugEditor
- Favorites — heart toggle, smart rebook, enriched hub, retention prompts
- SSR — server-rendered master profile, salon detail, master catalog pages

### Master Cabinet

- Dashboard — KPIs (revenue, bookings, clients), charts, upcoming bookings
- Bookings — list with status filters, confirm/cancel/complete/no-show actions
- Services — CRUD with pricing, duration, categories, variants, reorder (DnD)
- Schedule — weekly editor, buffer presets (debounce autosave), exception calendar
- Schedule exceptions — tap for day off, context menu for custom hours (30-day calendar)
- Vacation mode — date range with conflict warning, "В отпуске" badge on MasterCard
- Portfolio — photo gallery with upload, delete, carousel
- Profile — bio, specialization, vanity URL, completeness score
- Subscription — plan management, Premium badge
- Salon management — team, scheduling, service catalog
- Earnings — period selector, daily chart, average check, CSV export
- Analytics — per-master revenue, clients, bookings, services dashboards
- Daily tools — time blocks UI, reschedule suggestions
- Calendar redesign — 3-day view, booking blocks, quick add, week view
- CRM — client list with notes, tags, alerts, visit photos, aftercare, CSV export
- Client reputation — trust/risk signals, `BookingClientDto` with riskLevel

### Payments

- T-Bank payment flow — redirect, return page, AUTHORIZED polling
- Two-stage holds — hold → capture, payment breakdown for all statuses
- Saved payment methods — card selector, autopay, device trust pages
- Payment mode label and breakdown (deposit + cash)
- Feature flag support (`app.payments.full-card-enabled`)
- Promo codes — `PromoCodeInput`, booking integration, promo page
- Tips — `TipSheet`, `PostVisitFlow`, anonymous notifications
- Gift cards + service packages — funding UI in booking flow

### Reviews

- Star rating component with review form
- Master reply UI, paginated reviews
- Review photos (rich content)
- Embedded reviews in booking cards and detail sheet

### Notifications & Messaging

- Notification bell badge, inbox page, date grouping, unread polling
- Deep linking — `?open={id}` booking sheet + typed targets
- Per-booking chat — `ChatSheet`, `ChatBubble`, cursor polling, optimistic send
- Smart rebooking reminders — notification item, category preferences
- Waitlist UI — `WaitlistSheet`, hooks, notification rendering
- Web Push — service worker handlers, subscription hook, preferences UI

### Admin Panel

- Dashboard — platform statistics, KPIs
- Analytics (6 pages) — overview, bookings, users, masters, services, funnel
- User management — list, search, role assignment, status changes
- Bookings — all platform bookings, filters, detail view
- Audit log — filterable, time-range queries
- Payments — transactions, refunds, admin tools
- Payouts — master payouts, status tracking, CSV export, date range
- Portfolio moderation page
- Featured master toggle
- RBAC alignment — permissions, `ReasonDialog`, 6-role support
- `QueryErrorCard` + error states for all admin pages

### Support Panel

- Scenario-first tickets, waiting states, staff tooling
- Support analytics dashboard
- Read-only bookings and users with pagination

### Responsive & Mobile

- 7 shared responsive primitives — `PageContainer`, `DataSurface`, `StickyActionBar`, `FilterDrawer`, `PageHeader`, `MobileDataCard`, `SplitViewLayout`
- 45-device visual regression matrix (phones, foldables, tablets, desktops)
- Touch targets >= 44px on all interactive elements
- PWA — installable with offline fallback, service worker, push notifications
- Safe-area insets, viewport units (svh), z-index tokens
- Mobile-specific: swipe gestures, portfolio carousel, virtualized grid
- Pull-to-refresh on all list pages
- Bottom navigation shell with host-aware routing

### Telegram Mini App

- Auto-login via initData HMAC-SHA256 verification
- Native UI — back button, main button, haptic feedback
- Theme synchronization (TMA → next-themes)
- DevChromeGate for development
- Context-aware auth (client bot vs master bot)

### Subdomain Architecture

- Host-based routing via `routes.ts` (single source of truth)
- Config-driven middleware with security headers and CSP
- Per-host PWA manifest, robots.txt, sitemap, SEO meta tags
- Cross-domain links with `CrossDomainLink` component
- Health check endpoint (`/healthz`)
- Host-aware 404, analytics host_context

### Observability

- Sentry error tracking and performance monitoring
- Analytics provider with event versioning, dedupe, PII guard
- Bundle analyzer (`npm run build:analyze`)

### Infrastructure

- Docker — multi-stage build (node:22-alpine), standalone Next.js output
- CI/CD — 3 GitHub Actions workflows (lint/test/build, E2E, deploy)
- Gitleaks secret scanning
- License compliance check (reject GPL, AGPL, SSPL)
- API sync verification (`check:api-sync`)
- API changelog enforcement (`check:api-changelog`)
- Dependabot with security alerts
- OpenAPI codegen — `openapi-typescript` from backend schema
- Nonce-based CSP in report-only mode

### Design & UX

- Dark/light theme (next-themes)
- Onboarding celebration, EmptyState primitive, checklist analytics
- Haptic feedback, shape skeletons, card animations, tab transitions
- Offline banner, skip-to-content, network error tracking
- Footer trust surface — 5 pages (about, terms, privacy, help center, support)
- Layered gradient backgrounds, decorative blobs, glass cards

---

## [0.1.0] - 2026-03-01

Initial working prototype.

### Added

- Phone/Email OTP auth with country picker
- Telegram Mini App auth (auto-login, TMA SDK)
- Master catalog: search, filters, sort (rating/popular/newest)
- Master profile page with booking flow
- Booking management (client): list, cancel
- Client profile with account deletion
- Master cabinet: dashboard, bookings, services, schedule, portfolio, profile, subscription, salon
- Admin panel: stats, users, bookings, audit, analytics (6 pages)
- Support panel: bookings, users (read-only)
- Salon page
- Reviews with star rating
- Dark/light theme (next-themes)
- Axios JWT interceptor with auto-refresh and 429 handling
- OpenAPI codegen (schema -> TypeScript types)
- Zustand stores: auth (persist), city
- Sentry error tracking
- 1010 unit tests (Vitest + RTL + MSW, 105 files)
- 80 E2E tests (Playwright: chromium + mobile-safari + visual)
- CI: GitHub Actions (lint, typecheck, unit tests, E2E)

---

[Unreleased]: https://github.com/qleex-git/qleex-web/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/qleex-git/qleex-web/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/qleex-git/qleex-web/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/qleex-git/qleex-web/releases/tag/v0.1.0

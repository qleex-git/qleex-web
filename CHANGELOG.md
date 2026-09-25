# Changelog

All notable changes to the Qleex frontend are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.6.0](https://github.com/qleex-git/qleex-web/compare/v1.5.0...v1.6.0) (2026-09-25)


### Features

* **admin-audit:** before→after change diff + resolved title on every surface ([4faec16](https://github.com/qleex-git/qleex-web/commit/4faec1649c4e4edb5227a9aa921c6baac0df4790))
* **admin-audit:** click a resolved reference to see all its events ([db82469](https://github.com/qleex-git/qleex-web/commit/db82469b77f3736b27a7a95d5db565916d3b98fa))
* **admin-audit:** show resolved title + client/service names, keep the raw id ([dc4347d](https://github.com/qleex-git/qleex-web/commit/dc4347da8a8c1054ba5b3bed6b0c88255a8d0990))
* **admin:** consolidated ModerationActionMenu for master/user lifecycle ([564a8d5](https://github.com/qleex-git/qleex-web/commit/564a8d5031baac3f6c64a9b96eaf36e25394e2e3))
* **auth-bff:** forward logout to the backend, and bound the refresh lock wait ([c8bbd9b](https://github.com/qleex-git/qleex-web/commit/c8bbd9b9ef29d019701ca36d64ff0167da3e6691))
* **booking:** deferred cancel with 5s undo (Phase 0 [#5](https://github.com/qleex-git/qleex-web/issues/5)) ([8237286](https://github.com/qleex-git/qleex-web/commit/82372861bbd31b008928620e9bee44aae9860c09))
* **booking:** per-service «Записаться» on profile + fix step progress bar (Phase 1 [#5](https://github.com/qleex-git/qleex-web/issues/5)) ([4be5faa](https://github.com/qleex-git/qleex-web/commit/4be5faa6d7e5cd7276aec355fd0f536c4da43d88))
* **catalog:** persist city-supply demand via the real waitlist endpoint (Phase 1 [#4](https://github.com/qleex-git/qleex-web/issues/4)) ([ebbf0ec](https://github.com/qleex-git/qleex-web/commit/ebbf0ec0b7b18b787f2d8822478f7f5772161b3f))
* **catalog:** pinned results toolbar + empty-state funnel (Phase 1 [#1](https://github.com/qleex-git/qleex-web/issues/1)/[#4](https://github.com/qleex-git/qleex-web/issues/4)) ([03c51bf](https://github.com/qleex-git/qleex-web/commit/03c51bf6f44b0fc1560255e91c322b4adbdd2489))
* **catalog:** search auto-suggestions in the empty state (Phase 1 [#4](https://github.com/qleex-git/qleex-web/issues/4)) ([952ffe4](https://github.com/qleex-git/qleex-web/commit/952ffe40ee622402799fce5f6ae944ad9f2ccb8b))
* **client-import:** accept xlsx/vcf uploads + 152-ФЗ attestation checkbox ([5efbdae](https://github.com/qleex-git/qleex-web/commit/5efbdaebdc5175283afaecf3bf3e09199d84a63e))
* **client-import:** column-mapping step, template download, mapping-aware wizard ([30d42c5](https://github.com/qleex-git/qleex-web/commit/30d42c55c1ecdfa0e57efcccbfe217598a6a95d1))
* **client-import:** export-format choice and a per-vendor "how to export" guide ([0d9e1dc](https://github.com/qleex-git/qleex-web/commit/0d9e1dc32a7779118ee6e42891a29f08c7b30767))
* **client-import:** import options — tag creation opt-in, enrich vs overwrite ([ca10b7c](https://github.com/qleex-git/qleex-web/commit/ca10b7ceec15784c86763220ab35a756d063d86d))
* **client-import:** per-row selection, system contact picker, one export menu ([beda6f6](https://github.com/qleex-git/qleex-web/commit/beda6f6e0c107dd93f222450fbd5d94901e7deca))
* **client-import:** surface preview warnings and tags refused by the cap ([ff3e102](https://github.com/qleex-git/qleex-web/commit/ff3e102e6dd19feb8894b2eec5b3253e00c387fb))
* **client-import:** visit-history mode selector and fuzzy duplicate hints ([373ac55](https://github.com/qleex-git/qleex-web/commit/373ac55ce4a287cc4bb43047cc255f5a8fdb4b0f))
* **clients:** чёрный список — фронтенд (Feature 2 FE) ([c31c933](https://github.com/qleex-git/qleex-web/commit/c31c933256f5e2fcddd66d2ba3755afb660f0de5))
* **design-system:** adopt the Select primitive, gate token debt at commit time ([c7ac1df](https://github.com/qleex-git/qleex-web/commit/c7ac1dfd310c9f5e350e22602e9df82e0e2b21b8))
* **design-system:** close the colour audit — enforce it, and unify the last login screen ([b7316db](https://github.com/qleex-git/qleex-web/commit/b7316db8e842a136583bb5033ee7a5083881d201))
* **design-system:** close the last Phase-2 tails ([fedb1a7](https://github.com/qleex-git/qleex-web/commit/fedb1a7091b227cc14bd4252aa6ed5beeba0d008))
* **design-system:** close the Phase-2 tails — cards, form a11y, empty states ([9e113e1](https://github.com/qleex-git/qleex-web/commit/9e113e13d66486dbb81433de7a9ec0f94b888ac0))
* **design-system:** finish Phase 2 — borders, card elevation, empty-state exits ([db948f7](https://github.com/qleex-git/qleex-web/commit/db948f77c7ae58370b4214cbc84c1a69adac85e1))
* **design-system:** finish the light/dark colour audit — tokenize the residual debt ([031e076](https://github.com/qleex-git/qleex-web/commit/031e076381e2cba2d3d2503f83567d80aa87ff70))
* **design-system:** Phase 2 — type scale, token dedup, states, primitives, a11y, CI guard ([3b9a9fc](https://github.com/qleex-git/qleex-web/commit/3b9a9fcd9f4532f7106e0757c481e19f9e03c32f))
* **design-system:** Phase 2 tails — booking/payment form a11y + airtight guard ([e3adc07](https://github.com/qleex-git/qleex-web/commit/e3adc0763bb65966c843014effd5ce7a61eb4bf4))
* **growth:** реферал, гостевое избранное, SSR лендингов, подборки ([1e84454](https://github.com/qleex-git/qleex-web/commit/1e844548010f2f2d2374655009969a5db4551716))
* **legal:** раскрытие сведений об операторе — ИП вместо «юрлица, которое будет позже» ([4c07ce6](https://github.com/qleex-git/qleex-web/commit/4c07ce6a88d1cd234d4c021a09063fc3c996d19a))
* **legal:** реквизиты оператора в серверном HTML, а не только после JS ([db3bb1b](https://github.com/qleex-git/qleex-web/commit/db3bb1b45e5becc52dc9caf6d3b6f08ff4d7c24e))
* **master-dashboard:** re-sequence cockpit around triage (Phase 1 [#2](https://github.com/qleex-git/qleex-web/issues/2), closes C3) ([909f3db](https://github.com/qleex-git/qleex-web/commit/909f3dbaeaf42dbe42d5b9da143c3bdeaf88c015))
* **master-mobile:** in-app back header + 44px tap targets (Phase 3) ([07ff8e6](https://github.com/qleex-git/qleex-web/commit/07ff8e607335e9730f452ad5c0970f182277f026))
* **master-mobile:** instant route-level loading skeletons (Phase 4.3) ([93cb6ec](https://github.com/qleex-git/qleex-web/commit/93cb6ec8f3276839b8c7c2c981d111e0f025d6de))
* **master:** accept a service radius as the location requirement (выезд masters) ([b649442](https://github.com/qleex-git/qleex-web/commit/b6494429e84643c3541f479c6f54c552d83c9e46))
* **master:** off-platform city waitlist onboarding + admin city-requests ([5666b05](https://github.com/qleex-git/qleex-web/commit/5666b05cea5ca4cc07b33464229810cd0d6e1c30))
* **master:** pending-confirmation badge; wire Reviews & calendar-sync into nav ([aa4927c](https://github.com/qleex-git/qleex-web/commit/aa4927c76c9d741ce8af77b8202d07db3b34b95a))
* **masters:** «Документы» — фронтенд (Feature 3 FE) ([e6563e0](https://github.com/qleex-git/qleex-web/commit/e6563e0b23c79881c81349e5a43054b603092871))
* **master:** мобильный кабинет мастера доведён до уровня приложения (Фаза 4) ([e03f05b](https://github.com/qleex-git/qleex-web/commit/e03f05baaf9f35712342ac83f4325a1bbce4b10d))
* **nav:** state-aware client bottom-nav + persistent client switch + TMA back (Phase 1 [#3](https://github.com/qleex-git/qleex-web/issues/3)/[#7](https://github.com/qleex-git/qleex-web/issues/7)/[#8](https://github.com/qleex-git/qleex-web/issues/8)) ([b7a37d7](https://github.com/qleex-git/qleex-web/commit/b7a37d7a34d9d4dfa66cc4436dd5f99b0a135d51))
* **pwa:** app-icon badging + iOS re-subscribe on open (native-feel, Phase 2) ([bb4e7fd](https://github.com/qleex-git/qleex-web/commit/bb4e7fd3b23604d2a14095f62b64406aa6026267))
* **pwa:** harden installable PWA assets + iOS launch experience ([4704bef](https://github.com/qleex-git/qleex-web/commit/4704befd7117e1f1a8148324d9c078db4191ec45))
* **pwa:** manifest screenshots for the rich install dialog (Phase 4.2) ([b75acfe](https://github.com/qleex-git/qleex-web/commit/b75acfe083f531ca792a56d13ab951144b4ffc96))
* **pwa:** offline resilience — visited pages work offline (Phase 4.1) ([c88748a](https://github.com/qleex-git/qleex-web/commit/c88748a077d7a9c3e3444e13a2e6e5a466257bc2))
* **salon-booking:** late-auth gate + master-flow parity (Phase 1 [#6](https://github.com/qleex-git/qleex-web/issues/6)) ([5d68b17](https://github.com/qleex-git/qleex-web/commit/5d68b17e7d65e1c7591e0ddee364183fad53b15e))
* **salon-booking:** loading + error states for the service/master steps (audit [#6](https://github.com/qleex-git/qleex-web/issues/6)) ([ab628c2](https://github.com/qleex-git/qleex-web/commit/ab628c271ba1b5646f11c57b9b5cd8705892f4fa))
* **salon-booking:** reuse the master month-calendar for date selection (Phase 1 [#6](https://github.com/qleex-git/qleex-web/issues/6)) ([3dc3c68](https://github.com/qleex-git/qleex-web/commit/3dc3c68058cf93970025406bbbf86baf1b76d23f))
* **salons:** show per-master rating on team cards (Phase 1 [#6](https://github.com/qleex-git/qleex-web/issues/6)) ([96379cb](https://github.com/qleex-git/qleex-web/commit/96379cbd4b259d7fddd0e382b126e910b52255ae))
* **salon:** кабинеты/ресурсы — фронтенд (Feature 1 FE) ([eafeacd](https://github.com/qleex-git/qleex-web/commit/eafeacd2cfddd382d398be2c31023fb4098427bf))
* **salon:** редактор сменного графика салонного мастера (V91 FE) ([aaf6c46](https://github.com/qleex-git/qleex-web/commit/aaf6c46532b2f27150a9ef97f944b38f5d264c29))
* **scheduling:** цикличный/сменный график — фронтенд (Feature 4 FE) ([0a94333](https://github.com/qleex-git/qleex-web/commit/0a943338c43a5dcde620b85d71952123a8ec794d))
* **web:** catalog split view, perms sharing, XFF hardening, city drift-guard ([c67d714](https://github.com/qleex-git/qleex-web/commit/c67d714c595070b974c4356031b571d38910d123))
* **web:** metro/district catalog filter (front-end) ([bcf611f](https://github.com/qleex-git/qleex-web/commit/bcf611fdf159bc18908f28458b2a28dbd5584b37))
* **web:** ramp mobile contextual header on next deploy (Phase 0 [#3](https://github.com/qleex-git/qleex-web/issues/3)) ([7a6418a](https://github.com/qleex-git/qleex-web/commit/7a6418a8492adf275a40074230c302d03aad27a0))
* **web:** site-wide dark theme + toggle; fix ~90 audited UI/UX bugs ([d485490](https://github.com/qleex-git/qleex-web/commit/d485490f9bd9b0e6814457a8eece7491dc1b9db3))
* **web:** top-tier geolocation — auto-detect, city pinning, distance & radius ([0d26629](https://github.com/qleex-git/qleex-web/commit/0d2662951771f2e6c84d649eae7498a82455bed6))


### Bug Fixes

* **a11y:** 16px floor on touch fields to stop iOS focus-zoom (completes Phase-0 [#11](https://github.com/qleex-git/qleex-web/issues/11)) ([cebcbc1](https://github.com/qleex-git/qleex-web/commit/cebcbc10fa794432ef0239ceb237da52ec0edbfb))
* **a11y:** exclude intentionally-large textarea/select from the 16px touch floor ([43a0929](https://github.com/qleex-git/qleex-web/commit/43a09299fc15f15c608f19d540079fc45c0be94b))
* **admin-audit:** classify booking/clients/payments/support events, localize domain time ([a6c8d78](https://github.com/qleex-git/qleex-web/commit/a6c8d78d133cda64a3054a1b3212f7189c7598ec))
* **auth-bff:** a refresh conflict is not proof of a dead session ([82a11d2](https://github.com/qleex-git/qleex-web/commit/82a11d229a410f2f07470361e7c810466eec8c55))
* **auth-bff:** drop dead evictor, tighten reason-parse, add session/logout tests ([0fc1e55](https://github.com/qleex-git/qleex-web/commit/0fc1e5535dd57b167e6aef3a22e6c21f210739f2))
* **auth-bff:** finish the reload-logout fix — bootstrap path + a device cookie ITP can't cap ([1cbe157](https://github.com/qleex-git/qleex-web/commit/1cbe1573470d4aa1b97a815cc8f61b9b6ac090b6))
* **auth-bff:** the lock-timeout fallback was dead code, and logout outlived its clear ([6cc65df](https://github.com/qleex-git/qleex-web/commit/6cc65df249b9ae9469cb49e96913a838347943e6))
* **auth:** retry a 401 only when the BFF says it is the grace race ([769e207](https://github.com/qleex-git/qleex-web/commit/769e2072ec57be0698f23b2a54f3541615af0d4c))
* **auth:** кнопка «Получить код» не загоралась из-за пробела в email ([eee15d5](https://github.com/qleex-git/qleex-web/commit/eee15d58b2952b58b3790cb603405dbe45f13018))
* **booking:** 2nd-review fixes — city-supply submit-stuck + on-vacation preselect ([862711b](https://github.com/qleex-git/qleex-web/commit/862711b976ff582c8378846ec98f07c3d9dcaae5))
* **booking:** confirm dialog + cancellation policy before cancelling ([8645368](https://github.com/qleex-git/qleex-web/commit/864536850150512b24b01ae0f2d0971b8f88b257))
* **booking:** hoist deferred-cancel to stable host + gen-guard master resume ([94c8e83](https://github.com/qleex-git/qleex-web/commit/94c8e830985a4d122c33310f56362a3712d6b345))
* **booking:** keep anonymous booking through sign-in; show appointment on success ([56341e6](https://github.com/qleex-git/qleex-web/commit/56341e69f42e7c5a531c4dd3ea1cc4c948a82811))
* **build:** package-lock email-components resolved ssh:// → git+https:// ([c95a9da](https://github.com/qleex-git/qleex-web/commit/c95a9daf5e423d387fb9c07484b71f0d493a6391))
* **build:** rewrite the ssh github URL for @qleex/email-components too ([4ee20bd](https://github.com/qleex-git/qleex-web/commit/4ee20bde7b33312ab3053d8ed8b7308f8b2eaca4))
* **calendar:** ревью F1 — переназначать ресурс на НОВОЙ брони после reschedule + точный 409 ([e61ca08](https://github.com/qleex-git/qleex-web/commit/e61ca08f04399547debb4cf527616b484168c925))
* **catalog:** always offer the demand-capture CTA in the empty state (audit [#4](https://github.com/qleex-git/qleex-web/issues/4)) ([fd6393c](https://github.com/qleex-git/qleex-web/commit/fd6393c98f8b9201138868be64e337a5aa69bbf1))
* **client-export:** defer object-URL revoke; correct the vendor guide against sources ([f1703a5](https://github.com/qleex-git/qleex-web/commit/f1703a5d9c2b55b70ac28479ae6c94bf0fd16ca9))
* **client-import:** back from preview silently discarded the manual column mapping ([8007adb](https://github.com/qleex-git/qleex-web/commit/8007adb352810cf1b421c43b69c92da042e82ab3))
* **client-import:** phone-safe escaping, honest review-limit copy, audit cleanups ([b9b535a](https://github.com/qleex-git/qleex-web/commit/b9b535ac9a1b67df3ce7905648f17836f2b134fd))
* **client-import:** sync ImportColumn type, send mode to /inspect, phone-only gate for visits ([7b6a767](https://github.com/qleex-git/qleex-web/commit/7b6a767ba01b3189cf11033bc3fffa9b396dbba3))
* **design-system:** address Phase-2 self-review findings ([26e278c](https://github.com/qleex-git/qleex-web/commit/26e278c5ab98b21657740204502750a214c1ab4d))
* **design-system:** legible initials on the gold avatar, and stop a test timer leak ([f13ca83](https://github.com/qleex-git/qleex-web/commit/f13ca8327891fef768afe4e63a795f5d4f1863f3))
* **design-system:** make token-guard baseline sort locale-independent ([45e7572](https://github.com/qleex-git/qleex-web/commit/45e757296e0be2a7f12aabc9b090cfb11a40ef69))
* **design-system:** the :root half of the token gate was an enumerated list ([54cabc5](https://github.com/qleex-git/qleex-web/commit/54cabc53d8c48c640a44b01b07f2d36b30106c6b))
* **design-system:** the dark theme was bypassing its own layering rule ([3a11bd3](https://github.com/qleex-git/qleex-web/commit/3a11bd3d291c81b818112afdaf618ab08f3a3316))
* **design-system:** the token ratchet let per-file regressions through ([359873e](https://github.com/qleex-git/qleex-web/commit/359873e4311778f7aaf68b95cefe370b530279d9))
* **design-system:** unify ALL mobile sheets to one radius (rounded-t-3xl) ([b746038](https://github.com/qleex-git/qleex-web/commit/b7460389761bba8a951c8794be77accfad051446))
* **docker:** patch Alpine openssl (libcrypto3/libssl3) in runtime stage ([f3c2a18](https://github.com/qleex-git/qleex-web/commit/f3c2a18c4b0dfa16e845bbc804b111b4f58fb615))
* **geo:** авто-возобновление детекта города только там, где onchange реально сработает ([2296fd7](https://github.com/qleex-git/qleex-web/commit/2296fd7b9af33dd021e8200873db2ca1370bcf58))
* **geo:** запрос геолокации вместо тупика «включите в настройках» ([e459acf](https://github.com/qleex-git/qleex-web/commit/e459acf8344c01c6afdf9bbb3f5d6691ade1e697))
* **growth:** перехват реферала, вложенная интерактивность, waitlist без условия ([ca1226f](https://github.com/qleex-git/qleex-web/commit/ca1226f96662f76c7c0aa08649216269db2d8ad1))
* **import:** the upload hint now names .xls, which the backend actually parses ([0672f84](https://github.com/qleex-git/qleex-web/commit/0672f8488b8ae82202b416a0ef4a1157ef16a49a))
* **legal:** подвал оставался «реквизиты недоступны», если первый потребитель размонтировался ([d26d78c](https://github.com/qleex-git/qleex-web/commit/d26d78c53a753162b2b960b36608098e83aa9a9d))
* **master-mobile:** bump remaining sub-44px tap targets to 44px (Phase 3) ([7f380c5](https://github.com/qleex-git/qleex-web/commit/7f380c56b5846b53ed81f256000f02d80cee78eb))
* **master-mobile:** payroll save button 36→44px height (Phase 3) ([949d51d](https://github.com/qleex-git/qleex-web/commit/949d51daca61d891b3a0566866f293f7c97a2d70))
* **master:** gate onboarding done-screen on go-live readiness ([fe2eb52](https://github.com/qleex-git/qleex-web/commit/fe2eb525eb70a125e3bead04b5eacda205b79f4e))
* **master:** master-side code-quality + bug audit (~40 fixes) ([f2bdbf4](https://github.com/qleex-git/qleex-web/commit/f2bdbf47cd2d1bef0129fd9d4f2a5eae1134d0c7))
* **master:** отложенное действие врало календарю, когда сервер его отвергал ([1e0e241](https://github.com/qleex-git/qleex-web/commit/1e0e241364de403bcd9fa7fd780a0807838d6652))
* **master:** полиш по FE-ревью — тосты, reorder-гонка, превью цикла, ночные смены ([f8c1ce1](https://github.com/qleex-git/qleex-web/commit/f8c1ce1a3b468f405ac434b61b7cbd8781499a5b))
* **master:** пункт «Поддержка» в навигации + устаревший коммент расписания ([2ee1338](https://github.com/qleex-git/qleex-web/commit/2ee1338ee2e3da4a2cb100ec53cc27b082ddd144))
* **nav/a11y:** admin→client switch, pending polling, TMA deep-link back, gate + aria-live ([14f245c](https://github.com/qleex-git/qleex-web/commit/14f245c9ba054afcf15e4e891cd4992fb20b143a))
* **nav:** derive mobile-header roots from nav model + single-h1 + safe back ([0537aff](https://github.com/qleex-git/qleex-web/commit/0537aff487bc38ecd5607171536c0c7965f93b91))
* **payments:** gate deposit/cancellation messaging when payments off ([f786f3c](https://github.com/qleex-git/qleex-web/commit/f786f3ca36d6b7d22d8db5f0aee79d35ea53436d))
* **phase1:** resolve adversarial-review findings across salon/nav/catalog ([58e4c2f](https://github.com/qleex-git/qleex-web/commit/58e4c2f105dd33a76a0814ed40d5014ff0cf5169))
* **pwa:** don't re-subscribe after explicit opt-out; guard SW badge failure ([1b000b6](https://github.com/qleex-git/qleex-web/commit/1b000b61d3cc8ffee4513550cd5feeb04640c3d0))
* **pwa:** emit legacy apple-mobile-web-app-capable meta for iOS splash ([930032e](https://github.com/qleex-git/qleex-web/commit/930032e1e3304980c8685671d4606ef0ad673e2a))
* **pwa:** mount client AppBadge on the client host only, not dev ([7dde15d](https://github.com/qleex-git/qleex-web/commit/7dde15db73f341d43f130d80f7309fd31c903b47))
* **pwa:** session-audit HIGH bugs — SW push crash-safety + logout push teardown ([f021852](https://github.com/qleex-git/qleex-web/commit/f021852fc88f0679dfa2d5b1dceddd0ae79866bc))
* read and send the boolean field names the API actually uses ([9b193bd](https://github.com/qleex-git/qleex-web/commit/9b193bd6ac885768eab87e17bee15cf2f0cf64fe))
* **salon-booking:** honour initialMasterId — preselect the tapped team-card master ([36f212a](https://github.com/qleex-git/qleex-web/commit/36f212a2b1cc118b63419cc749f813c0951488a6))
* **salon:** исправлены 2 бага ревью в редакторе сменного графика ([114cb64](https://github.com/qleex-git/qleex-web/commit/114cb641d68f048061a12aa7007ff38dc5eec69f))
* **schedule:** «вернуть рабочий день» слал DELETE по оптимистичному id и падал 404 ([ea07ed3](https://github.com/qleex-git/qleex-web/commit/ea07ed33e5b2dac3bf474a1364deaecb736dc020))
* **security:** скрыть управление email, пока бэкендовый Phase-0 гейт закрыт ([27dd647](https://github.com/qleex-git/qleex-web/commit/27dd64726d62957588ecbd6eba5d72ea25fee933))
* **sentry:** клиентский Sentry не запускался вообще — точка входа лежала по конвенции SDK 8 ([1b063b8](https://github.com/qleex-git/qleex-web/commit/1b063b8734a3d96c682fbbe9f9f45ba8e264d66c))
* **types:** read-side cyclic поля MasterProfile — вернул | null через Nullable ([ad210a3](https://github.com/qleex-git/qleex-web/commit/ad210a3e0df82cde5d9ed86c1831e04dcd303117))
* **types:** вернул union у MasterCredential kind/moderationStatus (springdoc отдал bare string) ([23d773e](https://github.com/qleex-git/qleex-web/commit/23d773e91002a856de8c6f6c2317bd8e5bcd9125))
* **web:** 16px inputs on touch to stop iOS focus-zoom ([91ceda7](https://github.com/qleex-git/qleex-web/commit/91ceda7fa0f84073f10f3ea58d42f729c5366242))
* **web:** correct broken hero H1 grammar ([9ee0c1b](https://github.com/qleex-git/qleex-web/commit/9ee0c1bd7c3be35f79d7abc4b79008290d926950))
* **web:** dark-mode CTA contrast on master-acquisition buttons ([07b7be8](https://github.com/qleex-git/qleex-web/commit/07b7be85e5a67eb7432c8f4036c3fd80070923f5))
* **web:** dark-mode hero/section washes — no more light bands in dark ([2099e01](https://github.com/qleex-git/qleex-web/commit/2099e01f3db09251d636161c5f8f0fdd2ced7052))
* **web:** geo/catalog review findings — nav-timing, CF-spoof, split view ([57c9b25](https://github.com/qleex-git/qleex-web/commit/57c9b25b89b96096910cc365d9dcdf1ae4865b20))
* **web:** hide empty home sections instead of blurred 'Скоро' placeholders ([f3bbdc3](https://github.com/qleex-git/qleex-web/commit/f3bbdc3896d55514035520f33a88ba01484e4f57))
* **web:** loading skeletons for nav routes (no blank flashes) ([edcbd2d](https://github.com/qleex-git/qleex-web/commit/edcbd2d99f84b76a644af2eda0693b3fdcfa4754))
* **web:** register /chats as a contextual-header root tab ([d49e4f1](https://github.com/qleex-git/qleex-web/commit/d49e4f1bdfdffe0ab640090bbd5c9eacff9118c0))
* **web:** site-wide dark-mode CTA contrast (bg-foreground → text-background) ([a9548f7](https://github.com/qleex-git/qleex-web/commit/a9548f79e5db6acd52073885436659eb65b434e0))
* **web:** theme-adaptive category chips via shared CategoryChip ([741def1](https://github.com/qleex-git/qleex-web/commit/741def14a04d6295bdb449019d8934a8fb4fb06d))


### Refactoring

* **admin-audit:** drop the hand-merged AuditEvent type — it's in the spec now ([886f987](https://github.com/qleex-git/qleex-web/commit/886f9874d1dd667f9b1da020ccf73ff3351018ea))
* **auth-bff:** centralise BFF route security in a server-only module ([5618f83](https://github.com/qleex-git/qleex-web/commit/5618f8331ad8ec6a5b11a7a3f29dd825e2959baa))
* **booking:** extract shared PdTransferNotice (152-ФЗ) so the copy can't drift ([179c047](https://github.com/qleex-git/qleex-web/commit/179c04713dd8d07e8b8e7015f6ce3da4290d9340))
* **design-system:** pay down the token ratchet instead of freezing it ([da013a3](https://github.com/qleex-git/qleex-web/commit/da013a380f26e6439959e2be1bde840f8e599aea))
* **types:** мост типов молча терял null, а генерат отстал от бэкенда ([1ae5985](https://github.com/qleex-git/qleex-web/commit/1ae5985c6d6c8a679939d697a531d64cae8d99b6))

## [Unreleased]

_No unreleased changes._

---

## [1.5.0](https://github.com/qleex-git/qleex-web/compare/v1.4.1...v1.5.0) (2026-06-25)

Consolidated June release (release-please CI was down since May — manual cut).
Highlights below; full detail in the git log `v1.4.1..v1.5.0`.

### Features

- **Master finance page** (`/master/finance`) — P&L waterfall + MoM badges, expenses CRUD,
  «касса» journal, 12-month net-profit sparkline, drill-down, occupancy KPI, CSV export.
- **Payroll page** (`/master/payroll`, salon-gated) and **Склад** tabs — inventory, movements
  ledger, «Приёмка» (weighted-average receive), suppliers.
- **Calendar** — «Новая запись» button + editable date + name-first/phone-optional live offline
  client; «Дублировать запись»; nearest-free-slot pin; merged date+slot booking screen.
- **⌘K command palette**; **demand heatmap**; **calendar-sync** («Внешние календари») UI;
  recurring-breaks UI; public `/reviews` showcase; «Разблокировать» admin action; bulk-apply
  schedule hours; service-scoped share links; AI-content studio + QR; cash abonement issue.
- **IndexNow** crawler integration; runtime-config exposure of Tier-2 feature flags.

### Bug Fixes

- Stale calendar note after edit (missing CALENDAR_KEY invalidation); silent favorite-undo
  desync (no `.catch`); sidebar no longer scrolls inside itself.
- Analytics `staleTime` (no refetch-storm on focus); chat image-src `https?:` guard;
  `axios.isAxiosError` instead of unchecked casts on the clients export.
- Booking date+slot ts-review follow-ups; finance/inventory review fixes (CSV filter, EPSILON,
  stable keys); payroll StaffCard re-sync via key remount.

---

## [1.4.1](https://github.com/qleex-git/qleex-web/compare/v1.4.0...v1.4.1) (2026-05-05)


### Bug Fixes

* **deps:** bump axios to ^1.16.0 — 13 GHSA advisories on 1.15.0 ([1499291](https://github.com/qleex-git/qleex-web/commit/1499291d667be9d666e1d8a7ecf28ca5b6141a98))

---

## [1.4.0] - 2026-05-05

Frontend hardening + payment-leak sweep + release-please automation.

### Added

- **release-please** ([37d6c6f] / [9473a3a]) — googleapis/release-please-action@v4 на push to master, automatic version bump в `package.json` + `package-lock.json`, CHANGELOG generation, annotated git tags, GitHub Releases. Auth через "Qleex Release Bot" GitHub App (enterprise GHAS-locked GITHUB_TOKEN bypassed via App installation token).

### Changed

- **Premium master tier UI removed** ([cd924e6]) — `/master/subscription` + `/admin/analytics/subscriptions` pages, `mastersApi.getSubscription/subscribe/cancelSubscription`, `analyticsApi.subscriptions`, `useSubscriptionAnalytics`, `Subscription/SubscriptionPlan/SubscriptionStatus/SubscriptionAnalytics` types, `/subscription` routes, `paymentVisibility.subscription` + `showSubscriptionUi()`, таб «Подписки» в admin analytics.
- **Payments-leak sweep** ([8be6fb5]) — Offline Settlement Mode полностью отрепарирован:
  - `MasterSidebar` — `/payouts` + `/packages` гейтнуты `visible: showPayoutUi/showPackagesUi`
  - `routes.ts` — `/profile/devices` добавлен в `PAYMENT_ROUTES_BY_CONTEXT.client`
  - `useCards`/`useDevices` defense-in-depth — `enabled: showPaymentProcessingUi()`
  - `AdminBottomNav` — `/admin/payments`, `/admin/payouts`, `/support/payouts` гейтнуты
  - `admin/analytics/masters/[id]` — GMV `MoneyKPICard` обёрнут в `{showCommissionUi() && ...}`
- **W7 Frontend quality** ([9447ded]) — jsx-a11y warn → 0 violations ([7ce26c2]), axe-core E2E specs, keyboard depth, web-vitals, size-limit budgets, Husky/commitlint, Lighthouse on PR
- **W4 Supply chain** ([3060793]) — CodeQL + npm audit + SBOM (CycloneDX) + Trivy image + Cosign keyless verify (owner-pinned regex) + Dependabot

### Fixed

- **DaData proxy hardened** ([11f633c] + [f55e881]) — lazy `getToken()` + once-per-process WARN на missing `DADATA_TOKEN` + status-only logs (no PII leak) + null-body shape-check + 18 vitest cases
- **PhoneInput flake** ([baf6323]) — `userEvent.setup({ delay: null })` через `makeUser()` helper — убирает synthetic inter-event delays под parallel load (319 файлов)
- **postcss override** ([3baedab]) — 8.5.10 (Dependabot #50, GHSA-qx2v-qp2m-jg93)
- **uuid override** ([21164ef]) — 14.0.0 (GHSA-w5hq-g745-h8pq, Dependabot #49)

### CI

- **W5.8 Synthetic uptime** ([92a66ed]) — Playwright every 15min
- **Lighthouse on PR** ([cbe828d]) — `lighthouserc.pr.json` looser thresholds для cold runner
- **size-limit budgets** ([9f6b2da]) — 6 per-route budgets (later collapsed to global only под Turbopack — см. 1.4.1)

---

## [1.3.0] - 2026-04-29 (Offline Settlement Mode)

**Tag**: `v1.3.0` commit `047a4b0`. Re-enable: `NEXT_PUBLIC_PAYMENTS_ENABLED=true` + rebuild.
Pre-Offline recovery: `git checkout v1.2.0`.

### Changed

- **All payment-rail UI hidden by default** — 5 waves ([b5f0d5e] / [81c4c60] / [a68ff56] / [ca920bb] / [7c03406]):
  - `paymentVisibility.ts` exports `isPaymentsEnabled()` + sub-feature toggles (`showPaymentProcessingUi/showPayoutUi/showCommissionUi/showPackagesUi/showTipsUi/showPromoCodesUi/showGiftCardsUi`)
  - `PAYMENT_ROUTES_BY_CONTEXT` (client/master/admin/support) + middleware route-blocking with per-context fallback
  - `BookingFlow` skips payment step when flag OFF; deposit + cash mode is the only path
  - Earnings display **stays on** — masters see how much cash to take from clients

---

## [1.2.0] - 2026-04-21

Audit batches 6a/6c + CI/deps + OpenAPI regen.

### Added

- **Premium drift cleanup, OpenAPI int64 regen, W7.x a11y** ([a2b2a78])
- **Map view + DaData address input** ([c0c6549])

### Fixed

- **Frontend audit batches 1+3+4+6a** ([c6b403b] + [19aa448]) — sameOrigin guards, API_INTERNAL_URL, DaData auth, PII wipe, admin/support timezone, Redis rate-limit, B-FE-H1..H7 + 142 lint warnings + 16 TS errors fixed
- **CSP host-gated enforce** + new test ([6310887])
- **useToday hook** ([6310887]) — 7 SSR-hydration fixes
- **encodeURIComponent slug** — 4 places fixed
- **express-rate-limit override** — 8.2.2 (Dependabot #14, IPv4-mapped IPv6 bypass)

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

[Unreleased]: https://github.com/qleex-git/qleex-web/compare/v1.4.1...HEAD
[1.4.1]: https://github.com/qleex-git/qleex-web/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/qleex-git/qleex-web/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/qleex-git/qleex-web/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/qleex-git/qleex-web/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/qleex-git/qleex-web/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/qleex-git/qleex-web/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/qleex-git/qleex-web/releases/tag/v0.1.0

# SEO go-live — индексация и красивая выдача

Owner: frontend / SEO.

Операторский чеклист для запуска SEO Фазы 1 (structured data + хабы +
sitemap) в индекс Яндекса и Google и получения богатой выдачи (sitelinks +
аккуратные сниппеты). **Код уже в `master`** — этот runbook про операторские
шаги, которые делаются ПОСЛЕ деплоя на prod.

> **СТАТУС (2026-06-14): операторские шаги пройдены, ждём первый обход.**
>
> - ✅ **Фаза 1 на prod** — проверено live: главная отдаёт Organization +
>   WebSite JSON-LD, `/help` → FAQPage, хабы (`/categories`, `/cities`,
>   `/salons`, `/masters`, …) → 200, `/sitemap.xml` + `/robots.txt` корректны,
>   og:image 200.
> - ✅ **Редиректы чисты**: `http://qleex.com` → 301 → `https://qleex.com`;
>   `www` → 301 → apex; canonical везде на `https://qleex.com` без www.
> - ✅ **Google Search Console** (ресурс типа «Домен» `sc-domain:qleex.com`,
>   добавлен 2026-06-14): подтверждён DNS-TXT
>   `google-site-verification=OPTw3h-IgXa1bxqHBr5WIx91M2YdABK9RzCr5GZeqrQ`.
> - ✅ **Яндекс.Вебмастер**: сайт подтверждён (TXT `yandex-verification:
>   f45b8f570e154400`), регион = **Москва** (подтверждающая страница
>   `https://qleex.com/about`), sitemap отправлен.
> - ✅ **robots.txt доступен даже под Googlebot** (200, `text/plain`) —
>   Cloudflare бота НЕ блокирует.
> - ⏳ **Осталось только ожидание.** Оба кабинета пишут «robots.txt не найден» /
>   «нет данных» — это НОРМА для ресурса, добавленного только что (бот ещё не
>   делал первый обход). Отчёты оживут после первого краула (часы–1–2 дня).
>   Ускорить: GSC → URL Inspection → Request Indexing (главная); Яндекс →
>   Индексирование → Переобход страниц (главная + хабы).
>
> Мониторинг: GSC → «Pages»; Яндекс → «Страницы в поиске». Sitelinks/«вкладки»
> появятся после индексации + трафика (форсировать нельзя).

**DNS**: зона `qleex.com` на Cloudflare (zone id `f3a83e9ba580b0819de4c9440f268a7d`);
TXT-записи добавляются API-токеном из `Qleex/.secrets/prod/cloudflare-api.token`
(скрипт `Qleex/deploy/scripts/publish-dns-cloudflare.sh`).

## Что уже сделано в коде (контекст)

- **JSON-LD** (`src/lib/seo/schema.ts` + `src/components/seo/JsonLd.tsx`):
  Organization, WebSite, BreadcrumbList, ItemList, ProfessionalService
  (мастер), BeautySalon (салон), FAQPage. Эмитятся только на индексируемом
  хосте (`src/lib/seo/host-gate.ts` → `isIndexableHostContext`), зеркалят
  noindex.
- **Хабы-кандидаты в sitelinks**: `/categories`, `/cities`, `/salons`,
  `/masters`, `/help`, `/about`, `/reviews` — у каждого уникальный
  title/description + breadcrumb; ссылки на них есть в футере.
- **`/sitemap.xml`** (`src/app/sitemap.ts`): хабы + салоны + мастера,
  `revalidate=3600`, fail-open до статики при недоступности API.
- **`/robots.txt`** (`src/app/robots.ts`): на client/dev → `allow: /` +
  ссылка на sitemap; на staging и не-client хостах → `disallow: /`.
- **canonical** на всех индексируемых страницах; **opengraph-image** 1200×630.
- **verification мета-теги** рендерит `src/app/layout.tsx` при наличии env
  `NEXT_PUBLIC_YANDEX_VERIFICATION` / `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`.

## Предусловие — деплой ✅ (выполнено 2026-06-14)

SEO Фаза 1 на prod (проверено live — см. СТАТУС выше). Раздел оставлен для
истории/повтора: при будущих изменениях SEO-кода нужен ручной деплой FE
(CI down по биллингу) — рецепт `manual-frontend-deploy` в `Qleex/docs/runbooks/`.
Шаги 1–4 ниже уже пройдены в этом цикле; держим как чеклист на будущее.

---

## Шаг 1 — подтверждение владения доменом

Два способа на выбор. **DNS-TXT проще** (не требует пересборки образа).

### Вариант A — DNS-TXT (рекомендуется)

1. Яндекс.Вебмастер (webmaster.yandex.ru) → «Добавить сайт» → `https://qleex.com`
   → способ «DNS» → скопировать значение TXT-записи.
2. Google Search Console (search.google.com/search-console) → «Добавить
   ресурс» → **Domain** → скопировать TXT-запись.
3. Прописать обе TXT-записи в DNS `qleex.com` (Cloudflare/reg.ru — где живёт
   зона; apex `@`).
4. Подождать распространения DNS → нажать «Проверить» в обоих кабинетах.

Плюс: один раз, работает для всех поддоменов, образ не трогаем.

### Вариант B — meta-тег (через сборку образа)

Если выбран meta-способ — коды бейкаются в образ build-arg'ом (это
`NEXT_PUBLIC_*`, в рантайме не подхватываются):

1. Получить коды способом «HTML-метатег» в обоих кабинетах.
2. Положить в CI-vars (`vars.NEXT_PUBLIC_YANDEX_VERIFICATION`,
   `vars.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`) **или** передать в ручной
   buildx как `--build-arg`. Build-args проброшены в `Dockerfile` и
   `.github/workflows/deploy-frontend.yml`.
3. Пересобрать + передеплоить FE-образ.
4. Проверить, что в HTML главной появились:
   ```bash
   curl -s https://qleex.com/ | grep -E 'yandex-verification|google-site-verification'
   ```
5. Нажать «Проверить» в кабинетах.

---

## Шаг 2 — Яндекс.Вебмастер: регион + sitemap

1. После подтверждения: **Информация о сайте → Региональность** → задать
   регион (Москва). Без региона геозапросы ранжируются хуже.
2. **Индексирование → Файлы Sitemap** → добавить `https://qleex.com/sitemap.xml`.
3. **Индексирование → Переобход страниц** → отправить главную + 2–3 хаба
   (`/masters`, `/categories`, `/salons`) для ускорения первичного обхода.
4. Проверить **Индексирование → Страницы в поиске** через несколько дней.

## Шаг 3 — Google Search Console: sitemap

1. **Sitemaps** → добавить `https://qleex.com/sitemap.xml` → Submit.
2. **URL Inspection** на главной → «Request indexing».
3. Через несколько дней — **Pages** (Coverage): убедиться, что хабы
   проиндексированы, нет ошибок «Discovered/Crawled — not indexed».

## Шаг 4 — валидация structured data

1. Rich Results Test (search.google.com/test/rich-results) — прогнать:
   - `https://qleex.com/` → Organization + WebSite
   - профиль мастера (`/m/<slug>`) → ProfessionalService (+ AggregateRating
     только если есть отзывы)
   - `/help` → FAQPage
   - `/salons/<id>` → BeautySalon
2. Schema Markup Validator (validator.schema.org) — кросс-проверка.
3. В Яндекс.Вебмастере: **Инструменты → Валидатор микроразметки**.

Ожидаемо: 0 ошибок. Предупреждения о необязательных полях (телефон, фото) —
норма, заполнятся по мере наполнения профилей.

---

## Sitelinks («несколько вкладок») — управление ожиданиями

Sitelinks **нельзя задать напрямую** — поисковик генерирует их сам из
структуры сайта, внутренних ссылок и поведения пользователей. Код уже
максимизирует шанс (хабы + футер-ссылки + breadcrumb + ItemList + sitemap +
canonical). Что влияет дальше — **только время и трафик**: обычно недели
после чистой индексации. Ускорить нельзя; «убрать плохой sitelink» можно
только косвенно (в старой GSC был demote — сейчас убран).

## IndexNow (Yandex / Bing / Seznam / Naver)

Новый домен без входящих ссылок поисковики находят медленно — обход надо
активно инициировать. IndexNow пушит список URL прямо движку.

- **Ключ**: `public/3b6d6b78e2e65171506aedf36f471966.txt` (отдаётся как
  `https://qleex.com/3b6d…966.txt`; в IndexNow ключ публичен by design).
- **Скрипт**: `npm run indexnow:submit` (`scripts/indexnow-submit.mjs`) —
  тянет live `/sitemap.xml` (поддерживает и `sitemapindex`), батчит по 10k,
  POST на `https://yandex.com/indexnow` (общий пул всех IndexNow-движков),
  ретраит 429.
- **Авто**: шаг `Notify IndexNow` в `deploy-frontend.yml` гоняет скрипт после
  каждого успешного деплоя (`continue-on-error` — пинг не валит деплой).
- **Заработает только после деплоя** этого образа (ключ-файл должен быть
  живым на проде). Ручной разовый прогон: `npm run indexnow:submit`.
- **Google IndexNow не использует** — для него только GSC: Sitemaps +
  «Запросить индексирование» (URL inspection), ~10 URL/день.

Проверка ключа после деплоя:
```bash
curl -s https://qleex.com/3b6d6b78e2e65171506aedf36f471966.txt   # → сам ключ
```

## Регресс / откат

- Снять verification мета-теги: очистить CI-vars и передеплоить (DNS-TXT
  убирается удалением записи).
- Временно закрыть от индексации: задеплоить на staging-хост — `robots.ts`
  отдаёт `disallow: /` на любом staging-поддомене автоматически.

## Связанное

- Деплой FE: `Qleex/docs/runbooks/` (manual-frontend-deploy).
- Фаза 2 (программные категория×город) — запускать только после чистой
  индексации Фазы 1 (наблюдать Coverage в обоих кабинетах).

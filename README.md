# Qlee Web

[![Frontend CI](https://github.com/risandkiss/qlee-web/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/risandkiss/qlee-web/actions/workflows/frontend-ci.yml)

Next.js 16 фронтенд для платформы записи к бьюти-мастерам.
Работает как веб-сайт и как Telegram Mini App.

---

## Стек

| Компонент | Версия |
|---|---|
| Next.js | 16 (App Router) |
| TypeScript | 5 |
| Tailwind CSS | v4 |
| shadcn/ui | Radix UI-based |
| TanStack Query | v5 |
| Zustand | persist |
| React Hook Form + Zod | валидация форм |
| Axios | HTTP-клиент с JWT interceptors |
| @telegram-apps/sdk-react | Telegram Mini App SDK |

---

## Быстрый старт

### 1. Переменные окружения

```bash
cp .env.example .env.local
# Отредактируй NEXT_PUBLIC_API_URL если бэкенд не на localhost:8080
```

### 2. Установка зависимостей

```bash
npm install
```

### 3. Запуск dev-сервера

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

### 4. Генерация TypeScript-типов из OpenAPI

```bash
# Требует запущенного бэкенда на localhost:8080
npm run gen:api
```

Генерирует `src/types/api-generated.ts` из `http://localhost:8080/v3/api-docs`.

---

## Структура приложения

```
src/
├── app/
│   ├── page.tsx                  — Главная страница
│   ├── auth/page.tsx             — OTP-авторизация (телефон/email)
│   ├── masters/                  — Каталог и профили мастеров
│   ├── bookings/page.tsx         — Мои записи (клиент)
│   ├── profile/page.tsx          — Профиль пользователя
│   ├── master/                   — Панель мастера (sidebar layout)
│   │   ├── layout.tsx            — Guard: только MASTER/ADMIN
│   │   ├── dashboard/page.tsx    — Дашборд мастера
│   │   ├── bookings/page.tsx     — Все записи мастера
│   │   ├── profile/page.tsx      — Создание/редактирование профиля
│   │   ├── services/page.tsx     — Управление услугами
│   │   ├── schedule/page.tsx     — Расписание
│   │   └── portfolio/page.tsx    — Фотопортфолио
│   ├── admin/                    — Панель администратора (sidebar layout)
│   │   ├── layout.tsx            — Guard: только ADMIN
│   │   ├── page.tsx              — Статистика
│   │   ├── users/                — Пользователи (список + детальная)
│   │   ├── bookings/page.tsx     — Все записи
│   │   └── audit/page.tsx        — Аудит лог
│   └── support/                  — Панель поддержки (sidebar layout)
│       ├── layout.tsx            — Guard: SUPPORT или ADMIN
│       ├── page.tsx              — Дашборд
│       ├── bookings/page.tsx     — Записи (только чтение)
│       └── users/page.tsx        — Поиск пользователей
├── components/
│   ├── layout/                   — TopBar, BottomNav, Providers
│   ├── shared/                   — MasterCard, BookingCard, BookingSheet
│   ├── master/                   — MasterSidebar
│   └── admin/                    — AdminSidebar (admin + support)
├── hooks/                        — useMasters, useBookings, useRequireAuth
├── lib/
│   ├── axios.ts                  — Axios с Bearer interceptor + refresh логикой
│   └── api.ts                    — Все API методы
├── stores/
│   ├── auth.ts                   — Zustand: user, tokens, logout
│   └── city.ts                   — Zustand: выбранный город
└── types/api.ts                  — Временные типы (до gen:api)
```

---

## Маршрутизация и доступ

| Путь | Доступ | Описание |
|---|---|---|
| `/` | Все | Главная страница |
| `/auth` | Неавторизованные | OTP-авторизация |
| `/masters` | Все | Каталог мастеров |
| `/masters/[id]` | Все | Профиль мастера + запись |
| `/bookings` | Авторизованные | Мои записи |
| `/profile` | Авторизованные | Профиль пользователя |
| `/master/*` | MASTER, ADMIN | Панель управления мастера |
| `/admin/*` | ADMIN | Панель администратора |
| `/support/*` | SUPPORT, ADMIN | Панель поддержки |

---

## Авторизация

- **OTP**: ввод телефона/email → одноразовый код (в MVP всегда `0000`) → токены
- **Telegram Mini App**: `Telegram.WebApp.initData` → `POST /auth/telegram` → токены
- Токены хранятся в `localStorage` через Zustand persist
- Access token автоматически прикрепляется к каждому запросу
- При 401 — автоматический refresh, затем повтор запроса

---

## Переменные окружения

| Переменная | Значение по умолчанию | Описание |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` | URL бэкенда |

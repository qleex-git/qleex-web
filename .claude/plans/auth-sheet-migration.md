# Auth Sheet Migration Plan

## Overview

Перенос авторизации из отдельной страницы `/auth` в модальную плашку (Sheet/Drawer), доступную из любого места приложения. Убираем страницу авторизации как отдельный маршрут.

---

## Task 1: Быстрые правки c3-home

### 1.1 Скрыть Trust Stats
- **Файл:** `src/app/concepts/c3-home/page.tsx`
- **Что:** Секция с "604 895 записей / 15 000+ мастеров / 4.9 рейтинг" (TRUST константа + рендер)
- **Действие:** Закомментировать или обернуть в `{false && (...)}` — вернём когда будет `GET /public/stats`
- **Строки:** ~87-91 (константа TRUST), ~819-838 (рендер секции "TRUST / STATS")

### 1.2 Telegram CTA — пустой блок для гостей
- **Файл:** `src/app/concepts/c3-home/page.tsx`
- **Что:** Блок "Записывайтесь, получайте напоминания..." показывается только авторизованным. Для гостей — ничего.
- **Текущее состояние:** Уже есть `{isAuthenticated ? (...) : (...)}`, в else показывается счётчик записей
- **Действие:** В else-ветке убрать счётчик, оставить `null`
- **Строки:** ~521-540

### 1.3 Навигация доступна всем
- **Текущее:** Записи и Избранное скрыты для неавторизованных через `.filter(item => !item.auth || isAuthenticated)`
- **Новое:** Показывать все пункты меню всем. При клике неавторизованного — открывать AuthSheet (Task 3)
- **Временное решение (до AuthSheet):** Убрать фильтр auth, ссылки ведут на страницы (useRequireAuth там уже редиректит)
- **Файлы:** `src/app/concepts/c3-home/page.tsx` (C3TopBar nav, ~190-195)

---

## Task 2: Извлечь auth в хук + создать AuthSheet

### 2.1 Создать `useAuthFlow()` хук

**Новый файл:** `src/hooks/useAuthFlow.ts`

**Извлечь из:** `src/app/auth/page.tsx` (AuthInner component, ~300 строк логики)

**Состояние хука:**
```typescript
interface AuthFlowState {
  step: 'identifier' | 'otp' | 'telegram-otp' | 'name'
  mode: 'phone' | 'email'
  identifier: string
  loading: boolean
  error: string | null
}

interface AuthFlowActions {
  setMode(mode: 'phone' | 'email'): void
  submitPhone(phone: string, turnstileToken?: string): Promise<void>
  submitEmail(email: string, turnstileToken?: string): Promise<void>
  submitOtp(code: string): Promise<void>
  startTelegramLogin(): Promise<void>
  submitTelegramOtp(code: string): Promise<void>
  submitName(name: string): Promise<void>
  goBack(): void
  reset(): void
}

function useAuthFlow(options: {
  registrationContext?: 'CLIENT' | 'MASTER'
  onComplete?: (user: User) => void
}): AuthFlowState & AuthFlowActions
```

**Что переносим из page.tsx:**
- Стейт-машину шагов (step transitions)
- API вызовы (requestPhoneOtp, verifyPhoneOtp, requestEmailOtp, verifyEmailOtp, telegramIntent, telegramVerify, whoami, updateMe)
- OTP auto-submit логику (6 цифр → авто-отправка)
- Token storage (setTokens, setUser из authStore)
- Error handling (extractError)
- Registration context header
- TMA auto-login (опционально, через параметр)

**Что НЕ переносим:**
- UI компоненты (останутся в step-файлах)
- Router navigation (заменяем на onComplete callback)
- returnTo логику (обрабатывается вызывающей стороной)

### 2.2 Создать `AuthSheet` компонент

**Новый файл:** `src/components/auth/AuthSheet.tsx`

**Использует:**
- `Sheet` / `SheetContent` из `@/components/ui/sheet` (shadcn)
- `useAuthFlow()` хук для логики
- Существующие step-компоненты: `AuthIdentifierStep`, `AuthOtpStep`, `AuthTelegramOtpStep`, `AuthNameStep`

**Структура:**
```tsx
interface AuthSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onComplete?: () => void
  registrationContext?: 'CLIENT' | 'MASTER'
  title?: string  // "Войти" или "Создать профиль мастера"
}

function AuthSheet({ open, onOpenChange, onComplete, registrationContext, title }: AuthSheetProps) {
  const flow = useAuthFlow({
    registrationContext: registrationContext ?? 'CLIENT',
    onComplete: (user) => {
      onOpenChange(false)
      onComplete?.()
    },
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-3xl max-h-[85vh]">
        {/* Step content based on flow.step */}
        {flow.step === 'identifier' && <AuthIdentifierStep ... />}
        {flow.step === 'otp' && <AuthOtpStep ... />}
        {flow.step === 'telegram-otp' && <AuthTelegramOtpStep ... />}
        {flow.step === 'name' && <AuthNameStep ... />}
      </SheetContent>
    </Sheet>
  )
}
```

**Дизайн (C3 стиль):**
- `side="bottom"` на мобайле, `side="right"` на десктопе (или centered dialog)
- `rounded-t-3xl` скругление сверху
- Gradient accent line сверху (violet→gold, 2px)
- Lora serif заголовок "Войти в Qleex"
- Glass-style card для OTP input
- Кнопки в стиле C3: `bg-[#1A1625] rounded-full`
- Анимация `c3FadeIn` при смене шагов

### 2.3 Создать `AuthSheetProvider` + `useAuthSheet()`

**Новый файл:** `src/components/auth/AuthSheetProvider.tsx`

**Паттерн:** React Context + Provider в корневом layout

```tsx
interface AuthSheetContextValue {
  openAuth: (options?: { registrationContext?: 'CLIENT' | 'MASTER'; onComplete?: () => void }) => void
  closeAuth: () => void
  isOpen: boolean
}

const AuthSheetContext = createContext<AuthSheetContextValue>(...)

function AuthSheetProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<AuthSheetOptions>({})

  return (
    <AuthSheetContext.Provider value={{ openAuth, closeAuth, isOpen: open }}>
      {children}
      <AuthSheet
        open={open}
        onOpenChange={setOpen}
        onComplete={options.onComplete}
        registrationContext={options.registrationContext}
      />
    </AuthSheetContext.Provider>
  )
}

function useAuthSheet(): AuthSheetContextValue
```

**Подключение:** Обернуть в `src/components/layout/Providers.tsx` (уже оборачивает всё приложение)

### 2.4 Адаптировать step-компоненты

**Файлы:**
- `src/app/auth/steps/AuthIdentifierStep.tsx`
- `src/app/auth/steps/AuthOtpStep.tsx`
- `src/app/auth/steps/AuthTelegramOtpStep.tsx`
- `src/app/auth/steps/AuthNameStep.tsx`

**Изменения:**
- Переместить в `src/components/auth/steps/` (доступны и для page, и для sheet)
- Props: получают данные из `useAuthFlow()` вместо внутреннего стейта page
- Убрать зависимость от router/pathname
- Убрать зависимость от returnTo (обрабатывается снаружи)
- Стилизация: убрать fixed positioning, адаптировать под контейнер (sheet или page)

---

## Task 3: Подключить AuthSheet вместо /auth

### 3.1 TopBar (production)
- **Файл:** `src/components/layout/TopBar.tsx`
- **Было:** `<Link href={buildLocalAuthUrl(...)}>Войти</Link>`
- **Стало:** `<button onClick={() => openAuth()}>Войти</button>`
- **Import:** `useAuthSheet` из context

### 3.2 C3TopBar (home page)
- **Файл:** `src/app/concepts/c3-home/page.tsx`
- **Было:** `<Link href={buildLocalAuthUrl('/')}>Войти</Link>` + `<button>Создать профиль</button>`
- **Стало:**
  - "Войти" → `openAuth({ registrationContext: 'CLIENT' })`
  - "Создать профиль" → `openAuth({ registrationContext: 'MASTER' })`
- **Prop drilling:** C3TopBar получает `openAuth` через props (не через context, т.к. внутренний компонент)

### 3.3 useRequireAuth
- **Файл:** `src/hooks/useRequireAuth.ts`
- **Было:** `router.replace(buildLocalAuthUrl(currentPath))`
- **Стало:** `openAuth({ onComplete: () => router.refresh() })`
- **Проблема:** хук не имеет доступа к React context (вызывается вне JSX)
- **Решение:** Zustand store для auth sheet state (вместо context), или передать openAuth через параметр хука

### 3.4 BottomNav
- **Файл:** `src/components/layout/BottomNav.tsx`
- **Было:** Protected links redirect to `/auth`
- **Стало:** `onClick` на protected links → `openAuth()` если не авторизован

### 3.5 FAQ Master CTA
- **Файл:** `src/app/concepts/c3-home/page.tsx`
- **Было:** `<a href="#" style={{ background: '#1A1625' }}>Создать профиль мастера</a>`
- **Стало:** `<button onClick={() => openAuth({ registrationContext: 'MASTER' })}>Создать профиль мастера</button>`

### 3.6 Booking Flow
- **Файлы:** Booking-related components
- **Было:** Redirect to `/auth` before booking if unauthenticated
- **Стало:** Open AuthSheet, on complete → continue booking

### 3.7 /auth page fallback
- **Файл:** `src/app/auth/page.tsx`
- **Действие:** НЕ удаляем сразу. Оставляем как fallback:
  - Если пользователь попал на `/auth` напрямую (deep link, bookmark) — показываем AuthSheet поверх пустой страницы
  - Или redirect на `/` с query param `?auth=open` → home page открывает AuthSheet
- **Позже:** Когда убедимся что все точки входа работают через sheet — удаляем page

---

## Файловая структура после миграции

```
src/
├── hooks/
│   ├── useAuthFlow.ts          ← NEW: auth state machine
│   ├── useAuthSheet.ts         ← NEW: Zustand store for sheet open/close
│   └── useRequireAuth.ts       ← MODIFIED: trigger sheet instead of redirect
│
├── components/
│   ├── auth/
│   │   ├── AuthSheet.tsx       ← NEW: modal sheet component
│   │   ├── AuthSheetProvider.tsx ← NEW: provider + context
│   │   ├── PhoneInput.tsx      (existing, no changes)
│   │   ├── TurnstileWidget.tsx (existing, no changes)
│   │   ├── CountrySheet.tsx    (existing, no changes)
│   │   └── steps/              ← MOVED from src/app/auth/steps/
│   │       ├── AuthIdentifierStep.tsx  ← MODIFIED: props-driven
│   │       ├── AuthOtpStep.tsx         ← MODIFIED: props-driven
│   │       ├── AuthTelegramOtpStep.tsx ← MODIFIED: props-driven
│   │       └── AuthNameStep.tsx        ← MODIFIED: props-driven
│   │
│   └── layout/
│       ├── TopBar.tsx          ← MODIFIED: openAuth() instead of Link
│       ├── BottomNav.tsx       ← MODIFIED: openAuth() for protected items
│       └── Providers.tsx       ← MODIFIED: wrap with AuthSheetProvider
│
├── app/
│   ├── auth/
│   │   └── page.tsx            ← MODIFIED: fallback redirect to /?auth=open
│   ├── concepts/
│   │   └── c3-home/
│   │       └── page.tsx        ← MODIFIED: trust stats hidden, auth sheet integration
│   └── page.tsx                ← Re-export c3-home (no changes)
│
└── stores/
    └── auth-sheet.ts           ← NEW (optional): Zustand store if context not enough
```

---

## Риски и решения

| Риск | Решение |
|------|---------|
| TMA auto-login не работает в sheet | Оставить TMA flow на отдельной странице `/auth` как fallback |
| Deep links на `/auth?returnTo=...` сломаются | Fallback: `/auth` page opens sheet или redirect с query param |
| useRequireAuth вне React tree | Использовать Zustand store вместо Context для sheet state |
| Step-компоненты зависят от page layout | Рефакторить на props-driven, убрать fixed positioning |
| Turnstile CAPTCHA в sheet | Тестировать — виджет должен работать внутри sheet DOM |

---

## Порядок выполнения

1. Task 1 (быстрые правки) — 10 мин
2. Task 2.1 (useAuthFlow хук) — извлечь логику
3. Task 2.4 (адаптировать step-компоненты) — props-driven
4. Task 2.2 (AuthSheet компонент) — собрать sheet
5. Task 2.3 (Provider) — глобальный доступ
6. Task 3.1-3.2 (TopBar + C3TopBar) — первые точки входа
7. Task 3.3-3.4 (useRequireAuth + BottomNav) — защищённые маршруты
8. Task 3.5-3.6 (FAQ CTA + Booking) — остальные точки
9. Task 3.7 (/auth fallback) — legacy support
10. Тестирование всех flows

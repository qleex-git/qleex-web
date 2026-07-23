'use client'

import { useEffect, useMemo } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { detectBrowser, type BrowserKind } from '@/lib/browser-detect'
import { trackLocationHelpOpened } from '@/lib/location/analytics'

interface LocationHelpSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface HelpGuide {
  /** Short human label for the detected browser, shown as an intro. */
  label: string
  steps: string[]
}

const GUIDES: Record<BrowserKind, HelpGuide> = {
  chrome: {
    label: 'Google Chrome',
    steps: [
      'Нажмите на значок 🔒 или ⚙ слева от адреса страницы.',
      'Откройте «Настройки сайтов» → «Геолокация».',
      'Выберите «Разрешить (по умолчанию)».',
      'Вернитесь на эту вкладку — определение продолжится само.',
    ],
  },
  'safari-ios': {
    label: 'Safari на iPhone / iPad',
    steps: [
      'Откройте «Настройки» iPhone → «Конфиденциальность и безопасность» → «Службы геолокации» и убедитесь, что они включены.',
      'В том же разделе найдите Safari и выберите «При использовании приложения».',
      'Затем «Настройки» → «Safari» → «Геопозиция» → «Разрешить».',
      // Safari does not report permission changes through the Permissions API,
      // so the auto-resume the Chromium guides promise cannot fire here. Ask for
      // the tap instead of promising something that will not happen.
      'Вернитесь и нажмите «Определить автоматически» ещё раз.',
    ],
  },
  'safari-macos': {
    label: 'Safari на Mac',
    steps: [
      'В строке меню откройте Safari → «Настройки» → «Веб-сайты».',
      'Слева выберите «Геопозиция».',
      'Найдите этот сайт в списке и выберите «Разрешить».',
      // Same Safari caveat as the iOS guide above.
      'Вернитесь и нажмите «Определить автоматически» ещё раз.',
    ],
  },
  firefox: {
    label: 'Mozilla Firefox',
    steps: [
      'Нажмите на значок 🔒 слева от адреса страницы.',
      'Найдите строку «Доступ к вашему местоположению» и нажмите на крестик, чтобы сбросить запрет.',
      'Обновите страницу — Firefox снова спросит разрешение.',
      'Нажмите «Разрешить».',
    ],
  },
  edge: {
    label: 'Microsoft Edge',
    steps: [
      'Нажмите на значок 🔒 слева от адреса страницы.',
      'Откройте «Разрешения для этого сайта» → «Местоположение».',
      'Выберите «Разрешить».',
      'Вернитесь на эту вкладку — определение продолжится само.',
    ],
  },
  yandex: {
    label: 'Яндекс.Браузер',
    steps: [
      'Нажмите на значок 🔒 слева от адреса страницы.',
      'Откройте «Подробнее» → «Доступ к местоположению».',
      'Выберите «Разрешить».',
      'Вернитесь на эту вкладку — определение продолжится само.',
    ],
  },
  'telegram-webview': {
    label: 'Встроенный браузер Telegram',
    steps: [
      'Во встроенном браузере Telegram доступ к геолокации ограничен.',
      'Нажмите «⋯» в правом верхнем углу.',
      'Выберите «Открыть в Safari» или «Открыть в Chrome».',
      'Разрешите геолокацию в обычном браузере.',
    ],
  },
  other: {
    label: 'ваш браузер',
    steps: [
      'Откройте настройки сайта в вашем браузере (обычно значок 🔒 или ⚙ слева от адреса).',
      'Разрешите доступ к геолокации для этого сайта.',
      // Unknown engine — we cannot promise the live auto-resume.
      'Вернитесь и нажмите «Определить автоматически» ещё раз.',
    ],
  },
}

/**
 * Browser-specific "how to re-enable geolocation" recovery guide. A denied
 * permission can't be re-prompted from code, so this bottom sheet shows the
 * exact steps for the user's actual browser (Airbnb / Uber / Google Maps
 * pattern) instead of a dead-end text hint.
 */
export function LocationHelpSheet({ open, onOpenChange }: LocationHelpSheetProps) {
  const { kind, guide } = useMemo(() => {
    const detected = detectBrowser()
    return { kind: detected, guide: GUIDES[detected] }
  }, [])

  // Fire once each time the guide is opened (which browsers strand users most).
  useEffect(() => {
    if (open) trackLocationHelpOpened({ browser: kind })
  }, [open, kind])

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      context="location-help"
      title="Как включить геолокацию"
    >
      <div className="space-y-4 p-1" data-testid="location-help-sheet">
        <p className="text-sm text-text-muted">
          Похоже, доступ к геолокации запрещён. Инструкция для «{guide.label}»:
        </p>

        <ol className="space-y-3">
          {guide.steps.map((step, index) => (
            <li key={index} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {index + 1}
              </span>
              <span className="pt-0.5 text-sm text-foreground">{step}</span>
            </li>
          ))}
        </ol>

        <p className="rounded-xl bg-card p-3 text-xs text-text-muted">
          Не получается? Можно просто выбрать город вручную.
        </p>
      </div>
    </ResponsiveSheet>
  )
}

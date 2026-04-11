'use client'

import { useEffect, useState } from 'react'

interface Section {
  id: string
  title: string
  content: string[]
}

const SECTIONS: Section[] = [
  {
    id: 'general',
    title: '1. Общие положения',
    content: [
      'Qleex (далее — Платформа) серьёзно относится к защите персональных данных. Настоящая Политика описывает, какие данные мы собираем, как используем, храним и защищаем.',
      'Политика распространяется на все сервисы Платформы: веб-сайт qleex.com, мобильное приложение, Telegram Mini App, взаимодействие с мастерами и салонами.',
    ],
  },
  {
    id: 'data-collected',
    title: '2. Какие данные мы собираем',
    content: [
      'При регистрации: имя, номер телефона, адрес электронной почты, Telegram ID.',
      'При использовании: IP-адрес, тип устройства, версия браузера, данные геолокации (с согласия), история записей и отзывов.',
      'При оплате: данные банковской карты обрабатываются платёжным провайдером (Т-Банк) и не хранятся на серверах Платформы.',
    ],
  },
  {
    id: 'purposes',
    title: '3. Цели обработки персональных данных',
    content: [
      'Исполнение договора — обеспечение записи к мастерам.',
      'Идентификация пользователя.',
      'Обработка платежей и возвратов.',
      'Отправка уведомлений: напоминания о записи, подтверждения.',
      'Улучшение качества сервиса.',
      'Обеспечение безопасности.',
      'Выполнение требований законодательства.',
    ],
  },
  {
    id: 'legal-basis',
    title: '4. Правовые основания обработки',
    content: [
      'Согласие субъекта (при регистрации).',
      'Исполнение договора (публичная оферта).',
      'Законные интересы оператора: безопасность, предотвращение мошенничества.',
      'Выполнение требований законодательства РФ (152-ФЗ, налоговое законодательство).',
    ],
  },
  {
    id: 'processing-methods',
    title: '5. Способы обработки',
    content: [
      'Автоматизированная обработка с использованием средств вычислительной техники.',
      'Неавтоматизированная обработка (в исключительных случаях).',
      'Обработка включает: сбор, запись, систематизацию, накопление, хранение, уточнение, извлечение, использование, передачу, обезличивание, блокирование, удаление, уничтожение.',
    ],
  },
  {
    id: 'retention',
    title: '6. Сроки хранения',
    content: [
      'Данные аккаунта: весь срок действия аккаунта + 30 дней после удаления.',
      'Данные записей: 3 года с момента оказания услуги.',
      'Платёжные данные: в соответствии с требованиями бухгалтерского и налогового законодательства.',
      'Данные аналитики: 1 год.',
      'Данные, обработка которых более не требуется, уничтожаются в течение 30 дней.',
    ],
  },
  {
    id: 'third-parties',
    title: '7. Передача данных третьим лицам',
    content: [
      'Платёжный провайдер (АО «Т-Банк») — для обработки платежей.',
      'Хостинг-провайдер — для хранения данных на территории РФ.',
      'Сервисы аналитики — в обезличенном виде.',
      'Мастера и салоны — имя и контактные данные клиента для оказания услуги.',
      'Государственные органы — по запросу в соответствии с законодательством РФ.',
      'Мы не продаём персональные данные третьим лицам.',
    ],
  },
  {
    id: 'cross-border',
    title: '8. Трансграничная передача данных',
    content: [
      'Персональные данные хранятся на серверах, расположенных на территории Российской Федерации.',
      'Трансграничная передача данных осуществляется только в страны, обеспечивающие адекватную защиту, и только при наличии согласия субъекта или в случаях, предусмотренных законодательством.',
    ],
  },
  {
    id: 'security',
    title: '9. Защита персональных данных',
    content: [
      'Шифрование данных при передаче (TLS/SSL).',
      'Разграничение доступа сотрудников.',
      'Регулярный аудит безопасности.',
      'Мониторинг подозрительной активности.',
      'Двухфакторная аутентификация.',
      'Защита от DDoS-атак.',
      'Резервное копирование.',
    ],
  },
  {
    id: 'rights',
    title: '10. Права субъекта персональных данных',
    content: [
      'Получить информацию об обработке ваших данных.',
      'Потребовать уточнения или удаления данных.',
      'Отозвать согласие на обработку (через настройки аккаунта или обращение в поддержку).',
      'Подать жалобу в Роскомнадзор.',
      'Для реализации прав напишите на hello@qleex.com или создайте обращение в разделе «Помощь».',
    ],
  },
  {
    id: 'cookies',
    title: '11. Cookie и аналитические технологии',
    content: [
      'Мы используем необходимые cookie (авторизация, безопасность), функциональные cookie (языковые настройки, предпочтения) и аналитические cookie (анонимная статистика использования).',
      'Вы можете управлять cookie в настройках браузера. Отключение необходимых cookie может ограничить функциональность сервиса.',
    ],
  },
  {
    id: 'changes',
    title: '12. Изменение политики',
    content: [
      'Мы можем обновлять настоящую Политику. О существенных изменениях мы уведомим через приложение или по email.',
      'Продолжение использования Платформы после публикации изменений означает ваше согласие с обновлённой Политикой. Предыдущие версии доступны по запросу.',
    ],
  },
]

function LinkIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block opacity-0 transition-opacity group-hover:opacity-100"
    >
      <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
    </svg>
  )
}

function TableOfContents({
  activeId,
  className,
}: {
  activeId: string
  className?: string
}) {
  return (
    <nav className={className}>
      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-text-muted">
        Содержание
      </p>
      <ul className="space-y-1.5">
        {SECTIONS.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className={`block text-sm leading-snug transition-colors ${
                activeId === section.id
                  ? 'font-medium text-foreground'
                  : 'text-text-secondary hover:text-foreground'
              }`}
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function PrivacyPage() {
  const [activeId, setActiveId] = useState(SECTIONS[0].id)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting)
        if (visible?.target.id) {
          setActiveId(visible.target.id)
        }
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 },
    )

    const headings = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      Boolean,
    ) as HTMLElement[]

    headings.forEach((el) => observer.observe(el))

    return () => observer.disconnect()
  }, [])

  return (
    <div className="relative min-h-screen text-foreground">
      {/* Full-page subtle background */}
      <div className="pointer-events-none fixed inset-0 -z-20" style={{ background: [
        'radial-gradient(ellipse 100% 70% at 30% 0%, rgba(var(--raw-violet-rgb), 0.06) 0%, transparent 60%)',
        'radial-gradient(ellipse 80% 50% at 70% 0%, rgba(var(--raw-gold-rgb), 0.03) 0%, transparent 50%)',
        'radial-gradient(ellipse 60% 40% at 50% 100%, rgba(var(--raw-violet-rgb), 0.03) 0%, transparent 50%)',
        'linear-gradient(180deg, var(--q-surface-tinted) 0%, var(--q-surface-base) 40%, var(--q-surface-base) 100%)',
      ].join(', ') }} />

      {/* Hero */}
      <section className="relative overflow-hidden pb-10 pt-24 sm:pb-14 sm:pt-32">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--raw-violet)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Политика конфиденциальности
              </h1>
              <p className="mt-1 text-sm text-text-muted">
                Последнее обновление: 10 апреля 2026
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile TOC */}
      <div className="mx-auto max-w-6xl px-5 pb-8 md:hidden sm:px-8">
        <div className="rounded-2xl border border-border-rest bg-white p-5">
          <TableOfContents activeId={activeId} />
        </div>
      </div>

      {/* 2-column layout */}
      <div className="mx-auto flex max-w-6xl gap-6 px-5 pb-20 sm:px-8 md:gap-10">
        {/* Desktop sidebar TOC */}
        <aside className="hidden w-52 shrink-0 md:block">
          <div className="sticky top-24">
            <TableOfContents activeId={activeId} />
          </div>
        </aside>

        {/* Content */}
        <main className="min-w-0 max-w-4xl flex-1">
          <div className="space-y-10">
            {SECTIONS.map((section) => (
              <section key={section.id} id={section.id}>
                <a
                  href={`#${section.id}`}
                  className="group mb-4 flex items-center gap-2"
                >
                  <h2 className="text-lg font-bold">{section.title}</h2>
                  <LinkIcon />
                </a>
                <div className="space-y-3">
                  {section.content.map((paragraph, i) => (
                    <p
                      key={i}
                      className="text-sm leading-relaxed text-text-secondary"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Operator contact block */}
          <div className="mt-14 rounded-2xl border border-border-rest bg-white p-6">
            <h3 className="text-lg font-bold">
              Оператор персональных данных
            </h3>
            <dl className="mt-4 space-y-2 text-sm leading-relaxed text-text-secondary">
              <div>
                <dt className="inline font-medium text-foreground">
                  Наименование:{' '}
                </dt>
                <dd className="inline">ИП [будет уточнено]</dd>
              </div>
              <div>
                <dt className="inline font-medium text-foreground">
                  Адрес:{' '}
                </dt>
                <dd className="inline">[будет уточнено]</dd>
              </div>
              <div>
                <dt className="inline font-medium text-foreground">
                  Email:{' '}
                </dt>
                <dd className="inline">
                  <a
                    href="mailto:hello@qleex.com"
                    className="text-primary hover:underline"
                  >
                    hello@qleex.com
                  </a>
                </dd>
              </div>
              <div>
                <dt className="inline font-medium text-foreground">
                  Ответственный за обработку ПД:{' '}
                </dt>
                <dd className="inline">[будет уточнено]</dd>
              </div>
            </dl>
          </div>
        </main>
      </div>
    </div>
  )
}

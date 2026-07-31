'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import { useLegalInfo } from '@/hooks/useLegalInfo'
import { ogrnLabel } from '@/lib/api/legal'
import { Card } from '@/components/ui/card'

function TermsOperatorBlock() {
  const info = useLegalInfo()
  const filled = !!(info?.entityName && info.entityInn)

  if (!filled) {
    return (
      <div
        role="note"
        className="mt-14 rounded-2xl border border-amber-300/40 bg-amber-50/40 p-6 dark:bg-amber-950/10"
      >
        <h3 className="text-xl font-bold text-foreground">Реквизиты Оператора</h3>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          Реквизиты Оператора временно недоступны — они публикуются в подвале
          сайта и загружаются с сервера. Контакт по любым вопросам:{' '}
          <a
            href="mailto:hello@qleex.com"
            className="text-primary hover:underline"
          >
            hello@qleex.com
          </a>
          .
        </p>
      </div>
    )
  }

  return (
    <Card variant="flat" padding="lg" className="mt-14">
      <h3 className="text-xl font-bold">Реквизиты Оператора</h3>
      <dl className="mt-4 space-y-2 text-sm leading-relaxed text-text-secondary">
        <div>
          <dt className="inline font-medium text-foreground">Наименование: </dt>
          <dd className="inline">{info.entityName}</dd>
        </div>
        {info.entityInn && (
          <div>
            <dt className="inline font-medium text-foreground">ИНН: </dt>
            <dd className="inline">{info.entityInn}</dd>
          </div>
        )}
        {info.entityOgrn && (
          <div>
            <dt className="inline font-medium text-foreground">
              {ogrnLabel(info.entityOgrn)}:{' '}
            </dt>
            <dd className="inline">{info.entityOgrn}</dd>
          </div>
        )}
        {info.entityRegistrar && (
          <div>
            <dt className="inline font-medium text-foreground">Зарегистрирован: </dt>
            <dd className="inline">{info.entityRegistrar}</dd>
          </div>
        )}
        {info.entityAddress && (
          <div>
            <dt className="inline font-medium text-foreground">Адрес: </dt>
            <dd className="inline">{info.entityAddress}</dd>
          </div>
        )}
        <div>
          <dt className="inline font-medium text-foreground">Email: </dt>
          <dd className="inline">
            <a
              href={`mailto:${info.supportEmail || 'hello@qleex.com'}`}
              className="text-primary hover:underline"
            >
              {info.supportEmail || 'hello@qleex.com'}
            </a>
          </dd>
        </div>
      </dl>
    </Card>
  )
}

interface ContentItem {
  text: string
  link?: { href: string; label: string }
  /** Hidden in Offline Settlement Mode. */
  requiresPayments?: boolean
}

interface Section {
  id: string
  /** Heading without leading number — rendered index derived from filtered position. */
  heading: string
  content: ContentItem[]
  /** Hide the whole section in Offline Settlement Mode. */
  requiresPayments?: boolean
}

const SECTIONS: Section[] = [
  {
    id: 'general',
    heading: 'Общие положения',
    content: [
      { text: '1.1. Настоящий документ является публичной офертой (далее — Оферта) в соответствии со статьями 435 и 437 Гражданского кодекса Российской Федерации.' },
      { text: '1.2. Платформа Qleex (qleex.com, далее — Платформа) предоставляет сервис онлайн-записи к бьюти-мастерам и в салоны красоты.' },
      { text: '1.3. Оферта адресована любому дееспособному физическому лицу (далее — Пользователь), желающему воспользоваться услугами Платформы.' },
      { text: '1.4. Оператор Платформы — индивидуальный предприниматель. Сведения о нём (фамилия, имя, отчество, ИНН, сведения о государственной регистрации — ОГРНИП, наименование зарегистрировавшего органа) опубликованы в подвале сайта и в разделе «Реквизиты оператора» в конце настоящей Оферты. Раскрытие производится в объёме, достаточном для идентификации Оператора (149-ФЗ ст.10 ч.2), и в объёме, установленном для исполнителя — индивидуального предпринимателя (ЗоЗПП ст.9 п.1 абз.2). Запись об Операторе в ЕГРИП проверяется по ОГРНИП через сервис «Прозрачный бизнес» ФНС России.' },
    ],
  },
  {
    id: 'definitions',
    heading: 'Термины и определения',
    content: [
      { text: '2.1. Платформа — программный комплекс Qleex (веб-сайт, мобильное приложение, Telegram Mini App), обеспечивающий онлайн-запись на бьюти-услуги.' },
      { text: '2.2. Клиент — Пользователь, осуществляющий запись на Услуги через Платформу.' },
      { text: '2.3. Мастер — физическое лицо или индивидуальный предприниматель, оказывающий бьюти-услуги и зарегистрированный на Платформе.' },
      { text: '2.4. Услуга — бьюти-услуга, оказываемая Мастером Клиенту (стрижка, маникюр, окрашивание и т. д.).' },
      { text: '2.5. Запись — бронирование Клиентом определённой Услуги у Мастера на конкретную дату и время.' },
      { text: '2.6. Депозит — предоплата части стоимости Услуги, вносимая Клиентом при создании Записи.', requiresPayments: true },
      { text: '2.7. Чаевые — добровольное денежное вознаграждение, оставляемое Клиентом Мастеру через Платформу.', requiresPayments: true },
      { text: '2.8. Салон — юридическое лицо или ИП, объединяющий нескольких Мастеров и управляющий их расписанием через Платформу.' },
      { text: '2.9. Подарочный сертификат — электронный документ с фиксированным номиналом, приобретаемый через Платформу для оплаты Услуг.', requiresPayments: true },
      { text: '2.10. Пакет услуг — набор из нескольких Услуг, приобретаемый Клиентом по специальной цене.', requiresPayments: true },
      { text: '2.11. Промокод — буквенно-цифровой код, предоставляющий скидку на Услуги при оплате через Платформу.', requiresPayments: true },
    ],
  },
  {
    id: 'subject',
    heading: 'Предмет оферты',
    content: [
      { text: '3.1. Платформа предоставляет Клиентам возможность записаться на Услуги к Мастерам через веб-сайт, мобильное приложение или Telegram Mini App.' },
      { text: '3.2. Платформа НЕ является исполнителем Услуг. Мастер самостоятельно оказывает Услуги Клиенту и несёт за них полную ответственность.' },
      { text: '3.3. Платформа выступает в роли информационного посредника и агрегатора, обеспечивая технологическую инфраструктуру для взаимодействия Клиентов и Мастеров.' },
    ],
  },
  {
    id: 'acceptance',
    heading: 'Порядок акцепта',
    content: [
      { text: '4.1. Акцептом настоящей Оферты считается совершение Пользователем любого из следующих действий: регистрация на Платформе, создание Записи, оплата Услуги.' },
      { text: '4.2. Использование Платформы означает полное и безоговорочное согласие Пользователя с условиями настоящей Оферты.' },
      { text: '4.3. Акцепт Оферты равнозначен заключению договора на условиях, изложенных в настоящем документе (п. 3 ст. 438 ГК РФ).' },
    ],
  },
  {
    id: 'booking',
    heading: 'Порядок записи на услуги',
    content: [
      { text: '5.1. Клиент выбирает Мастера, Услугу, дату и время из доступных слотов.' },
      { text: '5.2. Запись подтверждается Мастером в течение установленного срока. Некоторые Мастера могут включить автоматическое подтверждение при наличии свободного слота — соответствующая настройка указывается в карточке Мастера.' },
      { text: '5.3. Мастер вправе отклонить Запись без объяснения причин.' },
      { text: '5.4. Платформа не гарантирует доступность конкретного времени или Мастера. Информация о свободных слотах предоставляется в реальном времени и может измениться.' },
    ],
  },
  {
    id: 'payment',
    heading: 'Цены и порядок оплаты',
    requiresPayments: true,
    content: [
      { text: '6.1. Цены на Услуги устанавливаются Мастерами самостоятельно и указываются на Платформе в российских рублях.' },
      { text: '6.2. Оплата осуществляется одним из способов: депозит (процент от стоимости Услуги) с доплатой наличными Мастеру, либо полная оплата банковской картой.' },
      { text: '6.3. Депозит списывается с карты Клиента в момент создания Записи. Оставшаяся часть стоимости Услуги оплачивается наличными непосредственно Мастеру (при выборе способа «Депозит + наличные»).' },
      { text: '6.4. Чаевые являются добровольными и составляют от 50 до 10 000 ₽. Чаевые могут быть оставлены в течение 30 дней после оказания Услуги.' },
      { text: '6.5. Платёжный провайдер: АО «Т-Банк» (лицензия Банка России). Данные банковских карт обрабатываются платёжным провайдером и не хранятся на серверах Платформы.' },
      { text: '6.6. Платформа взимает сервисный сбор (комиссию) с Мастера за использование сервиса. Размер сбора определяется тарифным планом Мастера.' },
    ],
  },
  {
    id: 'cancellation',
    heading: 'Отмена и перенос записи',
    requiresPayments: true,
    content: [
      { text: '7.1. Клиент может отменить Запись бесплатно до наступления окна отмены, установленного Мастером.' },
      { text: '7.2. При поздней отмене (в пределах окна отмены) депозит удерживается в качестве компенсации Мастеру.' },
      { text: '7.3. Перенос Записи доступен до 2 раз. При переносе автоматически проверяется наличие свободного слота у Мастера.' },
      { text: '7.4. Мастер может отменить Запись — в этом случае депозит возвращается Клиенту в полном объёме.' },
    ],
  },
  {
    id: 'refunds',
    heading: 'Возврат денежных средств',
    requiresPayments: true,
    content: [
      { text: '8.1. При отмене Мастером: полный возврат в течение 1–3 рабочих дней.' },
      { text: '8.2. При своевременной отмене Клиентом (до наступления окна отмены): полный возврат.' },
      { text: '8.3. При поздней отмене Клиентом: возврат за вычетом суммы депозита.' },
      { text: '8.4. Возврат осуществляется на ту же банковскую карту, с которой была произведена оплата.' },
      { text: '8.5. Чаевые не подлежат возврату после списания.' },
    ],
  },
  {
    id: 'platform-rights',
    heading: 'Права и обязанности Платформы',
    content: [
      { text: '9.1. Платформа обязуется обеспечивать работоспособность сервиса 24/7 с допустимым временем простоя для планового обслуживания и обновлений.' },
      { text: '9.2. Платформа обязуется зарегистрировать обращение Пользователя в течение 1 (одного) рабочего дня. Срок рассмотрения обращения по существу — в соответствии с политикой досудебного урегулирования (см. раздел 15 и /legal/dispute-procedure).' },
      { text: '9.3. Платформа обязуется обеспечивать безопасность персональных данных Пользователей.' },
      { text: '9.4. Платформа не вмешивается в отношения между Клиентом и Мастером, за исключением случаев нарушения настоящей Оферты.' },
      { text: '9.5. Платформа вправе приостановить или заблокировать аккаунт Пользователя при нарушении условий настоящей Оферты, злоупотреблении сервисом или мошеннических действиях.' },
    ],
  },
  {
    id: 'client-rights',
    heading: 'Права и обязанности Клиента',
    content: [
      { text: '10.1. Клиент обязан предоставлять достоверные данные при регистрации и использовании Платформы.' },
      { text: '10.2. Клиент обязан являться в назначенное время на Запись.' },
      { text: '10.3. Клиент обязан оплачивать Услуги в соответствии с выбранным способом оплаты.', requiresPayments: true },
      { text: '10.4. Клиент обязан соблюдать правила отмены и переноса Записей.' },
      { text: '10.5. Клиент обязан не злоупотреблять системой записи (множественные неявки, фиктивные записи).' },
      { text: '10.6. Клиент вправе оставлять отзывы о Мастерах и Услугах, соблюдая нормы законодательства и деловой этики.' },
    ],
  },
  {
    id: 'master-rights',
    heading: 'Права и обязанности Мастера',
    content: [
      { text: '11.1. Мастер обязан поддерживать актуальное расписание на Платформе.' },
      { text: '11.2. Мастер обязан оказывать Услуги надлежащего качества в соответствии с описанием на Платформе.' },
      { text: '11.3. Мастер обязан подтверждать или отклонять Записи своевременно.' },
      { text: '11.4. Мастер обязан оплачивать сервисный сбор (комиссию) Платформе в соответствии с выбранным тарифным планом.', requiresPayments: true },
      { text: '11.5. Платформа проводит проверку (модерацию) профиля Мастера перед его публикацией в каталоге и вправе по своему усмотрению отклонить профиль (с возможностью повторной отправки после устранения замечаний) либо отказать в публикации и заблокировать профиль без возможности восстановления при нарушении правил Платформы, требований законодательства, размещении недостоверных, чужих или недопустимых материалов, а также при подозрении на мошеннические действия.' },
    ],
  },
  {
    id: 'liability',
    heading: 'Ответственность сторон',
    content: [
      { text: '12.1. Платформа не несёт ответственности за качество Услуг, оказываемых Мастером.' },
      { text: '12.2. Платформа не является стороной правоотношений между Клиентом и Мастером по оказанию Услуг.' },
      { text: '12.3. Мастер несёт полную ответственность за качество, безопасность и соответствие описанию оказываемых Услуг.' },
      { text: '12.4. Клиент несёт ответственность за своевременную явку на Запись и оплату Услуг.' },
      { text: '12.5. Максимальная ответственность Платформы перед Пользователем ограничена суммой сервисного сбора, уплаченного за соответствующую Услугу.', requiresPayments: true },
    ],
  },
  {
    id: 'personal-data',
    heading: 'Персональные данные',
    content: [
      {
        text: '13.1. Обработка персональных данных Пользователей осуществляется в соответствии с ',
        link: { href: '/privacy', label: 'Политикой конфиденциальности' },
      },
      {
        text: '13.2. Согласие на обработку персональных данных оформляется отдельным документом — ',
        link: { href: '/legal/pd-consent', label: 'Согласием на обработку ПДн' },
      },
      { text: '13.3. Настоящая Оферта НЕ является согласием на обработку персональных данных в значении статьи 9 Федерального закона № 152-ФЗ. Согласие даётся отдельным явным действием — отметкой соответствующего чекбокса при регистрации (в редакции Федерального закона № 266-ФЗ от 2025 года, разделяющего согласие как самостоятельный документ).' },
      { text: '13.4. Маркетинговые рассылки требуют отдельного согласия (Федеральный закон № 38-ФЗ «О рекламе» ст.18). Отзыв согласия — через настройки уведомлений или одним кликом по ссылке в любом маркетинговом сообщении.' },
    ],
  },
  {
    id: 'intellectual-property',
    heading: 'Интеллектуальная собственность',
    content: [
      { text: '14.1. Все элементы Платформы (дизайн, программный код, контент, логотипы, товарные знаки) являются объектами интеллектуальной собственности оператора Платформы.' },
      { text: '14.2. Использование элементов Платформы без письменного разрешения оператора запрещено.' },
      { text: '14.3. Отзывы, фотографии и иной контент, размещённый Пользователями на Платформе, могут использоваться Платформой для улучшения сервиса, в маркетинговых и аналитических целях.' },
    ],
  },
  {
    id: 'disputes',
    heading: 'Порядок разрешения споров',
    content: [
      { text: '15.1. Все споры и разногласия разрешаются в досудебном порядке. Подробный порядок, каналы и сроки рассмотрения обращений описаны в политике досудебного урегулирования.' },
      {
        text: '15.2. Подача обращения — через раздел «Помощь» на Платформе либо на hello@qleex.com. Полный порядок — в ',
        link: { href: '/legal/dispute-procedure', label: 'политике досудебного урегулирования' },
      },
      { text: '15.3. Срок регистрации обращения — 1 рабочий день. Срок рассмотрения по существу — до 15 рабочих дней с возможным однократным продлением до 30 рабочих дней при сложных спорах с обязательным письменным уведомлением заявителя (Федеральный закон № 289-ФЗ ст.13 — вступает в силу с 1 октября 2026 г.).' },
      { text: '15.4. Если потребитель является истцом по требованиям, связанным с защитой прав потребителя, он вправе обратиться в суд по месту своего жительства; госпошлина не взимается при цене иска до 1 000 000 рублей (статья 17 Закона о защите прав потребителей + статья 333.36 НК РФ).' },
    ],
  },
  {
    id: 'final',
    heading: 'Заключительные положения',
    content: [
      { text: '16.1. Настоящая Оферта вступает в силу с момента её публикации на Платформе и действует бессрочно.' },
      { text: '16.2. Оператор Платформы вправе в одностороннем порядке изменять условия настоящей Оферты с уведомлением Пользователей не менее чем за 14 (четырнадцать) календарных дней до вступления изменений в силу. Уведомление направляется через приложение и/или по адресу электронной почты Пользователя.' },
      { text: '16.3. Изменения, существенно влияющие на права и обязанности Пользователя (стоимость услуг, порядок возврата, объём собираемых ПДн), вступают в силу не ранее 30 календарных дней с момента уведомления. До этого момента Пользователь вправе отказаться от исполнения настоящей Оферты без штрафных санкций.' },
      { text: '16.4. Продолжение использования Платформы после вступления изменений в силу означает согласие Пользователя с обновлёнными условиями.' },
      { text: '16.5. Действующие реквизиты Оператора публикуются в подвале сайта и отображаются в блоке «Реквизиты оператора» ниже. При изменении сведений об Операторе они обновляются на сайте без изменения версии настоящей Оферты — идентификационные данные не являются условием договора.' },
    ],
  },
]

/**
 * Filter sections + their content items against the Offline Settlement Mode
 * visibility flag. Sections flagged `requiresPayments` disappear entirely;
 * within visible sections, individual items flagged `requiresPayments` are
 * stripped out. Section numbering is rendered from the filtered index so
 * there are no numbering gaps when sections are hidden.
 */
function getVisibleSections(): Section[] {
  const paymentsOn = showPaymentProcessingUi()
  return SECTIONS
    .filter(s => paymentsOn || !s.requiresPayments)
    .map(s => ({
      ...s,
      content: s.content.filter(item => paymentsOn || !item.requiresPayments),
    }))
}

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
  sections,
  activeId,
  className,
}: {
  sections: Section[]
  activeId: string
  className?: string
}) {
  return (
    <nav className={className}>
      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-text-muted">
        Содержание
      </p>
      <ul className="space-y-1.5">
        {sections.map((section, i) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className={`block text-sm leading-snug transition-colors ${
                activeId === section.id
                  ? 'font-medium text-foreground'
                  : 'text-text-secondary hover:text-foreground'
              }`}
            >
              {i + 1}. {section.heading}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function ContentParagraph({ item }: { item: ContentItem }) {
  return (
    <p className="text-sm leading-relaxed text-text-secondary">
      {item.text}
      {item.link && (
        <>
          <Link href={item.link.href} className="text-primary hover:underline">
            {item.link.label}
          </Link>
          .
        </>
      )}
    </p>
  )
}

export function TermsPage() {
  const sections = getVisibleSections()
  // Wave 11a — getVisibleSections always returns at least one section.
  const [activeId, setActiveId] = useState(sections[0]!.id)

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

    const headings = sections.map((s) => document.getElementById(s.id)).filter(
      Boolean,
    ) as HTMLElement[]

    headings.forEach((el) => observer.observe(el))

    return () => observer.disconnect()
  }, [sections])

  return (
    <div className="relative min-h-dvh text-foreground">
      {/* Full-page subtle background */}
      <div className="pointer-events-none fixed inset-0 -z-20" style={{ background: [
        'radial-gradient(ellipse 100% 70% at 30% 0%, rgba(var(--q-primary-rgb), 0.06) 0%, transparent 60%)',
        'radial-gradient(ellipse 80% 50% at 70% 0%, rgba(var(--q-accent-rgb), 0.03) 0%, transparent 50%)',
        'radial-gradient(ellipse 60% 40% at 50% 100%, rgba(var(--q-primary-rgb), 0.03) 0%, transparent 50%)',
        'linear-gradient(180deg, var(--q-surface-tinted) 0%, var(--q-surface-base) 40%, var(--q-surface-base) 100%)',
      ].join(', ') }} />

      {/* Hero */}
      <section className="relative overflow-hidden pb-10 pt-24 sm:pb-14 sm:pt-32">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[rgba(var(--q-accent-rgb),0.12)] to-[rgba(var(--q-accent-rgb),0.04)]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--q-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Публичная оферта
              </h1>
              <p className="mt-1 text-sm text-text-muted">
                Последнее обновление: 10 мая 2026
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile TOC */}
      <div className="mx-auto max-w-6xl px-5 pb-8 md:hidden sm:px-8">
        <Card variant="flat" padding="md">
          <TableOfContents sections={sections} activeId={activeId} />
        </Card>
      </div>

      {/* 2-column layout */}
      <div className="mx-auto flex max-w-6xl gap-6 px-5 pb-20 sm:px-8 md:gap-10">
        {/* Desktop sidebar TOC */}
        <aside className="hidden w-52 shrink-0 md:block">
          <div className="sticky top-24">
            <TableOfContents sections={sections} activeId={activeId} />
          </div>
        </aside>

        {/* Content */}
        <main className="min-w-0 max-w-4xl flex-1">
          <div className="space-y-10">
            {sections.map((section, i) => (
              <section key={section.id} id={section.id}>
                <a
                  href={`#${section.id}`}
                  className="group mb-4 flex items-center gap-2"
                >
                  <h2 className="text-xl font-bold">{i + 1}. {section.heading}</h2>
                  <LinkIcon />
                </a>
                <div className="space-y-3">
                  {section.content.map((item, j) => (
                    <ContentParagraph key={j} item={item} />
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Блок реквизитов. Источник — те же app.legal.* свойства, что и в подвале
              сайта, и в подвале писем: приходят через /api/v1/public/config
              (не /actuator/info — тот закрыт nginx наружу, см. lib/api/legal.ts). */}
          <TermsOperatorBlock />
        </main>
      </div>
    </div>
  )
}

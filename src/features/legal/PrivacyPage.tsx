'use client'

import { useEffect, useState } from 'react'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import { useLegalInfo } from '@/hooks/useLegalInfo'
import { Card } from '@/components/ui/card'

interface ContentItem {
  text: string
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
      { text: 'Оператором персональных данных (далее — Оператор) является индивидуальный предприниматель, сведения о котором (фамилия, имя, отчество, ИНН, ОГРНИП) опубликованы в подвале сайта (149-ФЗ ст.10 ч.2). Индивидуальный предприниматель признаётся оператором персональных данных наравне с юридическим лицом (152-ФЗ ст.3 п.2).' },
      { text: 'Настоящая Политика разработана в соответствии с 152-ФЗ «О персональных данных» (в редакции через Федеральный закон 266-ФЗ от 2025 года, разделяющий согласие на обработку ПДн как отдельный документ — см. /legal/pd-consent), 149-ФЗ «Об информации» и иными нормативными актами РФ.' },
      { text: 'Политика распространяется на все сервисы Платформы Qleex: веб-сайт qleex.com, мобильное приложение, Telegram Mini App, взаимодействие с мастерами и салонами.' },
    ],
  },
  {
    id: 'subjects',
    heading: 'Категории субъектов персональных данных',
    content: [
      { text: 'Клиенты — физические лица старше 18 лет, использующие Платформу для записи к мастерам.' },
      { text: 'Мастера и работники салонов — физические лица в статусе самозанятого (НПД), индивидуального предпринимателя или работники юридического лица, оказывающие услуги через Платформу.' },
      { text: 'Представители салонов — лица, принимающие записи от имени организации.' },
      { text: 'Сотрудники поддержки и технического персонала Оператора — обработка их ПДн регулируется отдельной кадровой политикой и в настоящую Политику не входит.' },
      { text: 'Несовершеннолетние не регистрируются на Платформе — при попытке регистрации применяется блокирующее возрастное подтверждение 18+ (см. /legal/pd-consent §8).' },
    ],
  },
  {
    id: 'data-collected',
    heading: 'Категории персональных данных',
    content: [
      { text: 'При регистрации: имя, номер телефона, адрес электронной почты, идентификатор Telegram (если использован для авторизации), пол и дата рождения (опционально).' },
      { text: 'При использовании: IP-адрес, тип устройства, версия браузера, данные о действиях в Платформе, история записей и отзывов.' },
      { text: 'Определение города по IP-адресу: для подбора каталога мастеров вашего региона Оператор использует локальную базу соответствия IP→город, обновляемую периодически из открытых источников. Сам IP-адрес не сохраняется: для технического кеша на 24 часа применяется криптографический отпечаток с серверным секретом, по которому исходный IP восстановить невозможно. Сменить город можно вручную через переключатель в шапке сайта в любое время.' },
      { text: 'Геолокация устройства (через геолокационный API браузера) — обрабатывается только при явном согласии пользователя в браузерном диалоге; согласие можно отозвать в настройках браузера и Платформы.' },
      { text: 'Специальные категории ПДн (раса, политические взгляды, состояние здоровья, биометрические данные) Оператор НЕ собирает (152-ФЗ ст.10). Услуги, требующие медицинской лицензии, оказываются мастером в его правовом поле без участия Платформы.' },
      { text: 'При оплате: реквизиты банковской карты обрабатываются платёжным провайдером и на серверах Платформы не сохраняются — Платформа получает только токен карты.', requiresPayments: true },
    ],
  },
  {
    id: 'purposes',
    heading: 'Цели обработки персональных данных',
    content: [
      { text: 'Исполнение договора — обеспечение записи к мастерам, идентификация сторон сделки.' },
      { text: 'Обработка платежей, возвратов и связанной фискальной отчётности.', requiresPayments: true },
      { text: 'Отправка сервисных уведомлений: напоминания о записи, подтверждения, отмены.' },
      { text: 'Маркетинговые рассылки — только при отдельном явном согласии (38-ФЗ ст.18). Отзыв согласия — одним кликом по ссылке отписки в любом маркетинговом сообщении или через настройки уведомлений в личном кабинете в любое время; обработка маркетинговых рассылок прекращается немедленно после отзыва.' },
      { text: 'Аналитика и улучшение качества сервиса — на основе обезличенных данных.' },
      { text: 'Обеспечение безопасности, предотвращение мошенничества и злоупотреблений.' },
      { text: 'Выполнение требований законодательства РФ.' },
    ],
  },
  {
    id: 'legal-basis',
    heading: 'Правовые основания обработки',
    content: [
      { text: '152-ФЗ ст.6 ч.1 п.1 — согласие субъекта (при регистрации, через отдельный документ — см. /legal/pd-consent).' },
      { text: '152-ФЗ ст.6 ч.1 п.5 — обработка для исполнения договора, стороной или выгодоприобретателем которого является субъект ПДн.' },
      { text: '152-ФЗ ст.6 ч.1 п.7 — обработка для законных интересов Оператора (безопасность, предотвращение мошенничества) при условии непревышения интересов и прав субъекта.' },
      { text: '152-ФЗ ст.6 ч.1 п.2 — обработка для исполнения требований законодательства РФ (НК РФ, 402-ФЗ, 422-ФЗ).' },
    ],
  },
  {
    id: 'processing-methods',
    heading: 'Способы обработки',
    content: [
      { text: 'Автоматизированная обработка серверной инфраструктурой и приложениями Платформы.' },
      { text: 'Смешанная обработка — отдельные операции (рассмотрение обращений, ручная модерация контента) выполняются сотрудниками с применением программных средств.' },
      { text: 'Неавтоматизированная обработка применяется в исключительных случаях (бумажные обращения через регистратуру). На дату публикации Политики Оператор не принимает ПДн в неавтоматизированной форме.' },
    ],
  },
  {
    id: 'actions',
    heading: 'Перечень действий с персональными данными',
    content: [
      { text: 'Сбор, запись, систематизация, накопление, хранение, уточнение (обновление, изменение), извлечение, использование, передача (предоставление, доступ — только в рамках раздела «Передача третьим лицам»), обезличивание, блокирование, удаление, уничтожение.' },
    ],
  },
  {
    id: 'retention',
    heading: 'Сроки хранения',
    content: [
      { text: 'Данные аккаунта — весь срок действия аккаунта + 30 дней после удаления (период восстановления по запросу субъекта).' },
      { text: 'Данные о записях, оплатах и связанных операциях — 5 лет с даты совершения операции (НК РФ ст.23 ч.1 п.8 + 402-ФЗ ст.29 — первичные учётные документы).' },
      { text: 'Audit log действий с ПДн — 3 года (ПП-1119 п.13).' },
      { text: 'Данные обращений в поддержку — 3 года с даты закрытия обращения (общий срок исковой давности, ГК ст.196).' },
      { text: 'Данные аналитики, обезличенные — 13 месяцев (152-ФЗ ст.5 ч.5, минимизация).' },
      { text: 'IP-кеш — 24 часа (хеш HMAC; исходный IP не сохраняется).' },
      { text: 'Сведения, обработка которых прекращена и для которых истёк срок хранения, уничтожаются в течение 30 дней с фиксацией в Журнале уничтожения ПДн.' },
    ],
  },
  {
    id: 'third-parties',
    heading: 'Передача данных третьим лицам',
    content: [
      { text: 'Платформа передаёт ПДн ограниченному перечню обработчиков на основании поручений (152-ФЗ ст.6 ч.3). Каждый обработчик действует исключительно по инструкции Оператора и в пределах указанной цели:' },
      { text: 'Платёжный провайдер — АО «Тинькофф Банк» / АО «Т-Банк» (ИНН 7710140679) — для обработки платежей, возвратов и формирования фискального чека (54-ФЗ). Передаются: ФИО плательщика (опц.), маскированный PAN/токен карты, сумма, состав чека.', requiresPayments: true },
      { text: 'Хостинг-провайдер — ООО «Яндекс.Облако» (ИНН 7704458262) — серверная инфраструктура на территории РФ (152-ФЗ ст.18 ч.5).' },
      { text: 'SMS-агрегатор — ООО «Центр Мобильных Технологий» / smsc.ru (или альтернативный РФ-резидент в рамках того же поручения) — отправка одноразовых паролей и сервисных уведомлений. Передаются: номер телефона, текст сообщения.' },
      { text: 'E-mail-провайдер — Yandex Cloud Postbox (тот же оператор инфраструктуры) — транзакционная почта. Передаются: e-mail получателя, ФИО, тело письма.' },
      { text: 'Telegram Bot — на базе сервиса Telegram Messenger. Передаются: chat_id, тело сообщения. Согласие на использование Telegram даётся пользователем при привязке аккаунта.' },
      { text: 'Мастера и салоны — имя и контактный телефон клиента передаются для оказания услуги после отдельного явного согласия клиента в момент бронирования (152-ФЗ ст.6 ч.1 п.5). Каждый Мастер становится самостоятельным оператором ПДн в значении 152-ФЗ ст.3 п.2.' },
      { text: 'Сервисы аналитики — Яндекс Метрика на серверах в РФ; передаётся только обезличенный пользовательский трафик.' },
      { text: 'Государственные органы — по обоснованному запросу в соответствии с законодательством РФ.' },
      { text: 'Актуальный перечень обработчиков с указанием ИНН и адресов также предоставляется субъекту ПДн по письменному запросу на hello@qleex.com (152-ФЗ ст.18.1 ч.2 п.10). Платформа НЕ продаёт персональные данные третьим лицам.' },
    ],
  },
  {
    id: 'cross-border',
    heading: 'Трансграничная передача данных',
    content: [
      { text: 'Персональные данные хранятся и обрабатываются исключительно на территории Российской Федерации (152-ФЗ ст.18 ч.5). Трансграничная передача ПДн Оператором НЕ осуществляется.' },
      { text: 'Если Оператор примет решение о начале трансграничной передачи, об этом будет подано уведомление в Роскомнадзор до начала такой передачи (152-ФЗ ст.12 ч.3) и опубликовано обновление настоящей Политики.' },
    ],
  },
  {
    id: 'security',
    heading: 'Меры по защите персональных данных',
    content: [
      { text: 'Организационные: назначен ответственный за обработку ПДн (152-ФЗ ст.22.1), утверждены Политика ИБ и Положение об обработке ПДн, проводится обучение сотрудников.' },
      { text: 'Технические: шифрование канала передачи (TLS), разграничение прав доступа, многофакторная аутентификация для административных функций, аудит-логирование действий с ПДн с защитой от подмены, мониторинг подозрительной активности, защита от DDoS, регулярное резервное копирование.' },
      { text: 'Контрольные: уровень защищённости определён в соответствии с ПП-1119; модель угроз и применённые меры защиты соответствуют требованиям приказов ФСТЭК России № 17 и № 21.' },
      { text: 'В случае инцидента безопасности (утечка, неправомерный доступ) уведомление подаётся в Роскомнадзор в течение 24 часов с момента выявления — через портал https://pd.rkn.gov.ru/incidents/ (152-ФЗ ст.21 ч.3.1) — и в течение 72 часов с момента инцидента направляется результат расследования. Для оперативной связи по вопросам инцидентов: incident@qleex.com (по дате публикации Политики все обращения по инцидентам направляются на hello@qleex.com до выделения отдельного канала).' },
    ],
  },
  {
    id: 'rights',
    heading: 'Права субъекта персональных данных (152-ФЗ ст.14, ст.17)',
    content: [
      { text: 'Получать информацию об обработке ваших ПДн (ст.14 ч.7) — в том числе подтверждение факта обработки, перечень обрабатываемых данных, источник, цели и сроки.' },
      { text: 'Требовать уточнения, блокирования или уничтожения ПДн в случае их неточности, неполноты, устаревания, незаконного получения или неактуальности (ст.14 ч.1).' },
      { text: 'Отозвать согласие на обработку ПДн (ст.9 ч.2) — через настройки аккаунта или письменное обращение; обработка прекращается, кроме случаев, предусмотренных законом.' },
      { text: 'Возражать против решений, принятых на основании исключительно автоматизированной обработки (ст.16).' },
      { text: 'Обжаловать действия или бездействие Оператора в Роскомнадзоре (ст.17 ч.1) — либо в судебном порядке.' },
      { text: 'Требовать возмещения причинённых убытков и компенсации морального вреда (ст.17 ч.2).' },
      { text: 'Для реализации прав направьте обращение на hello@qleex.com или создайте обращение в разделе «Помощь». Срок ответа Оператора — 30 дней (152-ФЗ ст.20).' },
    ],
  },
  {
    id: 'cookies',
    heading: 'Cookie и аналогичные технологии',
    content: [
      { text: 'Платформа использует cookie и аналогичные технологии (localStorage, sessionStorage). Подробное описание категорий, целей и сроков хранения — в /legal/cookies.' },
      { text: 'Cookie, обеспечивающие работу сервиса (авторизация, CSRF-защита, выбранный город), обрабатываются на основании 152-ФЗ ст.6 ч.1 п.5 (исполнение договора). Аналитические и маркетинговые cookie обрабатываются только при явном согласии пользователя.' },
    ],
  },
  {
    id: 'responsible-officer',
    heading: 'Ответственный за обработку персональных данных',
    content: [
      { text: 'Оператор является индивидуальным предпринимателем, поэтому обязанность назначать отдельное лицо, ответственное за организацию обработки персональных данных, к нему не применяется — она установлена 152-ФЗ ст.22.1 для операторов-юридических лиц. Функции ответственного исполняет сам индивидуальный предприниматель, сведения о котором опубликованы в подвале сайта.' },
      { text: 'Контакт для любых вопросов и требований по обработке персональных данных, включая отзыв согласия и запрос на удаление данных: privacy@qleex.com.' },
    ],
  },
  {
    id: 'changes',
    heading: 'Изменение Политики',
    content: [
      { text: 'Оператор вправе вносить изменения в настоящую Политику. О существенных изменениях пользователи уведомляются не позднее чем за 30 дней до их вступления в силу — через приложение, по email и через публикацию новой версии на этой странице.' },
      { text: 'Если изменения затрагивают объём собираемых данных или основания обработки, требующие согласия — пользователю предлагается принять обновлённое согласие через специальный экран при следующем входе.' },
      { text: 'Предыдущие версии Политики предоставляются субъекту ПДн по запросу.' },
    ],
  },
]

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

function PrivacyOperatorBlock() {
  const info = useLegalInfo()
  const filled = !!(info?.entityName && info.entityInn)

  if (!filled) {
    return (
      <div
        role="note"
        className="mt-14 rounded-2xl border border-amber-300/40 bg-amber-50/40 p-6 dark:bg-amber-950/10"
      >
        <h3 className="text-xl font-bold text-foreground">
          Оператор персональных данных
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          Сведения об Операторе (фамилия, имя, отчество индивидуального
          предпринимателя, ИНН, ОГРНИП) публикуются в подвале сайта и
          загружаются с сервера. Если блок пуст — данные временно недоступны;
          запросить их можно по адресу ниже.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          Контакт по вопросам обработки персональных данных:{' '}
          <a
            href="mailto:hello@qleex.com"
            className="text-primary hover:underline"
          >
            hello@qleex.com
          </a>
        </p>
      </div>
    )
  }

  return (
    <Card variant="flat" padding="lg" className="mt-14">
      <h3 className="text-xl font-bold">Оператор персональных данных</h3>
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
            <dt className="inline font-medium text-foreground">ОГРН: </dt>
            <dd className="inline">{info.entityOgrn}</dd>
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

function TableOfContents({
  sections,
  activeId,
  className,
}: {
  sections: Section[]
  activeId: string
  className?: string
}) {
  // 2026-05-24 UX fix: click on a TOC item must NOT change the URL hash.
  // The previous `<a href="#...">` left `?#section-id` in the address bar
  // (and in browser history), which makes copy-link surface noisy and
  // breaks the back-button intuition for users expecting "I just clicked
  // a sidebar nav, not bookmarked an anchor". Switched to <button> with
  // scrollIntoView; ARIA semantics preserved via the wrapping <nav>.
  function handleNavigate(id: string) {
    const target = document.getElementById(id)
    if (!target) return
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <nav className={className} aria-label="Содержание">
      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-text-muted">
        Содержание
      </p>
      <ul className="space-y-1.5">
        {sections.map((section, i) => (
          <li key={section.id}>
            <button
              type="button"
              onClick={() => handleNavigate(section.id)}
              aria-current={activeId === section.id ? 'true' : undefined}
              className={`block w-full text-left text-sm leading-snug transition-colors ${
                activeId === section.id
                  ? 'font-medium text-foreground'
                  : 'text-text-secondary hover:text-foreground'
              }`}
            >
              {i + 1}. {section.heading}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function PrivacyPage() {
  const sections = getVisibleSections()
  // Wave 11a — getVisibleSections returns a non-empty list (legal sections
  // are statically declared upstream); index 0 is always defined.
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--q-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Политика конфиденциальности
              </h1>
              <p className="mt-1 text-sm text-text-muted">
                Последнее обновление: 8 мая 2026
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
        {/* Desktop sidebar TOC — sticky so it stays in view while the main
            content scrolls, AND independently scrollable when the TOC list
            is taller than the viewport. 2026-05-24 UX:
              - w-64 (256px) so long items like "Категории субъектов
                персональных данных" don't wrap onto a 4th line
              - `scrollbar-gutter:stable` reserves the scrollbar lane so
                the bar doesn't overlay the rightmost letters
              - max-h shaved to 6rem so the viewport's natural overflow
                still kicks in and the list stays scrollable when it
                otherwise would have fit exactly */}
        <aside className="hidden w-64 shrink-0 md:block">
          <div className="sticky top-24 max-h-[calc(100dvh-6rem)] overflow-y-auto pr-3 [scrollbar-gutter:stable]">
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
                    <p
                      key={j}
                      className="text-sm leading-relaxed text-text-secondary"
                    >
                      {item.text}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Operator contact block — реквизиты публикуются после регистрации
              юрлица и подачи уведомления в РКН. Source-of-truth — LegalFooter,
              который читает /api/v1/public/config (не /actuator/info — тот закрыт
              nginx наружу). При недоступности данных показываем явное уведомление,
              а не placeholder-плейсхолдеры (юридически безопаснее). */}
          <PrivacyOperatorBlock />
          <p className="mt-3 text-xs text-text-muted">
            Сведения об Операторе публикуются в подвале сайта и в настоящем
            разделе автоматически. Индивидуальный предприниматель признаётся
            оператором персональных данных наравне с юридическим лицом
            (152-ФЗ ст.3 п.2).
          </p>
        </main>
      </div>
    </div>
  )
}

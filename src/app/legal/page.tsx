import Link from 'next/link'
import { LegalFooter } from '@/components/legal/LegalFooter'

export const metadata = {
  title: 'Правовые документы — Qleex',
  description: 'Все правовые документы платформы Qleex: пользовательское соглашение, политика конфиденциальности, согласие на обработку ПДн, политика cookie, правила возврата.',
}

interface LegalDoc {
  title: string
  href: string
  description: string
}

const DOCUMENTS: LegalDoc[] = [
  {
    title: 'Пользовательское соглашение',
    href: '/terms',
    description: 'Условия использования Qleex как клиентом и мастером (публичная оферта).',
  },
  {
    title: 'Политика конфиденциальности',
    href: '/privacy',
    description: 'Какие персональные данные мы собираем и как защищаем (152-ФЗ ст.18.1).',
  },
  {
    title: 'Согласие на обработку персональных данных',
    href: '/legal/pd-consent',
    description: 'Отдельное согласие на обработку ПДн в форме, требуемой 152-ФЗ ст.9.',
  },
  {
    title: 'Политика cookie',
    href: '/legal/cookies',
    description: 'Какие cookie мы используем и как ими управлять.',
  },
  {
    title: 'Политика возврата и отмены',
    href: '/legal/refunds',
    description: 'Возврат депозита, отмена брони, права потребителя (ЗоЗПП ст.32).',
  },
  {
    title: 'Условия для мастеров',
    href: '/legal/master-terms',
    description: 'Условия работы мастера на платформе: формы регистрации (НПД/ИП/ООО), комиссия, обязательства.',
  },
  {
    title: 'Подтверждение возраста 18+',
    href: '/legal/age-declaration',
    description: 'Самостоятельная декларация совершеннолетия и дееспособности (ГК ст.21 + 124-ФЗ).',
  },
  {
    title: 'Политика ранжирования',
    href: '/legal/ranking-policy',
    description: 'Параметры порядка показа мастеров (289-ФЗ ст.10). Действует с 1 окт 2026.',
  },
  {
    title: 'Досудебное урегулирование споров',
    href: '/legal/dispute-procedure',
    description: 'Каналы и сроки рассмотрения обращений (289-ФЗ ст.13). Действует с 1 окт 2026.',
  },
]

export default function LegalIndexPage() {
  return (
    <>
      <div className="relative min-h-dvh text-foreground">
        <section className="relative overflow-hidden pb-10 pt-24 sm:pb-14 sm:pt-32">
          <div className="mx-auto max-w-5xl px-5 sm:px-8">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Правовые документы
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-text-secondary">
              Все обязательные документы Qleex в одном месте. Принятие части документов
              обязательно при регистрации (Пользовательское соглашение, Политика
              конфиденциальности, Согласие на обработку ПДн); остальные — для
              ознакомления и срабатывают при конкретных сценариях (бронирование,
              регистрация мастера и т.д.).
            </p>
          </div>
        </section>

        <main className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
          <div className="grid gap-4 sm:grid-cols-2">
            {DOCUMENTS.map(doc => (
              <Link
                key={doc.href}
                href={doc.href}
                className="group rounded-2xl border border-border-rest bg-surface-base p-5 transition-colors hover:border-border-focus"
              >
                <h2 className="text-base font-bold text-foreground group-hover:text-primary">
                  {doc.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {doc.description}
                </p>
              </Link>
            ))}
          </div>
        </main>
      </div>
      <LegalFooter />
    </>
  )
}

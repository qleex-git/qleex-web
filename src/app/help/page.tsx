import { HelpPage } from '@/features/help/HelpPage'
import { FAQ_ITEMS } from '@/features/home/constants'
import { JsonLd } from '@/components/seo/JsonLd'
import { faqSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

export const metadata = {
  title: 'Помощь — Qleex',
  description: 'Помощь клиентам Qleex: частые вопросы, контакты поддержки, создание обращения.',
  alternates: { canonical: 'https://qleex.com/help' },
}

// `master-cta` — sentinel-ответ, который FaqSection рендерит как кнопку. Для
// FAQPage-схемы подставляем настоящий текст (схема требует plain-text ответ).
const MASTER_CTA_ANSWER =
  'Зарегистрируйтесь как мастер на master.qleex.com: заполните профиль, добавьте услуги ' +
  'и расписание — и принимайте онлайн-записи. Подключение бесплатное.'

const faqForSchema = FAQ_ITEMS.map((it) => ({
  q: it.q,
  a: it.a === 'master-cta' ? MASTER_CTA_ANSWER : it.a,
}))

export default async function Page() {
  const emitSchema = await isIndexableHost()
  return (
    <>
      {emitSchema && <JsonLd id="schema-faq" data={faqSchema(faqForSchema)} />}
      <HelpPage />
    </>
  )
}

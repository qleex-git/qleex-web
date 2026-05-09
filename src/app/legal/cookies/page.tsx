import { LegalDocStub } from '@/features/legal/LegalDocStub'
import { LegalFooter } from '@/components/legal/LegalFooter'

export const metadata = {
  title: 'Политика cookie — Qleex',
  description: 'Какие cookie использует Qleex и как ими управлять.',
}

export default function CookiePolicyPage() {
  return (
    <>
      <LegalDocStub
        title="Политика cookie"
        effectiveDate="8 мая 2026"
        intro="Qleex использует cookie и аналогичные технологии (localStorage, sessionStorage) для работы сервиса, аналитики и персонализации. Этот документ описывает категории cookie, их цели и порядок управления. Соответствует требованиям 152-ФЗ и поправкам 09.2025 о согласии на маркетинговые трекеры."
      >
        <Section heading="1. Что такое cookie">
          Cookie — небольшие текстовые файлы, которые сайт сохраняет в браузере
          пользователя. Используются для сохранения состояния (например, выбранный
          город, авторизация) и сбора аналитики использования.
        </Section>

        <Section heading="2. Категории cookie">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Необходимые</strong> — авторизация (qleex_session), CSRF-токен,
              выбранный город (qleex_city_id), язык. Не требуют согласия (ст. 6
              152-ФЗ — обработка для исполнения договора).
            </li>
            <li>
              <strong>Функциональные</strong> — настройки темы, размер шрифта,
              предпочтения уведомлений. Опциональны.
            </li>
            <li>
              <strong>Аналитические</strong> — Yandex Metrica, Google Analytics
              (анонимизированные). Только при явном согласии в баннере.
            </li>
            <li>
              <strong>Маркетинговые</strong> — отслеживание эффективности рекламы.
              Только при явном согласии (отдельный пункт в баннере).
            </li>
          </ul>
        </Section>

        <Section heading="3. Управление cookie">
          В правом нижнем углу первой страницы открывается баннер согласия. Через
          него можно: принять все, отклонить опциональные, или настроить категории
          по отдельности. Решение можно изменить в настройках профиля
          → «Конфиденциальность» в любой момент.
        </Section>

        <Section heading="4. Сроки хранения">
          Сессионные cookie удаляются при закрытии браузера. Постоянные cookie
          хранятся максимум 365 дней с момента последней активности.
        </Section>

        <Section heading="5. Третьи лица">
          Аналитические cookie могут передавать данные сервисам Yandex и Google
          (только обезличенные). Маркетинговые передают данные рекламным
          платформам только при наличии явного согласия.
        </Section>
      </LegalDocStub>
      <LegalFooter />
    </>
  )
}

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-base font-bold text-foreground">{heading}</h2>
      <div className="text-sm leading-relaxed text-text-secondary">{children}</div>
    </div>
  )
}

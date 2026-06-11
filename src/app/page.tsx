import type { Metadata } from 'next'
import HomePage from '@/features/home/HomePage'

// Canonical главной — корень. Title/description наследуются из layout default
// (брендовый заголовок + богатое описание для сниппета выдачи).
export const metadata: Metadata = {
  alternates: { canonical: 'https://qleex.com/' },
}

/**
 * Серверная обёртка над клиентским HomePage. Добавляет crawlable H1 + intro в
 * SSR-HTML (главная — клиентский компонент без серверного заголовка), что нужно
 * для индексации. Текст правдиво описывает страницу — это не клоакинг; sr-only
 * скрывает его визуально, не пряча от краулера. Видимый герой имеет собственный
 * заголовок внутри HomePage.
 */
export default function Page() {
  return (
    <>
      <header className="sr-only">
        <h1>Qleex — онлайн-запись к бьюти-мастерам</h1>
        <p>
          Быстрая запись к проверенным мастерам красоты: маникюр, педикюр, причёски,
          окрашивание, макияж, брови, ресницы, косметология и массаж. Реальные отзывы,
          портфолио и свободное время — без звонков.
        </p>
      </header>
      <HomePage />
    </>
  )
}

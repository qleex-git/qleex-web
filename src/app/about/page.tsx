import { AboutPage } from '@/features/about/AboutPage'

export const metadata = {
  title: 'О нас — Qleex',
  description: 'Qleex — платформа мгновенной записи к бьюти-мастерам. Наша миссия, команда и ценности.',
  alternates: { canonical: 'https://qleex.com/about' },
}

export default function Page() {
  return <AboutPage />
}

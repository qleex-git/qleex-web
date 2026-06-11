import { ReviewsPage } from '@/features/reviews/ReviewsPage'

export const metadata = {
  title: 'Отзывы клиентов — Qleex',
  description: 'Отзывы клиентов о мастерах на платформе Qleex. Реальные истории и оценки.',
  alternates: { canonical: 'https://qleex.com/reviews' },
}

export default function Page() {
  return <ReviewsPage />
}

import type { CollectionData, FaqItem, SalonData } from './types'

export const SALONS: readonly SalonData[] = [
  {
    name: 'Atelier de Beaute',
    rating: 4.9,
    reviews: 2149,
    category: 'Салон красоты',
    city: 'Москва, Патриаршие',
    gradient: 'var(--gradient-showcase-1)',
  },
  {
    name: 'Golden Touch Studio',
    rating: 5.0,
    reviews: 1809,
    category: 'Парикмахерская',
    city: 'Санкт-Петербург, Невский',
    gradient: 'var(--gradient-showcase-2)',
  },
  {
    name: 'Serenity Wellness',
    rating: 5.0,
    reviews: 1689,
    category: 'SPA и массаж',
    city: 'Москва, Остоженка',
    gradient: 'var(--gradient-showcase-3)',
  },
  {
    name: 'La Maison du Soin',
    rating: 5.0,
    reviews: 1089,
    category: 'Косметология',
    city: 'Казань, Центр',
    gradient: 'var(--gradient-showcase-4)',
  },
] as const

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    q: 'Как записаться к мастеру?',
    a: 'Найдите мастера через поиск или каталог, посмотрите портфолио и отзывы, выберите свободное время и подтвердите запись — без звонков и ожидания.',
  },
  {
    q: 'Как отменить или перенести запись?',
    a: 'Откройте раздел «Мои записи», выберите нужную и нажмите «Отменить» или «Перенести». Условия бесплатной отмены указаны в карточке мастера.',
  },
  {
    q: 'Как выбрать хорошего мастера?',
    a: 'Ориентируйтесь на рейтинг, реальные отзывы с фото и портфолио работ. Все отзывы на Qleex оставляют только клиенты, которые действительно были на приёме.',
  },
  {
    q: 'Могу ли я записаться без регистрации?',
    a: 'Для бронирования нужен аккаунт — это занимает 30 секунд. Вы можете войти по номеру телефона, через Telegram или Google.',
  },
  {
    q: 'Что делать, если мастера нет на месте или он опоздал?',
    a: 'Свяжитесь с поддержкой через чат в приложении. Мы поможем решить ситуацию, а мастер получит предупреждение. Систематические нарушения ведут к блокировке на платформе.',
  },
  {
    q: 'Я мастер. Как подключиться к Qleex?',
    a: 'master-cta',
  },
] as const

export const COLLECTIONS: readonly CollectionData[] = [
  {
    title: 'Лучшие барберы',
    desc: 'Топ мужских мастеров по рейтингу',
    filter: { category: 'HAIRCUTS', q: 'барбер', sort: 'RATING' },
    gradient: 'var(--gradient-showcase-5)',
  },
  {
    title: 'Премиум-маникюр',
    desc: 'Nail-арт, японский маникюр, покрытие',
    filter: { category: 'MANICURE', sort: 'RATING' },
    gradient: 'var(--gradient-showcase-3)',
  },
  {
    title: 'SPA выходного дня',
    desc: 'Массаж, обёртывания, уход за кожей',
    filter: { category: 'MASSAGE', sort: 'RATING' },
    gradient: 'var(--gradient-showcase-2)',
  },
] as const

/* Чипы «Популярные услуги» — POPULAR_SERVICES в '@/lib/categories'
   (каждая услуга прибита к категории; ссылки строит categoryHref). */

export const MASTER_GRADIENTS: readonly string[] = [
  'var(--gradient-avatar-1)',
  'var(--gradient-avatar-2)',
  'var(--gradient-avatar-3)',
] as const

import type { CategoryData, CollectionData, FaqItem, SalonData, StepData } from './types'

export const CATEGORIES: readonly CategoryData[] = [
  { label: 'Волосы', icon: '&#x2702;&#xFE0F;' },
  { label: 'Ногти', icon: '&#x1F485;' },
  { label: 'Макияж', icon: '&#x1F484;' },
  { label: 'Брови и ресницы', icon: '&#x1F441;&#xFE0F;' },
  { label: 'Массаж', icon: '&#x1F486;' },
  { label: 'Уход за кожей', icon: '&#x1F9F4;' },
  { label: 'Депиляция', icon: '&#x1F319;' },
  { label: 'SPA', icon: '&#x2728;' },
] as const

export const SALONS: readonly SalonData[] = [
  {
    name: 'Atelier de Beaute',
    rating: 4.9,
    reviews: 2149,
    category: 'Салон красоты',
    city: 'Москва, Патриаршие',
    gradient: 'linear-gradient(135deg, var(--raw-violet) 0%, #A78BFA 50%, var(--raw-violet-border) 100%)',
  },
  {
    name: 'Golden Touch Studio',
    rating: 5.0,
    reviews: 1809,
    category: 'Парикмахерская',
    city: 'Санкт-Петербург, Невский',
    gradient: 'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 50%, #FFF8E7 100%)',
  },
  {
    name: 'Serenity Wellness',
    rating: 5.0,
    reviews: 1689,
    category: 'SPA и массаж',
    city: 'Москва, Остоженка',
    gradient: 'linear-gradient(135deg, #9333EA 0%, #C084FC 50%, #F5D0FE 100%)',
  },
  {
    name: 'La Maison du Soin',
    rating: 5.0,
    reviews: 1089,
    category: 'Косметология',
    city: 'Казань, Центр',
    gradient: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 50%, #DDD6FE 100%)',
  },
] as const

export const STEPS: readonly StepData[] = [
  {
    number: '01',
    title: 'Найдите',
    desc: 'Поиск по услугам, мастерам и салонам рядом с вами',
  },
  {
    number: '02',
    title: 'Выберите',
    desc: 'Сравните рейтинги, портфолио и отзывы',
  },
  {
    number: '03',
    title: 'Запишитесь',
    desc: 'Бронируйте удобное время в один клик',
  },
] as const

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    q: 'Как записаться к мастеру?',
    a: 'Найдите мастера через поиск или каталог, посмотрите портфолио и отзывы, выберите свободное время и подтвердите запись — без звонков и ожидания.',
  },
  {
    q: 'Как отменить или перенести запись?',
    a: 'Откройте раздел «Мои записи», выберите нужную и нажмите «Отменить» или «Перенести». Бесплатная отмена доступна не менее чем за 4 часа до визита.',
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
    filter: { category: 'HAIR', q: 'барбер', sort: 'RATING' },
    gradient: 'linear-gradient(135deg, var(--raw-dark) 0%, var(--raw-text-deep) 60%, var(--raw-violet) 100%)',
  },
  {
    title: 'Премиум-маникюр',
    desc: 'Nail-арт, японский маникюр, покрытие',
    filter: { category: 'NAILS', sort: 'RATING' },
    gradient: 'linear-gradient(135deg, #9333EA 0%, #C084FC 50%, #F5D0FE 100%)',
  },
  {
    title: 'SPA выходного дня',
    desc: 'Массаж, обёртывания, уход за кожей',
    filter: { category: 'MASSAGE', sort: 'RATING' },
    gradient: 'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 50%, #FFF8E7 100%)',
  },
] as const

export const TOP_SERVICES: readonly string[] = [
  'Маникюр', 'Стрижка женская', 'Окрашивание', 'Наращивание ресниц',
  'Оформление бровей', 'Массаж', 'Мужская стрижка', 'Педикюр',
  'Чистка лица', 'Шугаринг', 'Укладка', 'Кератиновое выпрямление',
  'Ламинирование ресниц', 'Макияж', 'Депиляция воском', 'Наращивание ногтей',
  'SPA-уход', 'Пилинг', 'Татуаж бровей', 'Стрижка бороды',
] as const

export const MASTER_GRADIENTS: readonly string[] = [
  'linear-gradient(135deg, var(--raw-violet) 0%, #C084FC 100%)',
  'linear-gradient(135deg, var(--raw-dark) 0%, var(--raw-text-deep) 100%)',
  'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 100%)',
] as const

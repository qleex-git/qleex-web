import type { ServiceCategory } from '@/types/api'

/**
 * Starter service templates per category — onboarding pre-seeds these so a master
 * EDITS rather than authors from a blank slate (Booksy/Fresha pattern). Values are
 * SUGGESTIONS only; the backend validates price (>= 0) and duration (1..1440) on
 * addService regardless of what the client sends. Price is in rubles (the API
 * converts to kopecks), duration in minutes.
 */
export interface ServiceTemplate {
  title: string
  durationMinutes: number
  suggestedPrice: number
}

export const SERVICE_TEMPLATES: Record<ServiceCategory, ServiceTemplate[]> = {
  HAIR: [
    { title: 'Женская стрижка', durationMinutes: 60, suggestedPrice: 1500 },
    { title: 'Мужская стрижка', durationMinutes: 45, suggestedPrice: 1000 },
    { title: 'Окрашивание', durationMinutes: 120, suggestedPrice: 3500 },
    { title: 'Укладка', durationMinutes: 45, suggestedPrice: 1200 },
  ],
  NAILS: [
    { title: 'Маникюр', durationMinutes: 60, suggestedPrice: 1500 },
    { title: 'Педикюр', durationMinutes: 75, suggestedPrice: 2000 },
    { title: 'Покрытие гель-лак', durationMinutes: 90, suggestedPrice: 2500 },
    { title: 'Снятие покрытия', durationMinutes: 30, suggestedPrice: 500 },
  ],
  MAKEUP: [
    { title: 'Дневной макияж', durationMinutes: 60, suggestedPrice: 2500 },
    { title: 'Вечерний макияж', durationMinutes: 90, suggestedPrice: 3500 },
    { title: 'Макияж + укладка', durationMinutes: 120, suggestedPrice: 5000 },
  ],
  BROWS_LASHES: [
    { title: 'Коррекция бровей', durationMinutes: 30, suggestedPrice: 800 },
    { title: 'Окрашивание бровей', durationMinutes: 30, suggestedPrice: 700 },
    { title: 'Ламинирование ресниц', durationMinutes: 90, suggestedPrice: 2500 },
    { title: 'Наращивание ресниц', durationMinutes: 120, suggestedPrice: 3000 },
  ],
  MASSAGE: [
    { title: 'Классический массаж', durationMinutes: 60, suggestedPrice: 2500 },
    { title: 'Расслабляющий массаж', durationMinutes: 90, suggestedPrice: 3500 },
    { title: 'Массаж лица', durationMinutes: 45, suggestedPrice: 2000 },
  ],
  SKINCARE: [
    { title: 'Чистка лица', durationMinutes: 90, suggestedPrice: 3000 },
    { title: 'Пилинг', durationMinutes: 60, suggestedPrice: 2500 },
    { title: 'Уходовая процедура', durationMinutes: 75, suggestedPrice: 3500 },
  ],
  HAIR_REMOVAL: [
    { title: 'Депиляция ног', durationMinutes: 60, suggestedPrice: 2000 },
    { title: 'Депиляция зоны бикини', durationMinutes: 45, suggestedPrice: 1800 },
    { title: 'Депиляция подмышек', durationMinutes: 20, suggestedPrice: 800 },
  ],
  OTHER: [],
}

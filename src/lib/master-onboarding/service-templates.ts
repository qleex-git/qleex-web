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
  HAIRCUTS: [
    { title: 'Женская стрижка', durationMinutes: 60, suggestedPrice: 1500 },
    { title: 'Мужская стрижка', durationMinutes: 45, suggestedPrice: 1000 },
    { title: 'Укладка', durationMinutes: 45, suggestedPrice: 1200 },
  ],
  COLORING: [
    { title: 'Окрашивание в один тон', durationMinutes: 120, suggestedPrice: 3500 },
    { title: 'Сложное окрашивание (балаяж, шатуш)', durationMinutes: 180, suggestedPrice: 6000 },
    { title: 'Мелирование', durationMinutes: 150, suggestedPrice: 4500 },
    { title: 'Тонирование', durationMinutes: 60, suggestedPrice: 2000 },
  ],
  MANICURE: [
    { title: 'Маникюр', durationMinutes: 60, suggestedPrice: 1500 },
    { title: 'Покрытие гель-лак', durationMinutes: 90, suggestedPrice: 2500 },
    { title: 'Наращивание ногтей', durationMinutes: 120, suggestedPrice: 3000 },
    { title: 'Снятие покрытия', durationMinutes: 30, suggestedPrice: 500 },
  ],
  PEDICURE: [
    { title: 'Педикюр', durationMinutes: 75, suggestedPrice: 2000 },
    { title: 'Педикюр с покрытием', durationMinutes: 105, suggestedPrice: 2800 },
  ],
  BROWS: [
    { title: 'Коррекция бровей', durationMinutes: 30, suggestedPrice: 800 },
    { title: 'Окрашивание бровей', durationMinutes: 30, suggestedPrice: 700 },
    { title: 'Ламинирование бровей', durationMinutes: 60, suggestedPrice: 1800 },
  ],
  LASHES: [
    { title: 'Наращивание ресниц', durationMinutes: 120, suggestedPrice: 3000 },
    { title: 'Ламинирование ресниц', durationMinutes: 90, suggestedPrice: 2500 },
  ],
  MAKEUP: [
    { title: 'Дневной макияж', durationMinutes: 60, suggestedPrice: 2500 },
    { title: 'Вечерний макияж', durationMinutes: 90, suggestedPrice: 3500 },
    { title: 'Макияж + укладка', durationMinutes: 120, suggestedPrice: 5000 },
  ],
  MASSAGE: [
    { title: 'Классический массаж', durationMinutes: 60, suggestedPrice: 2500 },
    { title: 'Расслабляющий массаж', durationMinutes: 90, suggestedPrice: 3500 },
    { title: 'Массаж лица', durationMinutes: 45, suggestedPrice: 2000 },
  ],
  COSMETOLOGY: [
    { title: 'Чистка лица', durationMinutes: 90, suggestedPrice: 3000 },
    { title: 'Пилинг', durationMinutes: 60, suggestedPrice: 2500 },
    { title: 'Уходовая процедура', durationMinutes: 75, suggestedPrice: 3500 },
  ],
  HAIR_REMOVAL: [
    { title: 'Депиляция ног', durationMinutes: 60, suggestedPrice: 2000 },
    { title: 'Депиляция зоны бикини', durationMinutes: 45, suggestedPrice: 1800 },
    { title: 'Депиляция подмышек', durationMinutes: 20, suggestedPrice: 800 },
  ],
  TATTOO: [
    { title: 'Перманент бровей (пудровое напыление)', durationMinutes: 120, suggestedPrice: 6000 },
    { title: 'Перманент губ', durationMinutes: 120, suggestedPrice: 7000 },
    { title: 'Межресничка (стрелки)', durationMinutes: 90, suggestedPrice: 5000 },
  ],
  // OTHER не имеет шаблонов — мастер вводит свои услуги вручную (онбординг, шаг услуг).
  OTHER: [],
}

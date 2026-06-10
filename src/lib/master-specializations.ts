import type { ServiceCategory } from '@/types/api'

/**
 * Curated specialization tags per category — MIRROR of the backend allowlist
 * (Qleex `com.qleex.masters.MasterSpecializations`). Keys are stable identifiers
 * (the backend validates against the same set); labels are the RU display text.
 * Keep both in sync — the server rejects any key not in its allowlist.
 */
export interface SpecializationOption {
  key: string
  label: string
}

export const SPECIALIZATIONS_BY_CATEGORY: Record<ServiceCategory, SpecializationOption[]> = {
  HAIRCUTS: [
    { key: 'haircut', label: 'Стрижки' },
    { key: 'styling', label: 'Укладки' },
    { key: 'keratin', label: 'Кератин / ботокс' },
    { key: 'extensions', label: 'Наращивание волос' },
    { key: 'hair_treatment', label: 'Уход за волосами' },
  ],
  COLORING: [
    { key: 'coloring', label: 'Окрашивание' },
    { key: 'balayage', label: 'Балаяж / шатуш' },
    { key: 'highlights', label: 'Мелирование' },
  ],
  MANICURE: [
    { key: 'manicure', label: 'Маникюр' },
    { key: 'nail_extension', label: 'Наращивание' },
    { key: 'nail_design', label: 'Дизайн' },
    { key: 'gel_polish', label: 'Гель-лак' },
  ],
  PEDICURE: [
    { key: 'pedicure', label: 'Педикюр' },
  ],
  BROWS: [
    { key: 'brow_shaping', label: 'Оформление бровей' },
    { key: 'brow_tint', label: 'Окрашивание бровей' },
    { key: 'brow_lamination', label: 'Ламинирование бровей' },
  ],
  LASHES: [
    { key: 'lash_extension', label: 'Наращивание ресниц' },
    { key: 'lash_lamination', label: 'Ламинирование ресниц' },
  ],
  MAKEUP: [
    { key: 'day_makeup', label: 'Дневной макияж' },
    { key: 'evening_makeup', label: 'Вечерний макияж' },
    { key: 'wedding_makeup', label: 'Свадебный макияж' },
    { key: 'makeup_lessons', label: 'Обучение' },
  ],
  MASSAGE: [
    { key: 'classic_massage', label: 'Классический массаж' },
    { key: 'anti_cellulite', label: 'Антицеллюлитный' },
    { key: 'lymphatic', label: 'Лимфодренаж' },
    { key: 'sport_massage', label: 'Спортивный' },
    { key: 'face_massage', label: 'Массаж лица' },
  ],
  COSMETOLOGY: [
    { key: 'facial_cleansing', label: 'Чистка лица' },
    { key: 'peeling', label: 'Пилинги' },
    { key: 'skincare_treatment', label: 'Уходовые процедуры' },
    { key: 'hardware_cosmetology', label: 'Аппаратная косметология' },
  ],
  HAIR_REMOVAL: [
    { key: 'waxing', label: 'Воск' },
    { key: 'sugaring', label: 'Шугаринг' },
    { key: 'laser_hair_removal', label: 'Лазерная эпиляция' },
    { key: 'electrolysis', label: 'Электроэпиляция' },
  ],
  TATTOO: [
    { key: 'pmu_brows', label: 'Перманент бровей' },
    { key: 'pmu_lips', label: 'Перманент губ' },
    { key: 'pmu_eyeliner', label: 'Межресничка и стрелки' },
  ],
  OTHER: [],
}

const KEY_TO_LABEL: Record<string, string> = Object.fromEntries(
  Object.values(SPECIALIZATIONS_BY_CATEGORY).flatMap((opts) => opts.map((o) => [o.key, o.label])),
)

/** RU label for a specialization key (falls back to the key if unknown). */
export function specializationLabel(key: string): string {
  return KEY_TO_LABEL[key] ?? key
}

/** Every option across all categories (for a flat catalog filter chip list). */
export const ALL_SPECIALIZATIONS: SpecializationOption[] = Object.values(SPECIALIZATIONS_BY_CATEGORY).flat()

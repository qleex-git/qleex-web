import {
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  AsYouType,
} from 'libphonenumber-js'
import type { CountryCode } from 'libphonenumber-js'
import examples from 'libphonenumber-js/examples.mobile.json'

export interface PhoneCountry {
  iso: CountryCode
  name: string
  dialCode: string   // '+7'
  flag: string       // '🇷🇺'
  mask: string       // '(000) 000-00-00'
  digits: number     // 10
}

// ISO → emoji flag
export function flagEmoji(iso: string): string {
  return [...iso.toUpperCase()]
    .map((c) => String.fromCodePoint(c.charCodeAt(0) - 65 + 0x1f1e6))
    .join('')
}

// Получить маску из примера номера (digits → 0, остальное без изменений)
function maskFromExample(iso: CountryCode): { mask: string; digits: number } {
  try {
    const ex = getExampleNumber(iso, examples as unknown as Record<string, string>)
    if (!ex) return { mask: '0000000000000', digits: 13 }
    let national = ex.formatNational()
    // Убираем trunk-prefix: форматы вроде "8 (xxx) xxx" или "0 xx xxxx" начинаются
    // с одной цифры и пробела — это не часть национального номера (для нас уже stripped
    // при вводе: 8 → +7 Россия). Результат: "(000) 000-00-00" вместо "0 (000) 000-00-00"
    if (/^\d /.test(national)) {
      national = national.slice(2)
    }
    const digits = national.replace(/\D/g, '').length
    const mask = national.replace(/\d/g, '0')
    return { mask, digits }
  } catch {
    return { mask: '0000000000000', digits: 13 }
  }
}

// Построить список всех стран (один раз, кешируется)
let _countries: PhoneCountry[] | null = null

export function getAllCountries(): PhoneCountry[] {
  if (_countries) return _countries

  const dn = new Intl.DisplayNames(['ru'], { type: 'region' })

  _countries = getCountries()
    .map((iso) => {
      const { mask, digits } = maskFromExample(iso)
      return {
        iso,
        name: dn.of(iso) ?? iso,
        dialCode: '+' + getCountryCallingCode(iso),
        flag: flagEmoji(iso),
        mask,
        digits,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))

  return _countries
}

// Форматировать цифры под маску страны и вернуть filled + ghost
export function buildPhoneMask(
  digits: string,
  mask: string
): { filled: string; ghost: string } {
  let di = 0
  let filled = ''
  let ghost = ''
  let switched = false

  for (const ch of mask) {
    if (ch === '0') {
      if (di < digits.length) {
        filled += digits[di++]
      } else {
        switched = true
        ghost += '0'
      }
    } else {
      if (switched) ghost += ch
      else filled += ch
    }
  }
  return { filled, ghost }
}

// Приоритет при совпадении длины кода: +7 → Россия, +1 → США
// (Казахстан/Канада/etc. можно выбрать вручную)
const DIAL_CODE_PRIORITY: Record<string, string> = {
  '7': 'RU',
  '1': 'US',
}

// Попробовать определить страну по введённым цифрам (без +)
// Возвращает страну с наиболее длинным совпадающим кодом
export function detectCountryFromDigits(digits: string): PhoneCountry | null {
  if (!digits) return null
  const countries = getAllCountries()

  let best: PhoneCountry | null = null
  let bestLen = 0

  for (const c of countries) {
    const code = c.dialCode.slice(1) // убираем '+'
    if (!digits.startsWith(code)) continue

    if (code.length > bestLen) {
      best = c
      bestLen = code.length
    } else if (code.length === bestLen) {
      // При ничьей применяем приоритет (напр. RU перед KZ для +7)
      const priorityIso = DIAL_CODE_PRIORITY[code]
      if (priorityIso && c.iso === priorityIso) {
        best = c
      }
    }
  }

  // Уточнение для +7: по первой цифре национального номера
  // Россия: 9xx (мобильные), 3xx/4xx/8xx (городские)
  // Казахстан: 7xx (мобильные 700-799), 6xx (мобильные 600-699)
  if (best?.dialCode === '+7' && digits.length >= 2) {
    const national0 = digits[1] // первая цифра после кода страны (+7)
    if (national0 === '7' || national0 === '6') {
      return countries.find((c) => c.iso === 'KZ') ?? best
    }
  }

  return best
}

// AsYouType форматирование (для будущего расширения)
export { AsYouType }
export type { CountryCode }

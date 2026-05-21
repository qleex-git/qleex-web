/**
 * Frontend mirror of backend InnValidator (com.qleex.common.validation.InnValidator).
 *
 * The wizard uses this for inline UX feedback before the user submits;
 * the backend re-validates on POST so a devtools bypass still hits a 400.
 *
 * Algorithm per ФНС России приказ № ММВ-7-6/435@:
 * - 10-digit ИНН (юр.лица) → checksum at index 9 against weights
 *   [2,4,10,3,5,9,4,6,8] mod 11 mod 10
 * - 12-digit ИНН (физ.лица / ИП) → two checksums:
 *   index 10 against [7,2,4,10,3,5,9,4,6,8] mod 11 mod 10,
 *   index 11 against [3,7,2,4,10,3,5,9,4,6,8] mod 11 mod 10
 */

const WEIGHTS_10 = [2, 4, 10, 3, 5, 9, 4, 6, 8] as const
const WEIGHTS_12_FIRST = [7, 2, 4, 10, 3, 5, 9, 4, 6, 8] as const
const WEIGHTS_12_SECOND = [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8] as const

export type InnError =
  | 'INN_NOT_NUMERIC'
  | 'INN_BAD_LENGTH'
  | 'INN_BAD_CHECKSUM'

export function validateInn(inn: string): InnError | null {
  if (!/^\d+$/.test(inn)) return 'INN_NOT_NUMERIC'
  if (inn.length === 10) return validateLegalEntity(inn)
  if (inn.length === 12) return validateIndividual(inn)
  return 'INN_BAD_LENGTH'
}

function validateLegalEntity(inn: string): InnError | null {
  const digits = inn.split('').map(Number)
  const checksum = computeChecksum(digits.slice(0, 9), WEIGHTS_10)
  return checksum === digits[9] ? null : 'INN_BAD_CHECKSUM'
}

function validateIndividual(inn: string): InnError | null {
  const digits = inn.split('').map(Number)
  const first = computeChecksum(digits.slice(0, 10), WEIGHTS_12_FIRST)
  if (first !== digits[10]) return 'INN_BAD_CHECKSUM'
  const second = computeChecksum(digits.slice(0, 11), WEIGHTS_12_SECOND)
  if (second !== digits[11]) return 'INN_BAD_CHECKSUM'
  return null
}

function computeChecksum(digits: number[], weights: readonly number[]): number {
  // Wave 11a — `noUncheckedIndexedAccess`: both arrays are in-bounds by
  // the loop invariant `i < digits.length`; weights is checked at the
  // callsite to be at least as long as digits.
  let sum = 0
  for (let i = 0; i < digits.length; i++) sum += digits[i]! * weights[i]!
  return (sum % 11) % 10
}

export function innExpectedLength(taxStatus: 'NPD' | 'IP' | 'OOO'): 10 | 12 {
  return taxStatus === 'OOO' ? 10 : 12
}

export function innErrorMessage(error: InnError): string {
  switch (error) {
    case 'INN_NOT_NUMERIC': return 'ИНН должен содержать только цифры'
    case 'INN_BAD_LENGTH': return 'ИНН должен содержать 10 или 12 цифр'
    case 'INN_BAD_CHECKSUM': return 'Неверная контрольная сумма ИНН — проверьте ввод'
  }
}

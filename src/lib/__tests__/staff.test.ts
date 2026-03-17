import { describe, it, expect } from 'vitest'
import { isStaffRole, STAFF_ROLES } from '../staff'

describe('staff', () => {
  it('STAFF_ROLES contains all staff roles', () => {
    expect(STAFF_ROLES).toEqual(['SUPPORT', 'FINANCE', 'ADMIN', 'SUPER_ADMIN'])
  })

  it.each(['SUPPORT', 'FINANCE', 'ADMIN', 'SUPER_ADMIN'])('isStaffRole("%s") returns true', (role) => {
    expect(isStaffRole(role)).toBe(true)
  })

  it.each(['CLIENT', 'MASTER'])('isStaffRole("%s") returns false', (role) => {
    expect(isStaffRole(role)).toBe(false)
  })

  it('isStaffRole returns false for empty string', () => {
    expect(isStaffRole('')).toBe(false)
  })

  it('isStaffRole returns false for unknown role', () => {
    expect(isStaffRole('UNKNOWN')).toBe(false)
  })
})

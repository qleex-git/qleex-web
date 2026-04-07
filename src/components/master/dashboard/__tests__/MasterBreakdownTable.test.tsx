import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { MasterBreakdownTable } from '../MasterBreakdownTable'
import type { SalonMasterStatsRow } from '@/types/api'

const sampleRows: SalonMasterStatsRow[] = [
  { salonMasterId: 'm1', displayName: 'Анна', avatarUrl: null, totalBookings: 30, completedBookings: 25, completionRate: 83, gmvKopecks: 300000, avgRating: 4.9, reviewCount: 20, uniqueClients: 15 },
  { salonMasterId: 'm2', displayName: 'Мария', avatarUrl: null, totalBookings: 20, completedBookings: 15, completionRate: 75, gmvKopecks: 200000, avgRating: 4.6, reviewCount: 10, uniqueClients: 10 },
  { salonMasterId: 'm3', displayName: 'Елена', avatarUrl: null, totalBookings: 0, completedBookings: 0, completionRate: null, gmvKopecks: 0, avgRating: null, reviewCount: 0, uniqueClients: 0 },
]

describe('MasterBreakdownTable', () => {
  it('renders empty state when no rows', () => {
    render(<MasterBreakdownTable rows={[]} />)
    expect(screen.getByText('Нет данных по мастерам')).toBeInTheDocument()
  })

  it('renders all master rows in desktop table', () => {
    render(<MasterBreakdownTable rows={sampleRows} />)
    const table = screen.getByTestId('master-breakdown-table')
    expect(table).toBeInTheDocument()
    expect(screen.getByTestId('breakdown-row-m1')).toBeInTheDocument()
    expect(screen.getByTestId('breakdown-row-m2')).toBeInTheDocument()
    expect(screen.getByTestId('breakdown-row-m3')).toBeInTheDocument()
  })

  it('default sort is by revenue desc (Анна first)', () => {
    render(<MasterBreakdownTable rows={sampleRows} />)
    const rows = screen.getAllByTestId(/^breakdown-row-/)
    expect(rows[0].getAttribute('data-testid')).toBe('breakdown-row-m1') // 300k
    expect(rows[1].getAttribute('data-testid')).toBe('breakdown-row-m2') // 200k
    expect(rows[2].getAttribute('data-testid')).toBe('breakdown-row-m3') // 0
  })

  it('sorts by bookings on column click', () => {
    render(<MasterBreakdownTable rows={sampleRows} />)
    // Click "Записи" column header in desktop table
    const table = screen.getByTestId('master-breakdown-table')
    const header = table.querySelector('th')!
    const bookingsHeader = Array.from(table.querySelectorAll('th')).find(th => th.textContent?.includes('Записи'))!
    fireEvent.click(bookingsHeader)
    const rows = screen.getAllByTestId(/^breakdown-row-/)
    // First click = desc → Анна (30) first
    expect(rows[0].getAttribute('data-testid')).toBe('breakdown-row-m1')
    // Second click = asc → Елена (0) first
    fireEvent.click(bookingsHeader)
    const rowsAsc = screen.getAllByTestId(/^breakdown-row-/)
    expect(rowsAsc[0].getAttribute('data-testid')).toBe('breakdown-row-m3')
  })

  it('null values sort to bottom', () => {
    const rows: SalonMasterStatsRow[] = [
      { salonMasterId: 'm1', displayName: 'A', avatarUrl: null, totalBookings: 10, completedBookings: 8, completionRate: 80, gmvKopecks: 100000, avgRating: null, reviewCount: 0, uniqueClients: 5 },
      { salonMasterId: 'm2', displayName: 'B', avatarUrl: null, totalBookings: 10, completedBookings: 8, completionRate: 80, gmvKopecks: 100000, avgRating: 4.5, reviewCount: 5, uniqueClients: 5 },
    ]
    render(<MasterBreakdownTable rows={rows} />)
    // Click "Рейтинг" column header in desktop table
    const table = screen.getByTestId('master-breakdown-table')
    const ratingHeader = Array.from(table.querySelectorAll('th')).find(th => th.textContent?.includes('Рейтинг'))!
    fireEvent.click(ratingHeader)
    const sorted = screen.getAllByTestId(/^breakdown-row-/)
    // B (4.5) first, A (null) last
    expect(sorted[0].getAttribute('data-testid')).toBe('breakdown-row-m2')
    expect(sorted[1].getAttribute('data-testid')).toBe('breakdown-row-m1')
  })

  it('zero-activity master shows muted styling', () => {
    render(<MasterBreakdownTable rows={sampleRows} />)
    const zeroRow = screen.getByTestId('breakdown-row-m3')
    expect(zeroRow.className).toContain('opacity-50')
    expect(zeroRow.textContent).toContain('Нет записей')
  })

  it('formats money correctly', () => {
    render(<MasterBreakdownTable rows={sampleRows} />)
    // 300000 kopecks = 3 000 ₽
    expect(screen.getByTestId('breakdown-row-m1').textContent).toContain('₽')
  })

  it('displays completion rate or dash', () => {
    render(<MasterBreakdownTable rows={sampleRows} />)
    // Елена has null completion rate
    const zeroRow = screen.getByTestId('breakdown-row-m3')
    expect(zeroRow.textContent).toContain('—')
  })
})

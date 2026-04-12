import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { SalonMasterCard } from '../SalonMasterCard'

const master = {
  id: 'sm1',
  displayName: 'Анна Иванова',
  avatarUrl: null,
  bio: 'Парикмахер',
  isActive: true,
  onVacation: false,
  bufferMinutes: 15,
  sortOrder: 0,
  schedule: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
  services: [{ id: 'svc1', title: 'Стрижка', price: 1500, durationMinutes: 60 }],
}

describe('SalonMasterCard', () => {
  it('renders master display name', () => {
    render(<SalonMasterCard master={master as never} onEdit={vi.fn()} onEditSchedule={vi.fn()} onEditServices={vi.fn()} onDelete={vi.fn()} isDeleting={false} />)
    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
  })

  it('shows vacation badge when on vacation', () => {
    render(<SalonMasterCard master={{ ...master, onVacation: true } as never} onEdit={vi.fn()} onEditSchedule={vi.fn()} onEditServices={vi.fn()} onDelete={vi.fn()} isDeleting={false} />)
    expect(screen.getByText(/отпуск/i)).toBeInTheDocument()
  })

  it('calls onEdit when edit button clicked', () => {
    const onEdit = vi.fn()
    render(<SalonMasterCard master={master as never} onEdit={onEdit} onEditSchedule={vi.fn()} onEditServices={vi.fn()} onDelete={vi.fn()} isDeleting={false} />)
    // First icon button is edit (Pencil)
    const editBtn = screen.getAllByRole('button').find(b => b.getAttribute('aria-label')?.match(/редакт/i))
    if (editBtn) fireEvent.click(editBtn)
    expect(onEdit).toHaveBeenCalled()
  })

  it('calls onEditSchedule when schedule button clicked', () => {
    const onEditSchedule = vi.fn()
    render(<SalonMasterCard master={master as never} onEdit={vi.fn()} onEditSchedule={onEditSchedule} onEditServices={vi.fn()} onDelete={vi.fn()} isDeleting={false} />)
    const scheduleBtn = screen.getAllByRole('button').find(b => /расписание|\d\s*дн/i.test(b.textContent ?? ''))
    if (scheduleBtn) fireEvent.click(scheduleBtn)
    expect(onEditSchedule).toHaveBeenCalled()
  })

  it('calls onEditServices when services button clicked', () => {
    const onEditServices = vi.fn()
    render(<SalonMasterCard master={master as never} onEdit={vi.fn()} onEditSchedule={vi.fn()} onEditServices={onEditServices} onDelete={vi.fn()} isDeleting={false} />)
    const servicesBtn = screen.getAllByRole('button').find(b => /услуг/i.test(b.textContent ?? ''))
    if (servicesBtn) fireEvent.click(servicesBtn)
    expect(onEditServices).toHaveBeenCalled()
  })

  it('delete button disabled when isDeleting', () => {
    render(<SalonMasterCard master={master as never} onEdit={vi.fn()} onEditSchedule={vi.fn()} onEditServices={vi.fn()} onDelete={vi.fn()} isDeleting={true} />)
    const deleteBtn = screen.getAllByRole('button').find(b => b.getAttribute('aria-label')?.match(/удал/i))
    expect(deleteBtn).toBeDisabled()
  })
})

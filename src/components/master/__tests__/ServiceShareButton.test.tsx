import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'

import { ServiceShareButton } from '../ServiceShareButton'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import { toast } from 'sonner'
import { track } from '@/lib/analytics'

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
  // Default: no native share sheet → share() falls back to copy().
  // (delete first so reassigning across tests doesn't throw on a non-configurable prop)
  delete (navigator as { share?: unknown }).share
  vi.clearAllMocks()
})

afterEach(() => {
  delete (navigator as { share?: unknown }).share
})

describe('ServiceShareButton', () => {
  it('renders nothing until the master has a vanity slug', () => {
    const { container } = render(<ServiceShareButton slug={null} serviceId="svc-1" serviceTitle="Маникюр" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('copies a service-scoped share link (source=shared + serviceId) when no native share sheet', async () => {
    render(<ServiceShareButton slug="anna-nails" serviceId="svc-1" serviceTitle="Маникюр" />)
    fireEvent.click(screen.getByRole('button', { name: /Поделиться услугой/ }))

    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1))
    const copied = (navigator.clipboard.writeText as ReturnType<typeof vi.fn>).mock.calls[0]![0] as string
    expect(copied).toContain('/m/anna-nails')
    expect(copied).toContain('source=shared')
    expect(copied).toContain('serviceId=svc-1')
    expect(toast.success).toHaveBeenCalled()
    expect(track).toHaveBeenCalledWith('service_share_tapped', expect.objectContaining({ method: 'copy', serviceId: 'svc-1' }))
  })

  it('uses the native share sheet with the service-scoped url when available', async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { share: shareSpy })
    render(<ServiceShareButton slug="anna-nails" serviceId="svc-9" serviceTitle="Стрижка" />)
    fireEvent.click(screen.getByRole('button', { name: /Поделиться услугой/ }))

    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1))
    const arg = shareSpy.mock.calls[0]![0] as { url: string; text: string }
    expect(arg.url).toContain('serviceId=svc-9')
    expect(arg.url).toContain('source=shared')
    expect(arg.text).toContain('Стрижка')
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'

const mockUpload = vi.fn()
vi.mock('@/hooks/useUpload', () => ({
  useUpload: () => ({ upload: mockUpload, isUploading: false, error: null }),
}))

// Stub the crop helper so we don't need a real canvas.
vi.mock('@/lib/image-crop', () => ({
  getCroppedBlob: vi.fn(async () => new Blob(['x'], { type: 'image/png' })),
}))

// Stub the crop dialog: render a Confirm/Cancel pair that drives the callbacks.
vi.mock('@/components/ui/ImageCropDialog', () => ({
  ImageCropDialog: ({ src, onConfirm, onCancel }: { src: string | null; onConfirm: (a: unknown) => void; onCancel: () => void }) =>
    src ? (
      <div data-testid="crop-dialog">
        <button onClick={() => onConfirm({ x: 0, y: 0, width: 100, height: 100 })}>confirm-crop</button>
        <button onClick={onCancel}>cancel-crop</button>
      </div>
    ) : null,
}))

import { AvatarUpload } from '../AvatarUpload'

// jsdom lacks createObjectURL.
beforeEach(() => {
  vi.clearAllMocks()
  URL.createObjectURL = vi.fn(() => 'blob:fake')
  URL.revokeObjectURL = vi.fn()
})

function pickFile() {
  const input = screen.getByLabelText('Загрузить фото профиля') as HTMLInputElement
  const file = new File(['data'], 'avatar.png', { type: 'image/png' })
  fireEvent.change(input, { target: { files: [file] } })
}

describe('AvatarUpload crop flow', () => {
  it('opens the crop dialog on file pick instead of uploading immediately', () => {
    render(<AvatarUpload onUploaded={vi.fn()} />)
    pickFile()
    expect(screen.getByTestId('crop-dialog')).toBeInTheDocument()
    expect(mockUpload).not.toHaveBeenCalled()
  })

  it('uploads the cropped file and calls onUploaded on confirm', async () => {
    mockUpload.mockResolvedValue({ publicUrl: 'https://cdn.qleex.com/a.png', key: 'k' })
    const onUploaded = vi.fn()
    render(<AvatarUpload onUploaded={onUploaded} />)
    pickFile()
    fireEvent.click(screen.getByText('confirm-crop'))
    await waitFor(() => {
      expect(mockUpload).toHaveBeenCalledTimes(1)
      expect(onUploaded).toHaveBeenCalledWith('https://cdn.qleex.com/a.png')
    })
    // dialog closes after confirm
    expect(screen.queryByTestId('crop-dialog')).not.toBeInTheDocument()
  })

  it('cancel closes the dialog and uploads nothing', () => {
    render(<AvatarUpload onUploaded={vi.fn()} />)
    pickFile()
    fireEvent.click(screen.getByText('cancel-crop'))
    expect(screen.queryByTestId('crop-dialog')).not.toBeInTheDocument()
    expect(mockUpload).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'

const mocks = vi.hoisted(() => {
  const mountFn = vi.fn()
  const onClickFn = vi.fn()
  const offClickFn = vi.fn()
  const setParamsFn = vi.fn()
  const mountIsAvailable = vi.fn(() => true)
  const onClickIsAvailable = vi.fn(() => true)
  const offClickIsAvailable = vi.fn(() => true)
  const setParamsIsAvailable = vi.fn(() => true)
  return {
    mount: Object.assign(mountFn, { isAvailable: mountIsAvailable }),
    unmount: vi.fn(),
    onClick: Object.assign(onClickFn, { isAvailable: onClickIsAvailable }),
    offClick: Object.assign(offClickFn, { isAvailable: offClickIsAvailable }),
    setParams: Object.assign(setParamsFn, { isAvailable: setParamsIsAvailable }),
    useTMA: vi.fn(),
  }
})

vi.mock('@telegram-apps/sdk', () => ({
  mainButton: {
    mount: mocks.mount,
    unmount: mocks.unmount,
    onClick: mocks.onClick,
    offClick: mocks.offClick,
    setParams: mocks.setParams,
  },
}))

vi.mock('../useTelegramApp', () => ({
  useTMA: () => mocks.useTMA(),
}))

import { useTMAMainButton } from '../useTMAMainButton'

beforeEach(() => {
  vi.clearAllMocks()
  ;(mocks.mount.isAvailable as ReturnType<typeof vi.fn>).mockReturnValue(true)
  ;(mocks.onClick.isAvailable as ReturnType<typeof vi.fn>).mockReturnValue(true)
  ;(mocks.offClick.isAvailable as ReturnType<typeof vi.fn>).mockReturnValue(true)
  ;(mocks.setParams.isAvailable as ReturnType<typeof vi.fn>).mockReturnValue(true)
})

describe('useTMAMainButton', () => {
  it('does nothing when not in TMA', () => {
    mocks.useTMA.mockReturnValue({ isTMA: false })
    renderHook(() => useTMAMainButton({ text: 'Submit', onClick: vi.fn() }))
    expect(mocks.mount).not.toHaveBeenCalled()
    expect(mocks.setParams).not.toHaveBeenCalled()
  })

  it('mounts main button and registers onClick when in TMA', () => {
    mocks.useTMA.mockReturnValue({ isTMA: true })
    const onClick = vi.fn()
    renderHook(() => useTMAMainButton({ text: 'Submit', onClick }))

    expect(mocks.mount).toHaveBeenCalled()
    expect(mocks.onClick).toHaveBeenCalled()
  })

  it('sets button params with text, isEnabled, isVisible defaults', () => {
    mocks.useTMA.mockReturnValue({ isTMA: true })
    renderHook(() => useTMAMainButton({ text: 'Submit', onClick: vi.fn() }))

    expect(mocks.setParams).toHaveBeenCalledWith({
      text: 'Submit',
      isEnabled: true,
      isVisible: true,
    })
  })

  it('forwards isEnabled and isVisible overrides', () => {
    mocks.useTMA.mockReturnValue({ isTMA: true })
    renderHook(() => useTMAMainButton({
      text: 'Wait',
      isEnabled: false,
      isVisible: true,
      onClick: vi.fn(),
    }))

    expect(mocks.setParams).toHaveBeenCalledWith({
      text: 'Wait',
      isEnabled: false,
      isVisible: true,
    })
  })

  it('unmounts on cleanup', () => {
    mocks.useTMA.mockReturnValue({ isTMA: true })
    const { unmount } = renderHook(() => useTMAMainButton({ text: 'X', onClick: vi.fn() }))
    unmount()
    expect(mocks.offClick).toHaveBeenCalled()
    expect(mocks.unmount).toHaveBeenCalled()
  })

  it('skips mount when SDK API not available', () => {
    mocks.useTMA.mockReturnValue({ isTMA: true })
    ;(mocks.mount.isAvailable as ReturnType<typeof vi.fn>).mockReturnValue(false)
    renderHook(() => useTMAMainButton({ text: 'X', onClick: vi.fn() }))
    expect(mocks.mount).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { handleMutationError } from '../handle-mutation-error'
import { toast } from 'sonner'
import { AxiosError, AxiosHeaders } from 'axios'

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}))

const mockToastError = vi.mocked(toast.error)

function makeAxiosError(opts: {
  status?: number
  data?: { error?: string; message?: string }
  code?: string
}): AxiosError {
  const headers = new AxiosHeaders()
  const err = new AxiosError(
    'Request failed',
    opts.code,
    { headers, url: '/test' } as never,
    null,
    opts.status
      ? {
          status: opts.status,
          data: opts.data ?? {},
          statusText: 'Error',
          headers: {},
          config: { headers, url: '/test' } as never,
        }
      : undefined,
  )
  return err
}

describe('handleMutationError', () => {
  beforeEach(() => {
    mockToastError.mockClear()
  })

  it('shows fallback for unknown errors', () => {
    handleMutationError(new Error('boom'))
    expect(mockToastError).toHaveBeenCalledWith('Произошла ошибка')
  })

  it('uses custom fallback when provided', () => {
    handleMutationError(new Error('boom'), 'Не удалось сохранить')
    expect(mockToastError).toHaveBeenCalledWith('Не удалось сохранить')
  })

  it('shows rate limit message for HTTP 429', () => {
    handleMutationError(makeAxiosError({ status: 429 }))
    expect(mockToastError).toHaveBeenCalledWith('Слишком много попыток. Подождите минуту')
  })

  it('uses error field from ApiResponse body', () => {
    handleMutationError(makeAxiosError({ status: 400, data: { error: 'Невалидный ввод' } }))
    expect(mockToastError).toHaveBeenCalledWith('Невалидный ввод')
  })

  it('falls back to message field when error field absent', () => {
    handleMutationError(makeAxiosError({ status: 400, data: { message: 'Validation failed' } }))
    expect(mockToastError).toHaveBeenCalledWith('Validation failed')
  })

  it('appends status code to fallback when no body message', () => {
    handleMutationError(makeAxiosError({ status: 500, data: {} }), 'Сохранение')
    expect(mockToastError).toHaveBeenCalledWith('Сохранение (500)')
  })

  it('shows network error message for ERR_NETWORK', () => {
    handleMutationError(makeAxiosError({ code: 'ERR_NETWORK' }), 'Запрос')
    expect(mockToastError).toHaveBeenCalledWith('Запрос: сервер недоступен')
  })

  it('uses fallback for non-axios errors', () => {
    handleMutationError('string error')
    expect(mockToastError).toHaveBeenCalledWith('Произошла ошибка')
  })
})

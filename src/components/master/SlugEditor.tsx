'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { mastersApi } from '@/lib/api'
import { extractErrorCode } from '@/lib/api-error'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { Copy, Share2, Pencil } from 'lucide-react'
import { revalidatePublicProfile } from '@/lib/revalidate-profile'
import type { SlugCheck } from '@/types/api'

interface SlugEditorProps {
  slug: string | null
  onUpdated: () => void
}

type CheckStatus =
  | { type: 'idle' }
  | { type: 'checking' }
  | { type: 'available'; normalized?: string | null }
  | { type: 'taken'; suggestion?: string | null }
  | { type: 'error' }

function getSlugErrorMessage(error: unknown): string {
  // Wave 6 part 4 — extractErrorCode resolves through ApiError (envelope
  // guard on) or the AxiosError shape (legacy / network), so this branch
  // works under both flag states.
  const code = extractErrorCode(error)
  switch (code) {
    case 'SLUG_COOLDOWN': return 'Ссылку можно менять раз в 7 дней'
    case 'SLUG_TAKEN': return 'Эта ссылка занята'
    default: return 'Не удалось сохранить. Повторите'
  }
}

export function SlugEditor({ slug, onUpdated }: SlugEditorProps) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [checkStatus, setCheckStatus] = useState<CheckStatus>({ type: 'idle' })
  const [saving, setSaving] = useState(false)
  const checkIdRef = useRef(0)
  const showCheckingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [showChecking, setShowChecking] = useState(false)

  const fullUrl = slug ? toClient(`/m/${encodeURIComponent(slug)}`) : null

  const handleCopy = useCallback(async () => {
    if (!fullUrl) return
    try {
      await navigator.clipboard.writeText(fullUrl)
      toast.success('Ссылка скопирована')
      track('slug_copied', { slug })
    } catch {
      toast.error('Не удалось скопировать')
    }
  }, [fullUrl, slug])

  const handleShare = useCallback(async () => {
    if (!fullUrl) return
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Мой профиль на Qleex', url: fullUrl })
        track('profile_shared', { slug, method: 'native-share' })
      } else {
        await navigator.clipboard.writeText(fullUrl)
        toast.success('Ссылка скопирована')
        track('profile_shared', { slug, method: 'clipboard' })
      }
    } catch {
      // user cancelled share dialog
    }
  }, [fullUrl, slug])

  const handleEdit = useCallback(() => {
    setEditing(true)
    setValue(slug ?? '')
    setCheckStatus({ type: 'idle' })
  }, [slug])

  // Debounced slug check
  useEffect(() => {
    if (!editing) return
    if (!value || value === slug) {
      setCheckStatus({ type: 'idle' })
      return
    }

    const id = ++checkIdRef.current
    setShowChecking(false)
    clearTimeout(showCheckingTimerRef.current)

    const timer = setTimeout(async () => {
      // Show "checking" only after 200ms to prevent flicker
      showCheckingTimerRef.current = setTimeout(() => {
        if (checkIdRef.current === id) setShowChecking(true)
      }, 200)

      setCheckStatus({ type: 'checking' })

      try {
        const res = await mastersApi.checkSlug(value)
        if (checkIdRef.current !== id) return
        const data = res.data.data as SlugCheck | undefined
        if (data?.available) {
          setCheckStatus({ type: 'available', normalized: data.normalized })
        } else {
          setCheckStatus({ type: 'taken', suggestion: data?.suggestion })
        }
      } catch {
        if (checkIdRef.current !== id) return
        setCheckStatus({ type: 'error' })
      } finally {
        setShowChecking(false)
        clearTimeout(showCheckingTimerRef.current)
      }
    }, 500)

    return () => {
      clearTimeout(timer)
      clearTimeout(showCheckingTimerRef.current)
    }
  }, [value, editing, slug])

  const handleSave = useCallback(async () => {
    if (!value || saving) return
    setSaving(true)
    try {
      const res = await mastersApi.updateSlug(value)
      track('slug_change_success', { oldSlug: slug, newSlug: value })
      toast.success('Ссылка обновлена')
      setEditing(false)
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      qc.invalidateQueries({ queryKey: ['master', 'slug'] })
      // Warm the new public path's cache; the old slug 301-redirects to it.
      // The backend normalizes the slug (lowercases / collapses dashes), so
      // revalidate the canonical slug from the response — not the raw `value`.
      revalidatePublicProfile(res.data?.data?.slug ?? value)
      onUpdated()
    } catch (err) {
      const errorCode = extractErrorCode(err)
      track('slug_change_failed', { slug: value, errorCode })
      toast.error(getSlugErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }, [value, saving, slug, qc, onUpdated])

  const saveDisabled =
    saving ||
    !value ||
    value === slug ||
    checkStatus.type === 'checking' ||
    checkStatus.type === 'taken' ||
    checkStatus.type === 'error'

  if (editing) {
    return (
      <div className="rounded-2xl border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold">Изменить ссылку</h3>

        <div className="flex items-center gap-0">
          <span className="text-sm text-text-muted shrink-0 select-none">qleex.com/m/</span>
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            className="rounded-xl"
            placeholder="anna-nails"
            aria-describedby="slug-check-status"
          />
        </div>

        <div id="slug-check-status" role="status" aria-live="polite" className="text-sm min-h-[1.25rem]">
          {checkStatus.type === 'checking' && showChecking && (
            <span className="text-text-muted">Проверяем...</span>
          )}
          {checkStatus.type === 'available' && (
            <span className="text-state-success">
              Доступен
              {checkStatus.normalized && checkStatus.normalized !== value && (
                <span className="text-text-muted ml-1">
                  (будет сохранено как: {checkStatus.normalized})
                </span>
              )}
            </span>
          )}
          {checkStatus.type === 'taken' && (
            <span className="text-state-error">
              Занят.
              {checkStatus.suggestion && (
                <>
                  {' '}Попробуйте:{' '}
                  <button
                    type="button"
                    className="underline text-primary"
                    onClick={() => setValue(checkStatus.suggestion!)}
                  >
                    {checkStatus.suggestion}
                  </button>
                </>
              )}
            </span>
          )}
          {checkStatus.type === 'error' && (
            <span className="text-state-error">Не удалось проверить. Повторите</span>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 rounded-xl"
            onClick={() => setEditing(false)}
          >
            Отмена
          </Button>
          <Button
            className="flex-1 rounded-xl"
            onClick={handleSave}
            disabled={saveDisabled}
          >
            {saving ? 'Сохраняем...' : 'Сохранить'}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">Ваша ссылка</h3>

      {slug ? (
        <>
          <a
            href={fullUrl ?? '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary underline break-all"
          >
            qleex.com/m/{slug}
          </a>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={handleCopy} aria-label="Скопировать ссылку">
              <Copy size={14} className="mr-1.5" /> Копировать
            </Button>
            <Button variant="outline" size="sm" className="rounded-xl" onClick={handleShare} aria-label="Поделиться ссылкой">
              <Share2 size={14} className="mr-1.5" /> Поделиться
            </Button>
            <Button variant="ghost" size="sm" className="rounded-xl" onClick={handleEdit}>
              <Pencil size={14} className="mr-1.5" /> Изменить
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-text-muted">
            Создайте уникальную ссылку на свой профиль для соцсетей и мессенджеров
          </p>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={handleEdit}>
            <Pencil size={14} className="mr-1.5" /> Создать ссылку
          </Button>
        </>
      )}
    </div>
  )
}

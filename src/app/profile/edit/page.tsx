'use client'

import { useEffect, useRef, useState } from 'react'
import { Card } from '@/components/ui/card'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError } from '@/components/ui/form-error'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/lib/api'
import { extractError } from '@/app/auth/utils'
import {
  DemographicsStep,
  initialDemographicsState,
  type DemographicsState,
} from '@/components/auth/DemographicsStep'
import { AvatarUpload } from '@/components/ui/AvatarUpload'

export default function ProfileEditPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const { user, setUser } = useAuthStore()

  const [name, setName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [demographics, setDemographics] = useState<DemographicsState>(initialDemographicsState)
  const [saving, setSaving] = useState(false)

  // One-shot seed keyed by user.id — stops Zustand re-renders (where the
  // store updates an unrelated slice and emits a fresh user object) from
  // overwriting in-progress edits mid-session.
  const seededFor = useRef<string | null>(null)
  useEffect(() => {
    if (!user) return
    const id = user.id ?? null
    if (seededFor.current === id) return
    seededFor.current = id
    setName(user.name ?? '')
    setAvatarUrl(user.avatarUrl ?? null)
    setDemographics({
      gender: user.gender ?? 'NOT_SPECIFIED',
      birthDate: user.birthDate ?? null,
      birthDateValid: true,
    })
  }, [user])

  if (!isReady || !user) return null

  const nameError = name.trim() ? null : 'Имя не может быть пустым'
  // Save-button blockers are stated on their own fields (nameError below,
  // DemographicsStep for the age rule) — see the note at the button.

  async function onSave() {
    const trimmed = name.trim()
    if (!trimmed) {
      toast.error('Имя не может быть пустым')
      return
    }
    if (trimmed.length > 100) {
      toast.error('Имя слишком длинное (макс. 100 символов)')
      return
    }
    if (!demographics.birthDateValid) {
      toast.error('Сервис доступен с 18 лет.')
      return
    }
    setSaving(true)
    try {
      const res = await authApi.updateMe({
        name: trimmed,
        // Backend updateMe assigns avatarUrl unconditionally — omitting it would
        // wipe the avatar. Always echo the current value back.
        avatarUrl: avatarUrl,
        gender: demographics.gender,
        birthDate: demographics.birthDate ?? undefined,
      })
      setUser(res.data.data!)
      toast.success('Профиль обновлён')
      router.push('/profile')
    } catch (err) {
      toast.error(extractError(err, 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">
      <div className="mb-4 flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
          aria-label="Назад"
          className="shrink-0"
        >
          <ArrowLeft size={18} />
        </Button>
        <h1 className="font-display text-xl font-semibold text-foreground">
          Редактировать профиль
        </h1>
      </div>

      <Card variant="flat" padding="lg" className="space-y-5">
        <AvatarUpload
          currentUrl={avatarUrl}
          onUploaded={setAvatarUrl}
          shape="circle"
          size="md"
          label="Фото профиля"
        />

        <div className="space-y-2">
          {/* eslint-disable-next-line jsx-a11y/label-has-for */}
          <label htmlFor="profile-name-input" className="block text-sm font-medium text-foreground">
            <span>Имя</span>
            <Input
              id="profile-name-input"
              data-testid="profile-name-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ваше имя"
              aria-label="Имя"
              maxLength={100}
              className="mt-2"
              error={nameError}
              errorId="profile-name-error"
            />
          </label>
          {/* announce={false}: recomputed on every keystroke. */}
          <FormError id="profile-name-error" announce={false} className="text-xs">
            {nameError}
          </FormError>
          <p className="text-xs text-text-muted">
            Это имя видят мастера в записи. Ваш телефон и email скрыты до подтверждения брони.
          </p>
        </div>

        <DemographicsStep value={demographics} onChange={setDemographics} />

        <div className="pt-2">
          {/* Save is disabled on an empty name or an under-18 birth date, and
              both reasons are already stated where the user is looking: the
              name error sits on the name field, and DemographicsStep renders
              the age rule under the date field. No blocker line here — an
              inline one repeated the age sentence verbatim on the same screen. */}
          <Button
            data-testid="profile-edit-save-btn"
            onClick={onSave}
            disabled={saving || !name.trim() || !demographics.birthDateValid}
            className="w-full"
          >
            <Save size={16} className="mr-2" />
            {saving ? 'Сохраняем...' : 'Сохранить'}
          </Button>
        </div>
      </Card>
    </div>
  )
}

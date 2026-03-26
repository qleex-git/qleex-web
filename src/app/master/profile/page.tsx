'use client'

import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { mastersApi } from '@/lib/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SlugEditor } from '@/components/master/SlugEditor'
import { ProfileCompleteness } from '@/components/master/ProfileCompleteness'
import { FALLBACK_CITIES } from '@/stores/city'
import { useCities } from '@/hooks/useCities'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { useAuthStore } from '@/stores/auth'
import { DeleteAccountDialog } from '@/components/shared/DeleteAccountDialog'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'
import { DataExportButton } from '@/components/shared/DataExportButton'
import { normalizeSocialHandle } from '@/lib/social'
import { Download, Trash2, HelpCircle, ChevronRight } from 'lucide-react'
import Link from 'next/link'

// cityNames populated from useCities() in component body

const schema = z.object({
  displayName: z.string().min(1, 'Введите имя'),
  bio: z.string().optional(),
  city: z.string().min(1, 'Выберите город'),
  avatarUrl: z.string().url('Некорректный URL').optional().or(z.literal('')),
  cancellationWindowHours: z.number().int().min(0, 'Минимум 0').max(168, 'Максимум 168'),
  socialInstagram: z.string().max(100).optional().or(z.literal('')),
  socialTiktok: z.string().max(100).optional().or(z.literal('')),
  minAdvanceMinutes: z.union([
    z.number().int().min(0, 'Минимум 0').max(10080, 'Максимум 10080'),
    z.nan().transform(() => undefined),
  ]).optional(),
  maxAdvanceDays: z.union([
    z.number().int().min(1, 'Минимум 1').max(365, 'Максимум 365'),
    z.nan().transform(() => undefined),
  ]).optional(),
})

type FormData = z.infer<typeof schema>

export default function MasterProfilePage() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const { data: cities = FALLBACK_CITIES } = useCities()
  const cityNames = cities.map((c) => c.name)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
  })

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  useEffect(() => {
    if (profile) {
      reset({
        displayName: profile.displayName,
        bio: profile.bio ?? '',
        city: profile.city,
        avatarUrl: profile.avatarUrl ?? '',
        cancellationWindowHours: profile.cancellationWindowHours ?? 24,
        socialInstagram: profile.socialInstagram ?? '',
        socialTiktok: profile.socialTiktok ?? '',
        minAdvanceMinutes: profile.minAdvanceMinutes ?? 120,
        maxAdvanceDays: profile.maxAdvanceDays ?? 90,
      })
    }
  }, [profile, reset])

  const save = useMutation({
    mutationFn: (data: FormData) => {
      const matchedCity = cities.find((c) => c.name === data.city)
      const payload = {
        displayName: data.displayName,
        bio: data.bio || undefined,
        city: data.city,
        cityId: matchedCity?.id,
        avatarUrl: data.avatarUrl || undefined,
        cancellationWindowHours: data.cancellationWindowHours,
        socialInstagram: normalizeSocialHandle(data.socialInstagram) || undefined,
        socialTiktok: normalizeSocialHandle(data.socialTiktok) || undefined,
        minAdvanceMinutes: data.minAdvanceMinutes ?? undefined,
        maxAdvanceDays: data.maxAdvanceDays ?? undefined,
      }
      return profile
        ? mastersApi.updateProfile(payload)
        : mastersApi.createProfile(payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Профиль сохранён')
    },
    onError: (err) => handleMutationError(err),
  })

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-lg">
        <Skeleton className="h-8 w-40" />
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}
      </div>
    )
  }

  return (
    <div className="max-w-lg space-y-6">
      {user && <PendingDeletionBanner user={user} />}

      <div>
        <h1 className="text-2xl font-bold">Мой профиль</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {profile ? 'Редактирование профиля мастера' : 'Создайте профиль мастера'}
        </p>
      </div>

      <form onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-4">
        <Field label="Имя / название" error={errors.displayName?.message}>
          <Input {...register('displayName')} placeholder="Анна Иванова" className="rounded-xl" />
        </Field>

        <Field label="Город" error={errors.city?.message}>
          <select
            {...register('city')}
            className="w-full rounded-xl border border-input bg-background px-3 h-11 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <option value="">Выберите город</option>
            {cityNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="О себе" error={errors.bio?.message}>
          <textarea
            {...register('bio')}
            placeholder="Расскажите о своём опыте и специализации..."
            rows={4}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 resize-none"
          />
        </Field>

        <Field label="Ссылка на фото профиля" error={errors.avatarUrl?.message}>
          <Input {...register('avatarUrl')} placeholder="https://..." className="rounded-xl" />
        </Field>

        <Field label="Окно бесплатной отмены (часы)" error={errors.cancellationWindowHours?.message}>
          <Input
            type="number" inputMode="numeric"
            {...register('cancellationWindowHours', { valueAsNumber: true })}
            min={0}
            max={168}
            placeholder="24"
            className="rounded-xl"
          />
          <p className="text-xs text-muted-foreground">
            0 — клиент может отменить в любое время без штрафа
          </p>
        </Field>

        <div className="pt-4 border-t">
          <h3 className="text-sm font-semibold mb-3">Социальные сети</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Instagram" error={errors.socialInstagram?.message}>
              <Input {...register('socialInstagram')} placeholder="@username" className="rounded-xl" />
            </Field>
            <Field label="TikTok" error={errors.socialTiktok?.message}>
              <Input {...register('socialTiktok')} placeholder="@username" className="rounded-xl" />
            </Field>
          </div>
        </div>

        <div className="pt-4 border-t">
          <h3 className="text-sm font-semibold mb-3">Параметры записи</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Мин. время до записи (мин)" error={errors.minAdvanceMinutes?.message}>
              <Input {...register('minAdvanceMinutes', { valueAsNumber: true })} type="number" inputMode="numeric" min={0} max={10080} placeholder="120" className="rounded-xl" />
              <p className="text-xs text-muted-foreground mt-0.5">Клиенты не смогут записаться менее чем за это время</p>
            </Field>
            <Field label="Макс. горизонт (дней)" error={errors.maxAdvanceDays?.message}>
              <Input {...register('maxAdvanceDays', { valueAsNumber: true })} type="number" inputMode="numeric" min={1} max={365} placeholder="90" className="rounded-xl" />
              <p className="text-xs text-muted-foreground mt-0.5">Максимальный горизонт записи вперёд</p>
            </Field>
          </div>
        </div>

        {profile && (
          <div className="pt-4 border-t">
            <h3 className="text-sm font-semibold mb-1">QR-код</h3>
            <p className="text-xs text-muted-foreground mb-3">Распечатайте для визитки или разместите в салоне</p>
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${process.env.NEXT_PUBLIC_API_URL}/api/v1/public/masters/${profile.id}/qr`}
                alt="QR-код профиля"
                className="size-32 rounded-lg border bg-white"
                loading="lazy"
              />
              <a
                href={`${process.env.NEXT_PUBLIC_API_URL}/api/v1/public/masters/${profile.id}/qr`}
                download="qleex-qr.png"
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted transition-colors"
              >
                <Download size={16} /> Скачать
              </a>
            </div>
          </div>
        )}

        <Button
          type="submit"
          className="w-full rounded-2xl h-11 font-semibold"
          disabled={save.isPending || (!isDirty && !!profile)}
        >
          {save.isPending ? 'Сохраняем...' : profile ? 'Сохранить изменения' : 'Создать профиль'}
        </Button>
      </form>

      {profile && profile.profileCompleteness != null && profile.profileCompleteness < 100 && (
        <ProfileCompleteness completeness={profile.profileCompleteness} profile={profile} />
      )}

      {profile && (
        <SlugEditor
          slug={profile.slug ?? null}
          onUpdated={() => qc.invalidateQueries({ queryKey: ['master', 'me'] })}
        />
      )}

      {/* Help */}
      <Link href="/master/tickets">
        <div className="rounded-2xl border bg-card px-5 py-4 flex items-center justify-between hover:bg-muted/40 transition-colors cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <HelpCircle size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium">Помощь</p>
              <p className="text-xs text-muted-foreground">Мои обращения в поддержку</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </div>
      </Link>

      <DataExportButton />

      {user?.status === 'ACTIVE' && (
        <DeleteAccountDialog
          trigger={
            <Button
              variant="outline"
              className="w-full rounded-2xl h-12 text-destructive border-destructive/20 hover:bg-destructive/5"
              data-testid="delete-account-trigger"
            >
              <Trash2 size={16} className="mr-2" />
              Удалить аккаунт
            </Button>
          }
        />
      )}
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

'use client'

import { useState, useEffect, useMemo } from 'react'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { buildProfileSchema, type ProfileFormData } from './schema'
import { mastersApi } from '@/lib/api'
import { SlugEditor } from '@/components/master/SlugEditor'
import { ProfileCompleteness } from '@/components/master/ProfileCompleteness'
import { FALLBACK_CITIES } from '@/stores/city'
import { useCities } from '@/hooks/useCities'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { useAuthStore } from '@/stores/auth'
import { DeleteAccountDialog } from '@/components/shared/DeleteAccountDialog'
import { DeleteProfileDialog } from '@/components/shared/DeleteProfileDialog'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'
import { PendingProfileDeletionBanner } from '@/components/shared/PendingProfileDeletionBanner'
import { DataExportButton } from '@/components/shared/DataExportButton'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { normalizeSocialHandle } from '@/lib/social'
import { Section, Field, FormInput, FormTextarea } from '@/components/master/MasterForm'
import { ProfileTypeSelector, type ProfileType } from '@/components/master/ProfileTypeSelector'
import { AddressInput } from '@/components/master/AddressInput'
import { LocationPicker } from '@/components/location/LocationPicker'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Location } from '@/lib/location/types'
import { Download, Trash2, HelpCircle, ChevronRight, ChevronDown, Instagram, Music2, Building2, User as UserIcon, ArrowRightLeft, Send, Globe, MapPin, ExternalLink } from 'lucide-react'
import { ALL_SPECIALIZATIONS, SPECIALIZATIONS_BY_CATEGORY } from '@/lib/master-specializations'
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent,
  AlertDialogHeader, AlertDialogTitle, AlertDialogDescription,
  AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { AvatarUpload } from '@/components/ui/AvatarUpload'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type FormData = ProfileFormData

const FORM_ID = 'master-profile-form'

/** Map the picker's broader geoSource set onto the master form's enum. */
function normalizeGeoSource(source: Location['geoSource']): FormData['geoSource'] {
  switch (source) {
    case 'DADATA':
    case 'GEOCODER_REVERSE':
    // An admin-fixed point is trusted — map to GEOCODER, not MANUAL (which would
    // re-flag the address for verification and lose its VERIFIED status).
    case 'ADMIN_OVERRIDE':
      return 'GEOCODER'
    case 'BROWSER':
      return 'BROWSER'
    case 'IMPORT':
      return 'IMPORT'
    default:
      return 'MANUAL'
  }
}

export default function MasterProfilePage() {
  const qc = useQueryClient()
  const { user, setUser } = useAuthStore()
  const { data: cities = FALLBACK_CITIES } = useCities()
  const cityNames = cities.map((c) => c.name)
  const [profileType, setProfileType] = useState<ProfileType | null>(null)
  const [mapOpen, setMapOpen] = useState(false)

  // displayName is the single source of truth for the master's name (mirrored
  // onto the account name on save); freely editable, no containment rule.
  const schema = useMemo(() => buildProfileSchema(), [])

  const { data: profile, isFetched } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isDirty } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  // Specialization chips are scoped to the categories the master actually
  // offers (derived from their services), matching the onboarding picker — a
  // hair master shouldn't be able to self-tag "Лазерная эпиляция" and pollute
  // the HAIR_REMOVAL catalog filter. Fall back to the full list when the master
  // has no services yet (they aren't catalog-filterable until they add one).
  const specOptions = useMemo(() => {
    const cats = new Set((profile?.services ?? []).map((s) => s.category).filter(Boolean))
    if (cats.size === 0) return ALL_SPECIALIZATIONS
    return [...cats].flatMap((c) => SPECIALIZATIONS_BY_CATEGORY[c as keyof typeof SPECIALIZATIONS_BY_CATEGORY] ?? [])
  }, [profile?.services])

  // Initialize the form from server data (or registration name when no profile yet). Reacts ONLY to
  // the data-load signals (profile / isFetched) — NOT to user?.name or isDirty, which are read as
  // current values: making them deps would re-run reset() after setUser/edits and clobber the form
  // (or flicker the stale cached profile). The isDirty guard protects an in-progress edit from a
  // background refetch.
  useEffect(() => {
    if (isDirty) return
    if (profile) {
      reset({
        // displayName is the master's single source of truth; fall back to the registration name if empty.
        displayName: profile.displayName || user?.name || '', bio: profile.bio ?? '', city: profile.city,
        address: profile.address ?? '', avatarUrl: profile.avatarUrl ?? '', cancellationWindowHours: profile.cancellationWindowHours ?? 24,
        latitude: profile.latitude ?? undefined, longitude: profile.longitude ?? undefined,
        socialInstagram: profile.socialInstagram ?? '', socialTiktok: profile.socialTiktok ?? '',
        socialVk: profile.socialVk ?? '', socialTelegram: profile.socialTelegram ?? '', website: profile.website ?? '',
        workingSince: profile.workingSince ?? undefined, tags: profile.specializationTags ?? [],
        minAdvanceMinutes: profile.minAdvanceMinutes ?? 120, maxAdvanceDays: profile.maxAdvanceDays ?? 90,
      })
    } else if (isFetched) {
      // No profile yet (master creating it from this page rather than onboarding) — prefill the name
      // from registration. Keep every controlled field present (empty) so RHF owns them all and the
      // city <select> / inputs don't go uncontrolled → controlled.
      reset({
        displayName: user?.name ?? '', bio: '', city: '', address: '', avatarUrl: '',
        socialInstagram: '', socialTiktok: '', socialVk: '', socialTelegram: '', website: '',
        cancellationWindowHours: 24, minAdvanceMinutes: 120, maxAdvanceDays: 90, tags: [],
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- user?.name/isDirty intentionally read, not tracked (see comment above)
  }, [profile, isFetched, reset])

  const save = useMutation({
    mutationFn: (data: FormData) => {
      const matchedCity = cities.find((c) => c.name === data.city)
      const payload = {
        displayName: data.displayName, bio: data.bio || undefined, city: data.city, cityId: matchedCity?.id,
        address: data.address || undefined, avatarUrl: data.avatarUrl || undefined, cancellationWindowHours: data.cancellationWindowHours,
        latitude: data.latitude ?? undefined, longitude: data.longitude ?? undefined, geoSource: data.geoSource ?? undefined,
        socialInstagram: normalizeSocialHandle(data.socialInstagram) || undefined,
        socialTiktok: normalizeSocialHandle(data.socialTiktok) || undefined,
        socialVk: normalizeSocialHandle(data.socialVk) || undefined,
        socialTelegram: normalizeSocialHandle(data.socialTelegram) || undefined,
        website: data.website?.trim() || undefined,
        workingSince: data.workingSince ?? undefined,
        tags: data.tags ?? [],
        minAdvanceMinutes: data.minAdvanceMinutes ?? undefined, maxAdvanceDays: data.maxAdvanceDays ?? undefined,
      }
      return profile
        ? mastersApi.updateProfile(payload)
        : mastersApi.createProfile({ ...payload, profileType: profileType ?? undefined })
    },
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      // displayName is the master's single source of truth; the backend mirrors it onto the account
      // name, so refresh the cached store too — updates the left sidebar / TopBar without a re-login.
      if (user && vars.displayName && vars.displayName !== user.name) {
        setUser({ ...user, name: vars.displayName })
      }
      // Mark the form pristine at the just-saved values so the save bar hides and a later
      // background refetch doesn't re-reset over the same data.
      reset(vars)
      toast.success('Профиль сохранён')
    },
    onError: (err) => handleMutationError(err),
  })

  const switchType = useMutation({
    mutationFn: (newType: 'INDIVIDUAL' | 'SALON_OWNER') => {
      if (!profile) return Promise.reject()
      // updateProfile is FULL-REPLACE, not PATCH: any field omitted here is
      // cleared. Send a complete snapshot from the loaded profile so flipping
      // the type doesn't wipe address/socials/specialization/booking-window.
      const matchedCity = cities.find((c) => c.name === profile.city)
      return mastersApi.updateProfile({
        displayName: profile.displayName,
        bio: profile.bio || undefined,
        city: profile.city,
        cityId: matchedCity?.id,
        address: profile.address || undefined,
        avatarUrl: profile.avatarUrl || undefined,
        cancellationWindowHours: profile.cancellationWindowHours ?? undefined,
        latitude: profile.latitude ?? undefined,
        longitude: profile.longitude ?? undefined,
        socialInstagram: profile.socialInstagram || undefined,
        socialTiktok: profile.socialTiktok || undefined,
        socialVk: profile.socialVk || undefined,
        socialTelegram: profile.socialTelegram || undefined,
        website: profile.website || undefined,
        workingSince: profile.workingSince ?? undefined,
        tags: profile.specializationTags ?? [],
        minAdvanceMinutes: profile.minAdvanceMinutes ?? undefined,
        maxAdvanceDays: profile.maxAdvanceDays ?? undefined,
        profileType: newType,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      qc.invalidateQueries({ queryKey: ['salon', 'me'] })
      // Public catalog key is ['masters', normalized, listingType] — see
      // useMasters.ts. The earlier ['masters-list'] key matched nothing,
      // so the catalog cache stayed stale after a profile-type change.
      qc.invalidateQueries({ queryKey: ['masters'] })
      toast.success('Тип профиля изменён')
    },
    onError: (err) => handleMutationError(err),
  })

  // Gate on isFetched (monotonic), NOT isLoading: a child section
  // (MasterProfileLifecycleSection) shares this exact ['master','me'] query, and
  // a no-profile master's 404 makes isLoading toggle on every refetch → skeleton
  // unmounts the children → remount → refetch → storm. isFetched stays true after
  // the first settle, so the page renders once and stays. (Same fix as the dashboard.)
  if (!isFetched) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 rounded-lg bg-muted animate-pulse" />
        <div className="rounded-2xl border border-border-rest bg-white p-6 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-11 w-full rounded-xl bg-muted animate-pulse" />)}
        </div>
      </div>
    )
  }

  const showSaveBar = isDirty || (!profile && !!profileType)
  const saveDisabled = save.isPending || (!isDirty && !!profile) || (!profile && !profileType)
  const publicSlug = profile?.slug ?? profile?.id

  return (
    // pb-28 keeps the sticky save bar from covering the last section.
    <div className="space-y-5 max-w-3xl pb-28">
      {user && <PendingDeletionBanner user={user} />}

      {/* ═══ Header ═══ */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-bold text-foreground">Мой профиль</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {profile ? 'Так вас увидят клиенты — здесь можно всё изменить' : 'Создайте профиль, чтобы принимать записи'}
          </p>
        </div>
        {profile && publicSlug && (
          <CrossDomainLink
            targetCtx="client"
            path={`/masters/${publicSlug}`}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-border-rest bg-white px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            <ExternalLink size={15} /> Открыть профиль
          </CrossDomainLink>
        )}
      </div>

      {profile && profile.profileCompleteness != null && profile.profileCompleteness < 100 && (
        <ProfileCompleteness completeness={profile.profileCompleteness} profile={profile} />
      )}

      <form id={FORM_ID} onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-5">

        {/* ═══ Тип профиля (только при создании) ═══ */}
        {!profile && (
          <Section title="Тип профиля" description="Выберите как вы хотите работать">
            <ProfileTypeSelector value={profileType} onChange={setProfileType} />
          </Section>
        )}

        {/* ═══ Основное — фото + имя + описание (то, что увидят клиенты) ═══ */}
        <Section title="Основное" description="Фото, имя и описание — то, что клиенты видят первым">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <AvatarUpload
              currentUrl={watch('avatarUrl')}
              onUploaded={(url) => setValue('avatarUrl', url, { shouldDirty: true })}
              label="Фото профиля"
              size="md"
              className="shrink-0"
            />
            <div className="flex-1 min-w-0">
              <Field
                label="Имя / название"
                error={errors.displayName?.message}
                required
                hint="Это имя увидят клиенты — оно же отображается в меню слева"
              >
                <FormInput {...register('displayName')} placeholder="Анна Иванова" error={!!errors.displayName} />
              </Field>
            </div>
          </div>

          <Field label="О себе" error={errors.bio?.message} hint="Опыт, специализация, чем вы отличаетесь">
            <FormTextarea {...register('bio')} placeholder="Расскажите о своём опыте и специализации..." rows={4} />
          </Field>
        </Section>

        {/* ═══ Местоположение ═══ */}
        <Section title="Местоположение" description="Город и адрес — клиенты увидят их в профиле и на карте">
          <Field label="Город" error={errors.city?.message} required>
            <div className="relative">
              <select
                {...register('city')}
                className={cn(
                  'h-11 w-full appearance-none rounded-xl border bg-surface-base pl-4 pr-10 text-[14px] text-foreground outline-none transition-colors',
                  'focus:border-primary focus:ring-2 focus:ring-primary/10',
                  errors.city ? 'border-state-error' : 'border-border-rest',
                )}
              >
                <option value="">Выберите город</option>
                {cityNames.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            </div>
          </Field>

          <Field label="Адрес" error={errors.address?.message} required hint="Клиенты увидят адрес в вашем профиле">
            <AddressInput
              key={profile?.id ?? 'new'}
              value={watch('address') ?? ''}
              onChange={(val, lat, lng) => {
                setValue('address', val, { shouldDirty: true, shouldValidate: true })
                if (lat != null && lng != null) {
                  setValue('latitude', lat, { shouldDirty: true })
                  setValue('longitude', lng, { shouldDirty: true })
                  setValue('geoSource', 'GEOCODER', { shouldDirty: true })
                } else {
                  // Free-form typing — clear stale coordinates
                  setValue('latitude', undefined, { shouldDirty: true })
                  setValue('longitude', undefined, { shouldDirty: true })
                  setValue('geoSource', undefined, { shouldDirty: true })
                }
              }}
              error={!!errors.address}
              cityHint={watch('city') || undefined}
            />
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
            >
              <MapPin size={15} /> Уточнить на карте
            </button>
            {watch('latitude') == null && (watch('address')?.length ?? 0) > 0 && (
              <p className="mt-1.5 text-[12px] text-muted-foreground">
                Адрес без точки на карте — мы проверим его вручную. Уточните на карте, чтобы он появился у клиентов сразу.
              </p>
            )}
            {profile?.addressVerification === 'NEEDS_VERIFICATION' && (
              <p className="mt-1.5 text-[12px] text-amber-600">
                Адрес на проверке — мы сверим его вручную, обычно это занимает до 1 дня.
              </p>
            )}
          </Field>

          <Dialog open={mapOpen} onOpenChange={setMapOpen}>
            <DialogContent className="max-w-lg p-0">
              <DialogHeader className="px-5 pt-5">
                <DialogTitle>Укажите адрес на карте</DialogTitle>
              </DialogHeader>
              {mapOpen && (
                <LocationPicker
                  context="master_profile_edit"
                  arrivalIntent="studio"
                  initial={{
                    displayAddress: watch('address') || undefined,
                    lat: watch('latitude') ?? undefined,
                    lng: watch('longitude') ?? undefined,
                  }}
                  onConfirm={(loc: Location) => {
                    setValue('address', loc.displayAddress, { shouldDirty: true, shouldValidate: true })
                    if (loc.lat != null && loc.lng != null) {
                      setValue('latitude', loc.lat, { shouldDirty: true })
                      setValue('longitude', loc.lng, { shouldDirty: true })
                      setValue('geoSource', normalizeGeoSource(loc.geoSource), { shouldDirty: true })
                    } else {
                      setValue('latitude', undefined, { shouldDirty: true })
                      setValue('longitude', undefined, { shouldDirty: true })
                      setValue('geoSource', undefined, { shouldDirty: true })
                    }
                    setMapOpen(false)
                  }}
                  onCancel={() => setMapOpen(false)}
                />
              )}
            </DialogContent>
          </Dialog>
        </Section>

        {/* ═══ Специализация и опыт ═══ */}
        <Section title="Специализация и опыт" description="Повышают доверие и помогают клиентам вас найти">
          <Field label="Специализация">
            <div className="flex flex-wrap gap-2">
              {(() => {
                // Show the scoped options + any already-selected tag that's
                // outside the current categories, so legacy cross-category tags
                // stay visible and removable.
                const selected = watch('tags') ?? []
                const keys = new Set(specOptions.map((o) => o.key))
                const extras = ALL_SPECIALIZATIONS.filter((o) => selected.includes(o.key) && !keys.has(o.key))
                return [...specOptions, ...extras]
              })().map((opt) => {
                const on = (watch('tags') ?? []).includes(opt.key)
                return (
                  <button
                    type="button"
                    key={opt.key}
                    onClick={() => {
                      const cur = watch('tags') ?? []
                      setValue('tags', on ? cur.filter((k) => k !== opt.key) : (cur.length >= 12 ? cur : [...cur, opt.key]), { shouldDirty: true })
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-[13px] transition-colors',
                      on ? 'border-primary bg-primary/8 text-primary' : 'border-border-rest text-foreground/70 hover:bg-surface-tinted',
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </Field>
          <Field label="Работаю с (год)" error={errors.workingSince?.message}>
            <FormInput
              type="number"
              digitsOnly
              {...register('workingSince', { setValueAs: (v) => (v === '' || v == null ? undefined : Number(v)) })}
              placeholder={`Например, ${new Date().getFullYear() - 5}`}
              className="max-w-[180px]"
            />
          </Field>
        </Section>

        {/* ═══ Социальные сети ═══ */}
        <Section title="Социальные сети" description="Клиенты смогут перейти в ваши соцсети">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Instagram" error={errors.socialInstagram?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Instagram size={16} />
                </div>
                <FormInput {...register('socialInstagram')} placeholder="username" className="pl-10" />
              </div>
            </Field>
            <Field label="TikTok" error={errors.socialTiktok?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Music2 size={16} />
                </div>
                <FormInput {...register('socialTiktok')} placeholder="username" className="pl-10" />
              </div>
            </Field>
            <Field label="VK" error={errors.socialVk?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted-foreground">VK</div>
                <FormInput {...register('socialVk')} placeholder="username или id" className="pl-10" />
              </div>
            </Field>
            <Field label="Telegram" error={errors.socialTelegram?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Send size={16} />
                </div>
                <FormInput {...register('socialTelegram')} placeholder="username" className="pl-10" />
              </div>
            </Field>
            <Field label="Сайт" error={errors.website?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Globe size={16} />
                </div>
                <FormInput {...register('website')} placeholder="example.com" className="pl-10" />
              </div>
            </Field>
          </div>
        </Section>

        {/* ═══ Параметры записи ═══ */}
        <Section title="Параметры записи" description="Настройки бронирования и отмены">
          <Field label="Окно бесплатной отмены" error={errors.cancellationWindowHours?.message} hint="0 — клиент может отменить в любое время">
            <div className="relative">
              <FormInput
                type="number"
                inputMode="numeric"
                digitsOnly
                {...register('cancellationWindowHours', { valueAsNumber: true })}
                min={0} max={168}
                placeholder="24"
                error={!!errors.cancellationWindowHours}
                className="pr-20"
              />
              <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">часов</span>
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Мин. время до записи" error={errors.minAdvanceMinutes?.message} hint="Клиенты не смогут записаться менее чем за это время">
              <div className="relative">
                <FormInput
                  {...register('minAdvanceMinutes', { valueAsNumber: true })}
                  type="number" inputMode="numeric" digitsOnly
                  min={0} max={10080} placeholder="120"
                  error={!!errors.minAdvanceMinutes}
                  className="pr-16"
                />
                <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">мин</span>
              </div>
            </Field>
            <Field label="Макс. горизонт записи" error={errors.maxAdvanceDays?.message} hint="На сколько дней вперёд доступна запись">
              <div className="relative">
                <FormInput
                  {...register('maxAdvanceDays', { valueAsNumber: true })}
                  type="number" inputMode="numeric" digitsOnly
                  min={1} max={365} placeholder="90"
                  error={!!errors.maxAdvanceDays}
                  className="pr-18"
                />
                <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">дней</span>
              </div>
            </Field>
          </div>
        </Section>

        {/* ═══ Тип профиля (при редактировании — структурная настройка, ниже) ═══ */}
        {profile && (
          <Section title="Тип профиля" description="Определяет как вы работаете на платформе">
            <div className="flex items-center justify-between rounded-xl border border-border-rest bg-surface-tinted/50 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-xl',
                  profile.profileType === 'SALON_OWNER'
                    ? 'bg-primary/10 text-primary'
                    : 'bg-surface-tinted text-muted-foreground',
                )}>
                  {profile.profileType === 'SALON_OWNER' ? <Building2 size={18} /> : <UserIcon size={18} />}
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-foreground">
                    {profile.profileType === 'SALON_OWNER' ? 'Владелец салона' : 'Индивидуальный мастер'}
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {profile.profileType === 'SALON_OWNER'
                      ? 'Управляете салоном и командой мастеров'
                      : 'Принимаете записи самостоятельно'}
                  </p>
                </div>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    disabled={switchType.isPending}
                    className="flex items-center gap-1.5 rounded-xl border border-border-rest px-3 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-white hover:text-foreground disabled:opacity-50"
                  >
                    <ArrowRightLeft size={13} />
                    Сменить
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {profile.profileType === 'SALON_OWNER'
                        ? 'Переключиться на индивидуальный профиль?'
                        : 'Стать владельцем салона?'}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {profile.profileType === 'SALON_OWNER'
                        ? 'Салон будет деактивирован. Данные сохранятся и смогут быть восстановлены позже.'
                        : 'Будет создан салон для вашего профиля. В салоне вы сможете управлять мастерами и расписанием.'}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Отмена</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => switchType.mutate(
                        profile.profileType === 'SALON_OWNER' ? 'INDIVIDUAL' : 'SALON_OWNER'
                      )}
                    >
                      {profile.profileType === 'SALON_OWNER' ? 'Переключить' : 'Создать салон'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </Section>
        )}
      </form>

      {/* ═══ Поделиться профилем: QR + короткая ссылка ═══ */}
      {profile && (
        <>
          <Section title="QR-код" description="Распечатайте для визитки или разместите в салоне">
            <div className="flex items-center gap-5">
              {/* F22 — QR routed through the BFF proxy `/api/masters/[id]/qr`
                  (see src/app/api/masters/[id]/qr/route.ts). Decouples the
                  frontend bundle from the backend host (re-domain / firewall
                  change is a server-side flip, not a frontend redeploy),
                  avoids cross-origin CORS preflight on every cache miss, and
                  stays compatible with the narrower `img-src 'self'` CSP
                  that Wave 7 F12 is observing toward. `unoptimized` retained
                  so next/image's loading/error semantics still apply
                  without the Image Optimizer round-trip. */}
              <Image
                src={`/api/masters/${profile.id}/qr`}
                alt="QR-код профиля"
                width={112}
                height={112}
                unoptimized
                className="size-28 rounded-xl border border-border-rest bg-white"
              />
              <div className="space-y-2">
                <a
                  href={`${process.env.NEXT_PUBLIC_API_URL}/api/v1/public/masters/${profile.id}/qr`}
                  download="qleex-qr.png"
                  className="inline-flex items-center gap-2 rounded-xl border border-border-rest px-4 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
                >
                  <Download size={16} /> Скачать PNG
                </a>
                <p className="text-[12px] text-muted-foreground">Клиенты смогут отсканировать и перейти к записи</p>
              </div>
            </div>
          </Section>

          <SlugEditor slug={profile.slug ?? null} onUpdated={() => qc.invalidateQueries({ queryKey: ['master', 'me'] })} />
        </>
      )}

      {/* ═══ Управление: помощь, экспорт, статус и удаление ═══ */}
      <div className="space-y-3 pt-2">
        <Link href="/master/tickets">
          <div className="rounded-2xl border border-border-rest bg-white px-5 py-4 flex items-center justify-between transition-colors hover:bg-surface-tinted/50 cursor-pointer">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/8">
                <HelpCircle size={18} className="text-primary" />
              </div>
              <div>
                <p className="text-[14px] font-medium text-foreground">Помощь</p>
                <p className="text-[12px] text-muted-foreground">Обращения в поддержку</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-muted-foreground" />
          </div>
        </Link>

        <DataExportButton />

        {/* ═══ MASTER PROFILE LIFECYCLE ═══ */}
        <MasterProfileLifecycleSection />

        {user?.status === 'ACTIVE' && (
          <DeleteAccountDialog
            trigger={
              <button
                data-testid="delete-account-trigger"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-state-error/20 py-3 text-[14px] font-medium text-state-error transition-colors hover:bg-state-error/5"
              >
                <Trash2 size={16} /> Удалить аккаунт
              </button>
            }
          />
        )}
      </div>

      {/* ═══ Sticky save bar — appears only when there are unsaved changes ═══
          Offset under the 208px desktop sidebar; sits above the mobile bottom nav. Inner content
          matches the layout's max-w-6xl / px so it lines up with the page. */}
      {showSaveBar && (
        <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-h)+var(--sai-bottom))] z-40 border-t border-border-rest bg-white/95 backdrop-blur-sm md:bottom-0 md:left-[208px]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
            <p className="hidden text-[13px] text-muted-foreground sm:block">
              {profile ? 'Есть несохранённые изменения' : 'Заполните профиль и сохраните'}
            </p>
            <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
              {profile && isDirty && (
                <button
                  type="button"
                  onClick={() => reset()}
                  disabled={save.isPending}
                  className="rounded-xl border border-border-rest px-4 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-50"
                >
                  Отменить
                </button>
              )}
              <button
                type="submit"
                form={FORM_ID}
                disabled={saveDisabled}
                className="rounded-xl bg-primary px-6 py-2.5 text-[14px] font-bold text-white shadow-sm transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {save.isPending ? 'Сохраняем...' : profile ? 'Сохранить изменения' : 'Создать профиль'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MasterProfileLifecycleSection() {
  const qc = useQueryClient()
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
  })

  const deactivate = useMutation({
    mutationFn: mastersApi.deactivateProfile,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Профиль приостановлен') },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Ошибка') },
  })

  const activate = useMutation({
    mutationFn: mastersApi.activateProfile,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Профиль возобновлён') },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Ошибка') },
  })

  if (!profile) return null

  const hasDeletionPending = profile.deletionRequestedAt != null && profile.deletionFinalizedAt == null
  const deletionScheduledAt = hasDeletionPending && profile.deletionRequestedAt
    ? new Date(new Date(profile.deletionRequestedAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
    : null

  return (
    <div className="space-y-3">
      {/* Pending deletion banner */}
      {hasDeletionPending && deletionScheduledAt && (
        <PendingProfileDeletionBanner
          scheduledAt={deletionScheduledAt}
          entityLabel="профиль мастера"
          restoreFn={mastersApi.restoreProfile}
          queryKeysToInvalidate={[['master', 'me']]}
        />
      )}

      {/* Pause toggle */}
      {!hasDeletionPending && (
        <div className="rounded-2xl border border-border-rest bg-white p-4 flex items-center justify-between">
          <div>
            <p className="text-[14px] font-medium text-foreground">
              {profile.isActive ? 'Профиль активен' : 'Профиль приостановлен'}
            </p>
            <p className="text-[12px] text-foreground/50">
              {profile.isActive
                ? 'Профиль виден в каталоге, слоты доступны для записи'
                : 'Профиль скрыт из каталога, новые записи недоступны'}
            </p>
          </div>
          <button
            onClick={() => profile.isActive ? deactivate.mutate() : activate.mutate()}
            disabled={deactivate.isPending || activate.isPending}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors disabled:opacity-50 ${
              profile.isActive
                ? 'border border-border-rest text-foreground/60 hover:bg-surface-tinted'
                : 'bg-primary text-white hover:bg-primary/90'
            }`}
          >
            {profile.isActive ? 'Приостановить' : 'Возобновить'}
          </button>
        </div>
      )}

      {/* Delete profile */}
      {!hasDeletionPending && (
        <DeleteProfileDialog
          trigger={
            <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-state-error/20 py-3 text-[13px] font-medium text-state-error/60 transition-colors hover:bg-state-error/5">
              Удалить профиль мастера
            </button>
          }
          title="Удалить профиль мастера"
          description="Профиль будет удалён через 30 дней. За это время можно отменить удаление. Все данные профиля, портфолио и расписание будут удалены безвозвратно."
          mutationFn={mastersApi.requestProfileDeletion}
          queryKeysToInvalidate={[['master', 'me']]}
          successMessage="Удаление профиля запланировано. Можно отменить в течение 30 дней."
        />
      )}
    </div>
  )
}

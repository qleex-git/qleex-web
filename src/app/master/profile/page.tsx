'use client'

import { useState, useEffect, useMemo } from 'react'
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
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { track } from '@/lib/analytics'
import { normalizeSocialHandle } from '@/lib/social'
import { Section, Field, FormInput, FormTextarea } from '@/components/master/MasterForm'
import { ProfileTypeSelector, type ProfileType } from '@/components/master/ProfileTypeSelector'
import { ProfileTypeSwitchDialog } from '@/components/master/ProfileTypeSwitchDialog'
import { MasterAddressPicker } from '@/components/master/MasterAddressPicker'
import type { AccessNotes } from '@/lib/location/types'
import { ChevronDown, Instagram, Music2, Send, Globe, ExternalLink, Clock, AlertCircle, Ban } from 'lucide-react'
import { ALL_SPECIALIZATIONS, SPECIALIZATIONS_BY_CATEGORY } from '@/lib/master-specializations'
import { AvatarUpload } from '@/components/ui/AvatarUpload'
import { revalidatePublicProfile } from '@/lib/revalidate-profile'
import { cn } from '@/lib/utils'

type FormData = ProfileFormData

/** Backend accessNotes is Record<string, string | null>; keep only non-empty
 *  string values so the RHF field / payload stays a clean Record<string,string>. */
function notesFromProfile(raw: Record<string, unknown> | null | undefined): Record<string, string> | undefined {
  if (!raw) return undefined
  const clean = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => typeof v === 'string' && v.trim() !== ''),
  ) as Record<string, string>
  return Object.keys(clean).length > 0 ? clean : undefined
}

const FORM_ID = 'master-profile-form'

import { normalizeGeoSourceForBackend as normalizeGeoSource } from '@/lib/location/geo-source'

export default function MasterProfilePage() {
  const qc = useQueryClient()
  const { user, setUser } = useAuthStore()
  const { data: cities = FALLBACK_CITIES } = useCities()
  const cityNames = cities.map((c) => c.name)
  const [profileType, setProfileType] = useState<ProfileType | null>(null)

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
        fiasId: profile.fiasId ?? undefined, kladrId: profile.kladrId ?? undefined,
        accessNotes: notesFromProfile(profile.accessNotes),
        serviceRadiusKm: profile.serviceRadiusKm ?? undefined,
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
        fiasId: data.fiasId ?? undefined, kladrId: data.kladrId ?? undefined,
        // {} clears arrival details (backend maps empty→null), {…} sets them,
        // undefined preserves — all correct for a full-replace save.
        accessNotes: data.accessNotes ?? undefined,
        // Send explicit 0 (not undefined) so the master can turn off at-home; the
        // backend maps 0 → NULL. undefined would be omitted and preserve the old value.
        serviceRadiusKm: data.serviceRadiusKm ?? 0,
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
      // Flush the public /m/[slug] ISR cache so avatar/profile edits are visible
      // immediately instead of after the 5-min window. Prefer the slug from the
      // fresh response (covers first-time profile creation) over the loaded one.
      revalidatePublicProfile(_res?.data?.data?.slug ?? profile?.slug)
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

  // Profile-type switch (edit mode): selecting the inactive card opens a centered confirm dialog.
  const [switchTarget, setSwitchTarget] = useState<ProfileType | null>(null)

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
        fiasId: profile.fiasId ?? undefined,
        kladrId: profile.kladrId ?? undefined,
        accessNotes: notesFromProfile(profile.accessNotes),
        serviceRadiusKm: profile.serviceRadiusKm ?? undefined,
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
      setSwitchTarget(null)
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
    // Профиль tab content (the cabinet layout owns the title + tab nav + deletion banner).
    // pb-28 keeps the sticky save bar from covering the last section.
    <div className="space-y-5 max-w-3xl pb-28">
      {profile && publicSlug && (
        <div className="flex justify-end">
          <CrossDomainLink
            targetCtx="client"
            path={`/masters/${publicSlug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-rest bg-white px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            <ExternalLink size={15} /> Открыть профиль
          </CrossDomainLink>
        </div>
      )}

      {profile && profile.profileCompleteness != null && profile.profileCompleteness < 100 && (
        <ProfileCompleteness completeness={profile.profileCompleteness} profile={profile} />
      )}

      {profile && (
        <ModerationBanner
          status={profile.moderationStatus}
          reasonCategory={profile.moderationReasonCategory}
          reasonNote={profile.moderationReasonNote}
        />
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
            <MasterAddressPicker
              key={profile?.id ?? 'new'}
              value={watch('address') ?? ''}
              initialCoords={
                watch('latitude') != null && watch('longitude') != null
                  ? { lat: watch('latitude')!, lng: watch('longitude')! }
                  : null
              }
              cityHint={watch('city') || undefined}
              error={!!errors.address}
              needsVerification={profile?.addressVerification === 'NEEDS_VERIFICATION'}
              radiusKm={watch('serviceRadiusKm')}
              initialAccessNotes={(watch('accessNotes') ?? undefined) as AccessNotes | undefined}
              onChange={(r) => {
                setValue('address', r.address, { shouldDirty: true, shouldValidate: true })
                // Drop empty/undefined values so an all-blank form sends {} (clears).
                const notes = Object.fromEntries(
                  Object.entries(r.accessNotes ?? {}).filter(([, v]) => typeof v === 'string' && v.trim() !== ''),
                ) as Record<string, string>
                setValue('accessNotes', notes, { shouldDirty: true })
                if (r.lat != null && r.lng != null) {
                  setValue('latitude', r.lat, { shouldDirty: true })
                  setValue('longitude', r.lng, { shouldDirty: true })
                  setValue('geoSource', normalizeGeoSource(r.geoSource), { shouldDirty: true })
                  setValue('fiasId', r.fiasId, { shouldDirty: true })
                  setValue('kladrId', r.kladrId, { shouldDirty: true })
                } else {
                  setValue('latitude', undefined, { shouldDirty: true })
                  setValue('longitude', undefined, { shouldDirty: true })
                  setValue('geoSource', undefined, { shouldDirty: true })
                  setValue('fiasId', undefined, { shouldDirty: true })
                  setValue('kladrId', undefined, { shouldDirty: true })
                }
              }}
            />
          </Field>

          <Field
            label="Выезд к клиенту"
            hint="Радиус выезда от вашего адреса в км. 0 — не выезжаю. Зона показывается на карте и в профиле."
          >
            <input
              type="number"
              min={0}
              max={200}
              step={1}
              placeholder="0"
              {...register('serviceRadiusKm', { valueAsNumber: true })}
              className="w-32 rounded-xl border border-border-rest bg-white px-3.5 py-2.5 text-[15px] outline-none focus:border-primary"
            />
          </Field>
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

        {/* ═══ Тип профиля (редактирование — выбор другой карточки открывает подтверждение) ═══ */}
        {profile && (
          <Section title="Тип профиля" description="Определяет как вы работаете на платформе">
            <ProfileTypeSelector
              value={profile.profileType}
              onChange={(to) => { if (to !== profile.profileType) setSwitchTarget(to) }}
            />
          </Section>
        )}
      </form>

      {/* Centered confirmation for the structural profile-type switch. */}
      <ProfileTypeSwitchDialog
        target={switchTarget}
        isPending={switchType.isPending}
        onCancel={() => setSwitchTarget(null)}
        onConfirm={() => {
          if (!switchTarget) return
          track('mode_switch', { to: switchTarget })
          switchType.mutate(switchTarget)
        }}
      />

      {/* Короткая ссылка профиля. The QR + share assets live on the Продвижение hub (/promote);
          here we keep only the vanity-URL editor, which is a profile-identity concern. */}
      {profile && (
        <SlugEditor slug={profile.slug ?? null} onUpdated={() => qc.invalidateQueries({ queryKey: ['master', 'me'] })} />
      )}

      {/* Account management (help / export / pause / delete) now lives in the Приватность tab. */}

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

// Rejection-category code → Russian label (mirrors the admin moderation taxonomy
// and the backend ModerationRejectionCategory enum).
const MODERATION_CATEGORY_LABELS: Record<string, string> = {
  PHOTO_QUALITY: 'Качество фото',
  STOCK_OR_NOT_OWN_PHOTO: 'Чужие/стоковые фото',
  CONTACT_INFO_IN_PROFILE: 'Контакты в профиле',
  INCOMPLETE_PROFILE: 'Неполный профиль',
  WRONG_CATEGORY: 'Неверная категория',
  INAPPROPRIATE_CONTENT: 'Недопустимый контент',
  PROHIBITED_OR_UNLICENSED_SERVICE: 'Запрещённая/нелицензир. услуга',
  SUSPECTED_FRAUD: 'Подозрение на мошенничество',
  OTHER: 'Другое',
}

/**
 * Cabinet-facing moderation status banner. Populated only on the master's own
 * private profile endpoint. APPROVED (or undefined, e.g. moderation off) renders
 * nothing — the profile is live.
 */
function ModerationBanner({
  status,
  reasonCategory,
  reasonNote,
}: {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED'
  reasonCategory?: string | null
  reasonNote?: string | null
}) {
  if (!status || status === 'APPROVED') return null

  if (status === 'PENDING') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex gap-3" data-testid="moderation-banner-pending">
        <Clock size={20} className="shrink-0 text-amber-600 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-800">Профиль на проверке</p>
          <p className="text-sm text-amber-700">
            Обычно проверяем в течение 1 рабочего дня. После одобрения профиль появится в каталоге.
            Вы можете продолжать редактировать профиль.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'REJECTED') {
    const categoryLabel = reasonCategory ? MODERATION_CATEGORY_LABELS[reasonCategory] ?? reasonCategory : null
    return (
      <div className="rounded-2xl border border-state-error/30 bg-state-error/5 p-4 flex gap-3" data-testid="moderation-banner-rejected">
        <AlertCircle size={20} className="shrink-0 text-state-error mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-state-error">Профиль отклонён</p>
          {categoryLabel && <p className="text-sm text-foreground">Причина: {categoryLabel}</p>}
          {reasonNote && <p className="text-sm text-text-muted">{reasonNote}</p>}
          <p className="text-sm text-state-error">
            Исправьте профиль и сохраните — он снова уйдёт на проверку.
          </p>
        </div>
      </div>
    )
  }

  // BLOCKED — terminal, no resubmit affordance.
  const categoryLabel = reasonCategory ? MODERATION_CATEGORY_LABELS[reasonCategory] ?? reasonCategory : null
  return (
    <div className="rounded-2xl border border-gray-300 bg-gray-100 p-4 flex gap-3" data-testid="moderation-banner-blocked">
      <Ban size={20} className="shrink-0 text-gray-600 mt-0.5" />
      <div className="space-y-1">
        <p className="font-semibold text-gray-800">Профиль заблокирован</p>
        {categoryLabel && <p className="text-sm text-foreground">Причина: {categoryLabel}</p>}
        {reasonNote && <p className="text-sm text-text-muted">{reasonNote}</p>}
        <p className="text-sm text-gray-600">
          Если вы считаете, что это ошибка, напишите в поддержку: hello@qleex.com
        </p>
      </div>
    </div>
  )
}


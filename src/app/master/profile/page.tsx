'use client'

import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { buildProfileSchema, type ProfileFormData } from './schema'
import { mastersApi } from '@/lib/api'
import { SlugEditor } from '@/components/master/SlugEditor'
import { ProfileSetupCard } from '@/components/master/ProfileSetupCard'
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
import { ChevronDown, Instagram, Music2, Send, Globe, ExternalLink } from 'lucide-react'
import { ModerationBanner } from '@/components/master/ModerationBanner'
import { SPECIALIZATIONS_BY_CATEGORY } from '@/lib/master-specializations'
import Link from 'next/link'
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

  // Specializations are DERIVED from the categories of the master's services —
  // a single source of truth (Services), no separate manual picker (Booksy/Fresha
  // model). Honest derivation: ONE representative tag per category (the primary
  // entry, e.g. HAIRCUTS→«Стрижки»), NOT every sub-specialization — auto-asserting
  // keratin/extensions from a single haircut service would pollute the catalog
  // filter and mislead clients. De-duped, capped at 12.
  const derivedSpecializations = useMemo(() => {
    const cats = new Set((profile?.services ?? []).map((s) => s.category).filter(Boolean))
    const seen = new Set<string>()
    const unique: { key: string; label: string }[] = []
    for (const c of cats) {
      const primary = SPECIALIZATIONS_BY_CATEGORY[c as keyof typeof SPECIALIZATIONS_BY_CATEGORY]?.[0]
      if (!primary || seen.has(primary.key)) continue
      seen.add(primary.key)
      unique.push(primary)
      if (unique.length >= 12) break
    }
    return unique
  }, [profile?.services])
  const derivedTagKeys = useMemo(() => derivedSpecializations.map((o) => o.key), [derivedSpecializations])

  // Bounded «Работаю с (год)» options — current year back 60 years; no future /
  // impossible years selectable.
  const yearOptions = useMemo(() => {
    const cy = new Date().getFullYear()
    return Array.from({ length: 61 }, (_, i) => cy - i)
  }, [])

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
        // Preserve off-platform waitlist state: pending only when the city resolves
        // to neither a matched list entry nor an existing cityId (server-side
        // cityPending XOR cityId invariant).
        cityPending: !matchedCity && !profile?.cityId,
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
        // Specializations are derived from service categories, not hand-edited.
        // Fall back to existing tags when nothing derives (e.g. legacy services
        // with no category) so a save never WIPES a master's existing tags.
        tags: derivedTagKeys.length > 0 ? derivedTagKeys : (data.tags ?? profile?.specializationTags ?? []),
        minAdvanceMinutes: data.minAdvanceMinutes ?? undefined, maxAdvanceDays: data.maxAdvanceDays ?? undefined,
        // slotStepMinutes deliberately absent — owned by /master/schedule now.
        // Omitting it is the documented preserve-on-omit path (same as
        // bufferMinutes), so this full-replace PUT cannot clobber it.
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
      // background refetch doesn't re-reset over the same data. Use the tags actually
      // SENT (derived, with fallback) — not the stale form value — so the pristine
      // snapshot matches what the server stored.
      const sentTags = derivedTagKeys.length > 0 ? derivedTagKeys : (vars.tags ?? profile?.specializationTags ?? [])
      reset({ ...vars, tags: sentTags })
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
        cityPending: !matchedCity && !profile.cityId,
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
        <div className="rounded-2xl border border-border-rest bg-card p-6 space-y-4">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-rest bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            <ExternalLink size={15} /> Открыть профиль
          </CrossDomainLink>
        </div>
      )}

      {/* Same merged setup card as the dashboard (non-dismissible) — self-retires at 100% + go-live. */}
      {profile && <ProfileSetupCard profile={profile} source="profile" />}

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
                htmlFor="profile-display-name"
                error={errors.displayName?.message}
                required
                hint="Это имя увидят клиенты — оно же отображается в меню слева"
              >
                <FormInput id="profile-display-name" {...register('displayName')} placeholder="Анна Иванова" error={!!errors.displayName} />
              </Field>
            </div>
          </div>

          <Field label="О себе" htmlFor="profile-bio" error={errors.bio?.message} hint="Опыт, специализация, чем вы отличаетесь">
            <FormTextarea id="profile-bio" {...register('bio')} placeholder="Расскажите о своём опыте и специализации..." rows={4} />
          </Field>
        </Section>

        {/* ═══ Местоположение ═══ */}
        <Section title="Местоположение" description="Город и адрес — клиенты увидят их в профиле и на карте">
          <Field label="Город" htmlFor="profile-city" error={errors.city?.message} required>
            <div className="relative">
              <select
                id="profile-city"
                {...register('city')}
                className={cn(
                  'h-11 w-full appearance-none rounded-xl border bg-surface-base pl-4 pr-10 text-sm text-foreground outline-none transition-colors',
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

          <Field label="Адрес" error={errors.address?.message} hint="Укажите адрес — или включите зону выезда (радиус ниже), если работаете у клиента">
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
            htmlFor="profile-service-radius"
            hint="Радиус выезда от вашего адреса в км. 0 — не выезжаю. Зона показывается на карте и в профиле."
          >
            <input
              id="profile-service-radius"
              type="number"
              min={0}
              max={200}
              step={1}
              placeholder="0"
              {...register('serviceRadiusKm', { valueAsNumber: true })}
              className="w-32 rounded-xl border border-border-rest bg-card px-3.5 py-2.5 text-base outline-none focus:border-primary"
            />
          </Field>
        </Section>

        {/* ═══ Специализация и опыт ═══ */}
        <Section title="Специализация и опыт" description="Повышают доверие и помогают клиентам вас найти">
          {/* Specializations are auto-derived from the categories of your services
              (no manual picker) — keeps Services as the single source of truth. */}
          <Field label="Специализация" hint="Формируется автоматически из категорий ваших услуг">
            {derivedSpecializations.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Клиенты найдут вас по:</p>
                <div className="flex flex-wrap gap-2">
                  {derivedSpecializations.map((opt) => (
                    <span
                      key={opt.key}
                      className="rounded-full border border-border-rest bg-surface-tinted px-3 py-1.5 text-sm text-foreground/70"
                    >
                      {opt.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Добавьте услуги — и клиенты смогут найти вас по специализации.{' '}
                <Link href="/master/services" className="font-medium text-primary hover:underline">
                  Добавить услуги →
                </Link>
              </p>
            )}
          </Field>
          <Field label="Работаю с (год)" htmlFor="profile-working-since" error={errors.workingSince?.message} hint="Опыт повышает доверие клиентов">
            {/* Bounded year dropdown — нельзя выбрать будущий или нереальный год
                (constrain-at-the-control, как в BirthDatePicker). */}
            <div className="relative max-w-[180px]">
              <select
                id="profile-working-since"
                {...register('workingSince', { setValueAs: (v) => (v === '' || v == null ? undefined : Number(v)) })}
                className={cn(
                  'h-11 w-full appearance-none rounded-xl border bg-surface-base pl-4 pr-10 text-sm text-foreground outline-none transition-colors',
                  'focus:border-primary focus:ring-2 focus:ring-primary/10',
                  errors.workingSince ? 'border-state-error' : 'border-border-rest',
                )}
              >
                <option value="">—</option>
                {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            </div>
          </Field>
        </Section>

        {/* ═══ Социальные сети ═══ */}
        <Section title="Социальные сети" description="Клиенты смогут перейти в ваши соцсети">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Instagram" htmlFor="profile-social-instagram" error={errors.socialInstagram?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Instagram size={16} />
                </div>
                <FormInput id="profile-social-instagram" {...register('socialInstagram')} placeholder="username" className="pl-10" />
              </div>
            </Field>
            <Field label="TikTok" htmlFor="profile-social-tiktok" error={errors.socialTiktok?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Music2 size={16} />
                </div>
                <FormInput id="profile-social-tiktok" {...register('socialTiktok')} placeholder="username" className="pl-10" />
              </div>
            </Field>
            <Field label="VK" htmlFor="profile-social-vk" error={errors.socialVk?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">VK</div>
                <FormInput id="profile-social-vk" {...register('socialVk')} placeholder="username или id" className="pl-10" />
              </div>
            </Field>
            <Field label="Telegram" htmlFor="profile-social-telegram" error={errors.socialTelegram?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Send size={16} />
                </div>
                <FormInput id="profile-social-telegram" {...register('socialTelegram')} placeholder="username" className="pl-10" />
              </div>
            </Field>
            <Field label="Сайт" htmlFor="profile-website" error={errors.website?.message}>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Globe size={16} />
                </div>
                <FormInput id="profile-website" {...register('website')} placeholder="example.com" className="pl-10" />
              </div>
            </Field>
          </div>
        </Section>

        {/* ═══ Параметры записи ═══ */}
        <Section title="Параметры записи" description="Настройки бронирования и отмены">
          <Field label="Окно бесплатной отмены" htmlFor="profile-cancellation-window" error={errors.cancellationWindowHours?.message} hint="0 — клиент может отменить в любое время">
            <div className="relative">
              <FormInput
                type="number"
                inputMode="numeric"
                digitsOnly
                id="profile-cancellation-window"
                {...register('cancellationWindowHours', { valueAsNumber: true })}
                min={0} max={168}
                placeholder="24"
                error={!!errors.cancellationWindowHours}
                className="pr-20"
              />
              <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">часов</span>
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Мин. время до записи" htmlFor="profile-min-advance" error={errors.minAdvanceMinutes?.message} hint="Клиенты не смогут записаться менее чем за это время">
              <div className="relative">
                <FormInput
                  id="profile-min-advance"
                  {...register('minAdvanceMinutes', { valueAsNumber: true })}
                  type="number" inputMode="numeric" digitsOnly
                  min={0} max={10080} placeholder="120"
                  error={!!errors.minAdvanceMinutes}
                  className="pr-16"
                />
                <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">мин</span>
              </div>
            </Field>
            <Field label="Макс. горизонт записи" htmlFor="profile-max-advance" error={errors.maxAdvanceDays?.message} hint="На сколько дней вперёд доступна запись">
              <div className="relative">
                <FormInput
                  id="profile-max-advance"
                  {...register('maxAdvanceDays', { valueAsNumber: true })}
                  type="number" inputMode="numeric" digitsOnly
                  min={1} max={365} placeholder="90"
                  error={!!errors.maxAdvanceDays}
                  className="pr-18"
                />
                <span className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">дней</span>
              </div>
            </Field>
          </div>

          {/* «Шаг записи» is NOT here. It moved to /master/schedule, where it sits
              next to буфер and лимит записей and is written through the targeted
              `PUT /app/masters/me/slot-step`. One value editable in two places is
              worse than in one, and this form is a FULL REPLACE — the field is
              simply not sent from here any more, which is the documented
              preserve-on-omit path, so the value the master set on the schedule
              page survives every profile save. */}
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
            <p className="hidden text-sm text-muted-foreground sm:block">
              {profile ? 'Есть несохранённые изменения' : 'Заполните профиль и сохраните'}
            </p>
            <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
              {profile && isDirty && (
                <button
                  type="button"
                  onClick={() => reset()}
                  disabled={save.isPending}
                  className="rounded-xl border border-border-rest px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-50"
                >
                  Отменить
                </button>
              )}
              <button
                type="submit"
                form={FORM_ID}
                disabled={saveDisabled}
                className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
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



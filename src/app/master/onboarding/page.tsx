'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { mastersApi } from '@/lib/api'
import { useCities } from '@/hooks/useCities'
import { FALLBACK_CITIES } from '@/stores/city'
import { track } from '@/lib/analytics'
import { isAxiosError } from 'axios'
import { isApiError } from '@/lib/api-error'
import { ProfileTypeSelector, type ProfileType } from '@/components/master/ProfileTypeSelector'
import { CityAutocomplete, normalizeCityName } from '@/components/master/CityAutocomplete'
import { MasterAddressPicker } from '@/components/master/MasterAddressPicker'
import { isGoLiveReady } from '@/components/master/ProfileSetupCard'
import { ImageUpload } from '@/components/ui/ImageUpload'
import { useUpload } from '@/hooks/useUpload'
import { CATEGORY_OPTIONS } from '@/lib/categories'
import { SERVICE_TEMPLATES, type ServiceTemplate } from '@/lib/master-onboarding/service-templates'
import { SPECIALIZATIONS_BY_CATEGORY } from '@/lib/master-specializations'
import { loadDraft, saveDraft, clearDraft, type OnboardingDraft } from '@/lib/master-onboarding/draft'
import { TimeInput } from '@/components/master/TimeInput'
import { Card } from '@/components/ui/card'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import {
  DAYS as WEEK_DAYS, defaultSchedule, scheduleToSlots, summarizeSlots, validateWeeklySchedule,
  type Schedule, type ScheduleSlot,
} from '@/app/master/schedule/schedule-utils'
import type { ServiceCategory, UpsertMasterProfileDto } from '@/types/api'
import { Loader2, Check, ArrowLeft, Share2, LayoutDashboard, MapPin, Rocket } from 'lucide-react'

import { normalizeGeoSourceForBackend as normalizeGeoSource } from '@/lib/location/geo-source'
import Image from 'next/image'
import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// Step indices. Step 0 = type, 1 = profile (creates), 2 = categories,
// 3 = services, 4 = schedule, 5 = location, 6 = photos, 7 = done.
const TOTAL_STEPS = 7 // steps shown in the progress bar (done screen excluded)
const MAX_ONBOARDING_PHOTOS = 3
// Terminal screen for an off-platform city ("моего города нет в списке") — reached
// straight after step 1 (no services/schedule/address for a not-yet-launched city).
const STEP_CITY_PENDING = 8

type DraftServices = Record<string, { selected: boolean; price: number; durationMinutes: number }>
// Своя услуга для «Другое» — без шаблона; уходит через тот же addService с category=OTHER.
type CustomService = { title: string; price: number; durationMinutes: number }

const SCHEDULE_PRESETS: { label: string; days: string[]; start: string; end: string }[] = [
  { label: 'Пн–Пт, 10:00–20:00', days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], start: '10:00', end: '20:00' },
  { label: 'Пн–Сб, 10:00–20:00', days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'], start: '10:00', end: '20:00' },
  { label: 'Каждый день, 10:00–20:00', days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'], start: '10:00', end: '20:00' },
]

// Pull the human-readable reason out of a failed save so the master sees *why*
// (e.g. «Город … не поддерживается») instead of the dead-end generic toast.
// Covers both error shapes: ApiError (envelope guard on) and AxiosError (off).
function saveErrorMessage(e: unknown): string | undefined {
  if (isApiError(e)) return e.message
  if (isAxiosError(e)) {
    const d = e.response?.data as { error?: string; message?: string } | undefined
    return d?.error ?? d?.message
  }
  return undefined
}

export default function MasterOnboardingPage() {
  const router = useRouter()
  const qc = useQueryClient()
  const { user, setUser } = useAuthStore()
  const { data: cities } = useCities()

  const [step, setStep] = useState(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  // Soft-guard dialog for skipping the schedule step (styled, replaces native confirm).
  const [skipScheduleOpen, setSkipScheduleOpen] = useState(false)
  // Did the finished profile clear the go-live bar (services + schedule + address/выезд)? Computed
  // from the SERVER profile when the wizard finishes, via the SAME predicate the dashboard setup
  // card uses (isGoLiveReady). Only a ready profile is auto-submitted to moderation, so only it earns
  // the celebratory "проверим и опубликуем" done screen. `null` until `finish` resolves it.
  const [goLiveReady, setGoLiveReady] = useState<boolean | null>(null)

  // Draft fields
  const [profileType, setProfileType] = useState<ProfileType | null>('INDIVIDUAL')
  const [displayName, setDisplayName] = useState('')
  // Step-1 validation used to fire as toasts only — nothing tied the complaint to the
  // offending field. Now it renders inline (SAME copy) and is wired to the control via
  // aria-describedby. Set on submit only, so role="alert" announces once per attempt.
  const [nameError, setNameError] = useState<string | null>(null)
  const [cityError, setCityError] = useState<string | null>(null)
  const [city, setCity] = useState('')
  // Off-platform city ("моего города нет в списке") — DaData-verified but not on the
  // platform yet → waitlist path (no address, "ваш город скоро появится").
  const [cityPending, setCityPending] = useState(false)
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [specializations, setSpecializations] = useState<string[]>([])
  const [services, setServices] = useState<DraftServices>({})
  const [customServices, setCustomServices] = useState<CustomService[]>([])
  const [addedTitles, setAddedTitles] = useState<Set<string>>(new Set())
  const [selectedPreset, setSelectedPreset] = useState<number | null>(0)
  // Расписание: одинаковые часы во все выбранные дни (пресет) ИЛИ настройка по дням.
  // The per-day option is the whole point of the toggle — masters never discovered
  // that the schedule CAN differ per weekday, because onboarding only ever seeded a
  // uniform preset and the cabinet editor looked like the same thing.
  const [scheduleMode, setScheduleMode] = useState<'same' | 'perDay'>('same')
  const [daySchedule, setDaySchedule] = useState<Schedule>(defaultSchedule)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [address, setAddress] = useState('')
  const [coords, setCoords] = useState<{ lat?: number; lng?: number }>({})
  const [geoSource, setGeoSource] = useState<UpsertMasterProfileDto['geoSource']>(undefined)
  const [fiasId, setFiasId] = useState<string | undefined>(undefined)
  const [kladrId, setKladrId] = useState<string | undefined>(undefined)
  const [accessNotes, setAccessNotes] = useState<Record<string, string>>({})
  const [photos, setPhotos] = useState<{ url: string; storageKey: string }[]>([])
  const hasProfileRef = useRef(false)
  // Count of portfolio photos that already existed on the server when the wizard
  // started — so a resuming master with a pre-existing portfolio doesn't collide
  // sortOrder with those rows (session photos are appended after this base).
  const basePortfolioCountRef = useRef(0)
  const { upload, isUploading, error: uploadError } = useUpload()

  // ── Bootstrap: resume draft, or redirect already-onboarded masters away ──
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    ;(async () => {
      const draft = loadDraft(user.id)
      let profile: { displayName?: string; portfolio?: unknown[] } | null = null
      try {
        profile = (await mastersApi.getMyProfile().then((r) => r.data.data)) ?? null
      } catch {
        profile = null
      }
      if (cancelled) return
      basePortfolioCountRef.current = profile?.portfolio?.length ?? 0
      hasProfileRef.current = !!profile
      if (draft) {
        // Resume in-progress wizard (even if the profile was already created).
        setProfileType(draft.profileType ?? 'INDIVIDUAL')
        setDisplayName(draft.displayName || profile?.displayName || user.name || '')
        setCity(draft.city || '')
        setCityPending(draft.cityPending ?? false)
        setCategories(draft.categories || [])
        setSpecializations(draft.specializations || [])
        setServices(draft.services || {})
        setCustomServices(draft.customServices || [])
        setAddress(draft.address || '')
        if (draft.coords) setCoords({ lat: draft.coords.lat ?? undefined, lng: draft.coords.lng ?? undefined })
        if (draft.geoSource) setGeoSource(draft.geoSource as UpsertMasterProfileDto['geoSource'])
        setFiasId(draft.fiasId)
        setKladrId(draft.kladrId)
        setAccessNotes(draft.accessNotes ?? {})
        setPhotos(draft.photos || [])
        setStep(draft.step || 0)
      } else if (profile) {
        // Already has a profile and no active wizard → don't re-trap, go to cabinet.
        router.replace('/dashboard')
        return
      } else {
        // Fresh master — start the wizard, prefill the name from registration.
        setDisplayName(user.name || '')
      }
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [user?.id, user?.name, router])

  // Persist the draft as the master moves through the wizard.
  useEffect(() => {
    if (!ready || !user?.id) return
    const draft: Omit<OnboardingDraft, 'version' | 'savedAt'> = {
      step,
      profileType,
      displayName,
      city,
      cityPending,
      categories,
      specializations,
      services,
      customServices,
      address,
      coords: { lat: coords.lat ?? null, lng: coords.lng ?? null },
      geoSource,
      fiasId,
      kladrId,
      accessNotes: Object.keys(accessNotes).length ? accessNotes : undefined,
      photos,
      hasProfile: hasProfileRef.current,
    }
    saveDraft(user.id, draft)
  }, [ready, user?.id, step, profileType, displayName, city, cityPending, categories, specializations, services, customServices, address, coords, geoSource, fiasId, kladrId, accessNotes, photos])

  function go(next: number, action: 'next' | 'skip' | 'back' | 'complete') {
    if (action !== 'back') track('master_onboarding_step', { step, action })
    setStep(next)
  }

  // ── Step 1: create (or update) the profile — idempotent/resumable ──
  async function saveProfileStep() {
    const trimmedName = displayName.trim()
    const trimmedCity = city.trim()
    setNameError(null)
    setCityError(null)
    if (!trimmedName || !trimmedCity) {
      // In manual ("нет в списке") mode the city only commits once a DaData suggestion is
      // picked — guide the master to pick rather than the generic "укажите город".
      if (!trimmedName) setNameError('Укажите имя и город')
      if (!trimmedCity) setCityError(cityPending && trimmedName ? 'Выберите ваш город из подсказок' : 'Укажите имя и город')
      return
    }
    // Resolve the typed city to a supported registry entry (case/ё-insensitive) so we
    // send a real `cityId` + canonical name. The backend's resolveCity rejects anything
    // outside the registry with «не поддерживается», which used to surface as the dead-end
    // "Не удалось сохранить профиль". For an off-platform city the master deliberately
    // picked via «Моего города нет в списке», we skip that gate and waitlist them instead.
    // Use the same source the picker shows (real list, or FALLBACK_CITIES while it loads)
    // so the guard can't reject a city the picker just offered, or pass one it didn't.
    const list = cities ?? FALLBACK_CITIES
    const matched = list.find((c) => normalizeCityName(c.name) === normalizeCityName(trimmedCity))
    if (!cityPending && list.length > 0 && !matched) {
      setCityError('Выберите город из списка — или нажмите «Моего города нет в списке»')
      return
    }
    setBusy(true)
    try {
      const payload: UpsertMasterProfileDto = cityPending
        ? { displayName: trimmedName, city: trimmedCity, cityPending: true, profileType: profileType ?? 'INDIVIDUAL' }
        : { displayName: trimmedName, city: matched?.name ?? trimmedCity, cityId: matched?.id, cityPending: false, profileType: profileType ?? 'INDIVIDUAL' }

      if (hasProfileRef.current) {
        await mastersApi.updateProfile(payload)
      } else {
        try {
          await mastersApi.createProfile(payload)
        } catch (e) {
          // 409 = profile already exists (created in a prior session / race) →
          // treat as success and update instead of crashing the wizard.
          if (isAxiosError(e) && e.response?.status === 409) {
            await mastersApi.updateProfile(payload)
          } else {
            throw e
          }
        }
      }
      hasProfileRef.current = true
      // The display name is the master's single source of truth — the backend mirrors it onto the
      // account name, so refresh the cached store too (updates the sidebar name immediately).
      if (user && trimmedName && trimmedName !== user.name) {
        setUser({ ...user, name: trimmedName })
      }
      // Off-platform city → short waitlist path: no services/schedule/address, just the
      // "ваш город скоро появится" screen. Nothing to resume, so clear the draft.
      if (cityPending) {
        track('master_onboarding_step', { step: 1, action: 'city_waitlist' })
        if (user?.id) clearDraft(user.id)
        await qc.invalidateQueries({ queryKey: ['master', 'me'] })
        setStep(STEP_CITY_PENDING)
        return
      }
      // Persist synchronously so a tab-close right after create can still resume.
      if (user?.id) saveDraft(user.id, { step: 2, profileType, displayName: trimmedName, city: payload.city, categories, specializations, services, customServices, address, coords: { lat: coords.lat ?? null, lng: coords.lng ?? null }, geoSource, photos, hasProfile: true })
      await qc.invalidateQueries({ queryKey: ['master', 'me'] })
      go(2, 'next')
    } catch (e) {
      toast.error(saveErrorMessage(e) || 'Не удалось сохранить профиль. Попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  // updateProfile is FULL-REPLACE: a partial payload clears every omitted field.
  // Build a complete payload from the *current server* profile and apply only the
  // wizard's overrides, so saving tags (step 2) doesn't later get wiped by saving
  // the address (step 5), and a resumed/pre-existing profile keeps bio/socials/etc.
  async function patchProfile(overrides: Partial<UpsertMasterProfileDto>): Promise<void> {
    const current = await mastersApi.getMyProfile().then((r) => r.data.data)
    const matched = (cities ?? []).find((c) => c.name === (overrides.city ?? current?.city))
    const base: UpsertMasterProfileDto = {
      displayName: current?.displayName ?? displayName.trim(),
      city: current?.city ?? city,
      cityId: matched?.id,
      // Preserve the off-platform waitlist state: pending only when the city
      // resolves to neither a matched list entry nor an existing cityId
      // (keeps the server-side cityPending XOR cityId invariant).
      cityPending: !matched && !current?.cityId,
      profileType: current?.profileType ?? profileType ?? 'INDIVIDUAL',
      bio: current?.bio || undefined,
      address: current?.address || undefined,
      avatarUrl: current?.avatarUrl || undefined,
      cancellationWindowHours: current?.cancellationWindowHours ?? undefined,
      latitude: current?.latitude ?? undefined,
      longitude: current?.longitude ?? undefined,
      socialInstagram: current?.socialInstagram || undefined,
      socialTiktok: current?.socialTiktok || undefined,
      socialVk: current?.socialVk || undefined,
      socialTelegram: current?.socialTelegram || undefined,
      website: current?.website || undefined,
      workingSince: current?.workingSince ?? undefined,
      tags: current?.specializationTags ?? [],
      minAdvanceMinutes: current?.minAdvanceMinutes ?? undefined,
      maxAdvanceDays: current?.maxAdvanceDays ?? undefined,
    }
    await mastersApi.updateProfile({ ...base, ...overrides })
    await qc.invalidateQueries({ queryKey: ['master', 'me'] })
  }

  // ── Step 2.5: persist specialization tags, DERIVED from the chosen categories ──
  // (no manual specialization picker — Services/categories are the single source).
  async function saveCategoriesStep() {
    // One representative tag per category (primary entry) — honest discovery,
    // never auto-asserts sub-skills the master didn't choose.
    const tags = Array.from(
      new Set(categories.map((c) => SPECIALIZATIONS_BY_CATEGORY[c]?.[0]?.key).filter(Boolean) as string[]),
    ).slice(0, 12)
    if (tags.length === 0) {
      go(3, 'next')
      return
    }
    setBusy(true)
    try {
      await patchProfile({ tags })
      go(3, 'next')
    } catch {
      toast.error('Не удалось сохранить специализацию. Попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  // ── Step 3: add selected services (skip already-added on retry) ──
  async function saveServicesStep() {
    const selected = Object.entries(services).filter(([, v]) => v.selected)
    // Свои услуги «Другое»: пустые названия игнорируем, шлём тем же addService.
    const custom = hasOther ? customServices.filter((c) => c.title.trim().length > 0) : []
    if (selected.length === 0 && custom.length === 0) {
      go(4, 'skip')
      return
    }
    setBusy(true)
    const failed: string[] = []
    const justAdded = new Set(addedTitles)
    // Seed from the server's existing services so a reload mid-retry (in-memory
    // addedTitles lost) doesn't re-insert duplicates — addService has no
    // server-side title dedup. Best-effort: a fetch failure just falls back to
    // the in-memory set.
    try {
      const existing = (await mastersApi.getMyProfile().then((r) => r.data.data?.services)) ?? []
      existing.forEach((s) => { if (s.title) justAdded.add(s.title) })
    } catch { /* best-effort dedup seed */ }
    for (const [title, v] of selected) {
      if (justAdded.has(title)) continue
      try {
        await mastersApi.addService({ title, price: v.price, durationMinutes: v.durationMinutes, category: templateCategoryByTitle.get(title) })
        justAdded.add(title)
      } catch {
        failed.push(title)
      }
    }
    for (const c of custom) {
      const title = c.title.trim()
      if (justAdded.has(title)) continue
      try {
        await mastersApi.addService({ title, price: c.price, durationMinutes: c.durationMinutes, category: 'OTHER' })
        justAdded.add(title)
      } catch {
        failed.push(title)
      }
    }
    setAddedTitles(justAdded)
    setBusy(false)
    if (failed.length > 0) {
      toast.error(`Не удалось добавить: ${failed.join(', ')}. Попробуйте ещё раз`)
      return
    }
    await qc.invalidateQueries({ queryKey: ['master', 'me'] })
    go(4, 'next')
  }

  // ── Step 4: schedule (preset ИЛИ по дням) → replaceSchedule ──

  /** Slots the chosen preset would save. */
  function presetSlots(index: number | null): ScheduleSlot[] {
    const preset = index == null ? undefined : SCHEDULE_PRESETS[index]
    if (!preset) return []
    return preset.days.map((d) => ({ dayOfWeek: d, startTime: preset.start, endTime: preset.end }))
  }

  /** Switch to per-day editing, seeded from the preset the master already picked. */
  function enablePerDayMode() {
    setScheduleError(null)
    setScheduleMode((prev) => {
      if (prev === 'perDay') return prev
      const slots = presetSlots(selectedPreset ?? 0)
      const next = defaultSchedule()
      // Seed the preset hours onto EVERY day, enabling only the preset's days:
      // switching Сб on afterwards then continues the same working hours instead
      // of silently dropping to the 09:00–18:00 placeholder.
      const first = slots[0]
      if (first) {
        for (const { key } of WEEK_DAYS) {
          next[key] = { enabled: false, startTime: first.startTime, endTime: first.endTime }
        }
      }
      for (const slot of slots) {
        next[slot.dayOfWeek] = { enabled: true, startTime: slot.startTime, endTime: slot.endTime }
      }
      setDaySchedule(next)
      return 'perDay'
    })
  }

  async function saveScheduleStep() {
    const slots = scheduleMode === 'same' ? presetSlots(selectedPreset) : scheduleToSlots(daySchedule)
    if (scheduleMode === 'perDay') {
      const validation = validateWeeklySchedule(daySchedule)
      if (!validation.valid) {
        setScheduleError(validation.error)
        return
      }
    }
    if (slots.length === 0) {
      go(5, 'skip')
      return
    }
    setScheduleError(null)
    setBusy(true)
    try {
      await mastersApi.replaceSchedule(slots)
      go(5, 'next')
    } catch {
      toast.error('Не удалось сохранить расписание. Попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  // ── Step 5: location (optional) → updateProfile, then on to photos ──
  async function saveLocationStep() {
    if (!address.trim()) {
      go(6, 'skip')
      return
    }
    setBusy(true)
    try {
      await patchProfile({ address: address.trim(), latitude: coords.lat, longitude: coords.lng, geoSource, fiasId, kladrId, accessNotes: Object.keys(accessNotes).length ? accessNotes : undefined })
      go(6, 'next')
    } catch {
      toast.error('Не удалось сохранить адрес. Попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  // ── Step 6: portfolio photos (optional, up to 3) — attach immediately ──
  async function uploadPhoto(file: File) {
    if (photos.length >= MAX_ONBOARDING_PHOTOS) return
    setBusy(true)
    try {
      const { publicUrl, key } = await upload(file)
      await mastersApi.addPortfolioPhoto({
        url: publicUrl,
        storageKey: key,
        // Base on the server portfolio count captured at bootstrap + session offset,
        // so a resuming master with pre-existing photos doesn't collide sortOrder.
        sortOrder: basePortfolioCountRef.current + photos.length + 1,
      })
      // Persisted (transactional) — store for resume thumbnails, never re-upload.
      setPhotos((prev) => [...prev, { url: publicUrl, storageKey: key }])
      await qc.invalidateQueries({ queryKey: ['master', 'me'] })
    } catch {
      toast.error('Не удалось загрузить фото. Попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  async function finish(action: 'next' | 'skip' | 'complete') {
    if (busy) return
    track('master_onboarding_step', { step, action: action === 'complete' ? 'complete' : action })
    track('master_onboarding_step', { step: 7, action: 'complete' })
    // The backend auto-submits to moderation (DRAFT → PENDING) ONLY once the required set exists
    // (services + schedule + address/выезд). Read it back from the server — the source of truth for
    // what actually persisted vs was skipped — via the same predicate the dashboard setup card uses,
    // so the done screen never promises publication for a profile that's still a draft.
    setBusy(true)
    try {
      const profile = await mastersApi.getMyProfile().then((r) => r.data.data)
      // Require BOTH the FE readiness predicate AND (when the server reports one) a non-DRAFT
      // moderation status. The backend flips DRAFT → PENDING the instant the required set
      // persists, so moderationStatus is the authoritative "was it actually submitted" signal;
      // if the FE isGoLiveReady predicate ever drifts from the backend's auto-submit rule, this
      // stops the celebratory «Профиль готов! …опубликуем» screen from false-positiving on a
      // profile the server actually kept as a DRAFT.
      setGoLiveReady(
        !!profile && isGoLiveReady(profile)
          && (profile.moderationStatus == null || profile.moderationStatus !== 'DRAFT'),
      )
    } catch {
      // Couldn't confirm readiness → don't over-promise; the dashboard card shows the true state.
      setGoLiveReady(false)
    } finally {
      setBusy(false)
    }
    if (user?.id) clearDraft(user.id)
    setStep(7)
  }

  const hasOther = categories.includes('OTHER')

  const templateServices: { category: ServiceCategory; items: ServiceTemplate[] }[] = useMemo(
    () => categories.map((c) => ({ category: c, items: SERVICE_TEMPLATES[c] ?? [] })).filter((g) => g.items.length > 0),
    [categories],
  )

  // Шаблонная услуга → её категория (уходит в addService вместе с ценой).
  const templateCategoryByTitle = useMemo(() => {
    const map = new Map<string, ServiceCategory>()
    for (const cat of categories) {
      for (const t of SERVICE_TEMPLATES[cat] ?? []) map.set(t.title, cat)
    }
    return map
  }, [categories])

  // Seed the services map when categories change.
  useEffect(() => {
    setServices((prev) => {
      const next: DraftServices = {}
      for (const cat of categories) {
        for (const t of SERVICE_TEMPLATES[cat] ?? []) {
          next[t.title] = prev[t.title] ?? { selected: true, price: t.suggestedPrice, durationMinutes: t.durationMinutes }
        }
      }
      return next
    })
    // «Другое» без шаблонов — даём пустую строку под свою услугу.
    setCustomServices((prev) => (categories.includes('OTHER') && prev.length === 0 ? [{ title: '', price: 0, durationMinutes: 60 }] : prev))
  }, [categories])

  if (!ready) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface-base">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-surface-base">
      <div className="mx-auto max-w-lg px-5 py-8">
        {/* Brand + progress */}
        <div className="mb-6 flex items-center gap-2">
          <GradientText className="text-xl font-bold">Qleex</GradientText>
          <span className="rounded-full bg-primary/8 px-2 py-0.5 text-2xs font-bold text-primary">Master</span>
        </div>
        {step < 7 && (
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between text-xs text-foreground/50">
              <span>Шаг {step + 1} из {TOTAL_STEPS}</span>
              {step > 0 && (
                <button onClick={() => go(step - 1, 'back')} className="flex items-center gap-1 hover:text-foreground">
                  <ArrowLeft size={12} /> Назад
                </button>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-tinted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }} />
            </div>
          </div>
        )}

        {/* ── Step 0: type ── */}
        {step === 0 && (
          <Section title="Кто вы?" subtitle="Это настроит ваш кабинет под формат работы">
            <ProfileTypeSelector value={profileType} onChange={setProfileType} />
            <PrimaryButton onClick={() => go(1, 'next')}>Далее</PrimaryButton>
          </Section>
        )}

        {/* ── Step 1: profile minimum ── */}
        {step === 1 && (
          <Section title="Ваш профиль" subtitle="Минимум, чтобы вас могли найти. Остальное — позже">
            <Field label="Имя / название">
              <input
                aria-label="Имя или название"
                value={displayName}
                onChange={(e) => { setDisplayName(e.target.value); if (nameError) setNameError(null) }}
                placeholder="Например, Анна Иванова"
                maxLength={100}
                {...fieldErrorProps(!!nameError, 'onboarding-name-error')}
                className={`w-full rounded-xl border bg-card px-3.5 py-2.5 text-base outline-none focus:border-primary ${nameError ? 'border-state-error' : 'border-border-rest'}`}
              />
              <FormError id="onboarding-name-error" className="text-xs">{nameError}</FormError>
            </Field>
            <Field label="Город">
              {/* CityAutocomplete owns its own <input>, so `fieldErrorProps` can't be
                  spread onto it — `error` + `errorId` are its equivalent, wiring
                  aria-invalid + aria-describedby to the FormError below. */}
              <CityAutocomplete
                value={city}
                onChange={(sel) => {
                  setCity(sel.name)
                  setCityPending(sel.pending)
                  if (cityError) setCityError(null)
                }}
                error={!!cityError}
                errorId="onboarding-city-error"
                ariaLabel="Город"
                placeholder="Начните вводить город"
              />
              <FormError id="onboarding-city-error" className="text-xs">{cityError}</FormError>
            </Field>
            <PrimaryButton onClick={saveProfileStep} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Далее'}</PrimaryButton>
          </Section>
        )}

        {/* ── Step 2: categories ── */}
        {step === 2 && (
          <Section title="Чем вы занимаетесь?" subtitle="Выберите до 3 направлений — подберём типовые услуги. «Другое» — не в счёт">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((opt) => {
                const on = categories.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    // Кап 3 считает только реальные направления: «Другое» — путь к
                    // кастомным услугам и не должен конкурировать за слоты
                    // (таксономия v2 раздробила старые категории — NAILS стал
                    // Маникюр+Педикюр, и слоты расходуются вдвое быстрее).
                    onClick={() => setCategories((prev) => (
                      on
                        ? prev.filter((c) => c !== opt.value)
                        : opt.value !== 'OTHER' && prev.filter((c) => c !== 'OTHER').length >= 3
                          ? prev
                          : [...prev, opt.value]
                    ))}
                    className={`rounded-full border px-3.5 py-2 text-sm transition-colors ${on ? 'border-primary bg-primary/8 text-primary' : 'border-border-rest text-foreground/70 hover:bg-surface-tinted'}`}
                  >
                    {on && <Check size={13} className="mr-1 inline" />}{opt.label}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <GhostButton onClick={() => go(3, 'skip')}>Пропустить</GhostButton>
              <PrimaryButton onClick={saveCategoriesStep} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Далее'}</PrimaryButton>
            </div>
          </Section>
        )}

        {/* ── Step 3: services ── */}
        {step === 3 && (
          <Section title="Ваши услуги" subtitle="Отметьте нужные и поправьте цену. Остальное добавите позже">
            {templateServices.length === 0 && !hasOther ? (
              <p className="text-sm text-foreground/50">Выберите категорию на прошлом шаге, чтобы увидеть шаблоны — или пропустите и добавьте услуги позже.</p>
            ) : (
              <div className="space-y-4">
                {templateServices.map((g) => (
                  <div key={g.category}>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-foreground/40">{CATEGORY_OPTIONS.find((o) => o.value === g.category)?.label}</p>
                    <div className="space-y-2">
                      {g.items.map((t) => {
                        const s = services[t.title] ?? { selected: false, price: t.suggestedPrice, durationMinutes: t.durationMinutes }
                        return (
                          <div key={t.title} className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 sm:flex-nowrap ${s.selected ? 'border-primary/40 bg-primary/4' : 'border-border-rest'}`}>
                            <button aria-label={`Выбрать услугу ${t.title}`} onClick={() => setServices((p) => ({ ...p, [t.title]: { ...s, selected: !s.selected } }))} className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${s.selected ? 'border-primary bg-primary text-white' : 'border-border-rest'}`}>
                              {s.selected && <Check size={13} />}
                            </button>
                            <span className="flex-1 text-sm text-foreground">{t.title}</span>
                            <input aria-label="Длительность в минутах" type="number" value={s.durationMinutes} onChange={(e) => setServices((p) => ({ ...p, [t.title]: { ...s, durationMinutes: Math.max(1, Math.min(1440, +e.target.value || 0)) } }))} className="w-14 rounded-lg border border-border-rest bg-card px-2 py-2 text-right text-sm outline-none focus:border-primary" />
                            <span className="text-xs text-foreground/40">мин</span>
                            <input aria-label="Цена в рублях" type="number" value={s.price} onChange={(e) => setServices((p) => ({ ...p, [t.title]: { ...s, price: Math.max(0, +e.target.value || 0) } }))} className="w-20 rounded-lg border border-border-rest bg-card px-2 py-2 text-right text-sm outline-none focus:border-primary" />
                            <span className="text-xs text-foreground/40">₽</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
                {/* «Другое» — шаблонов нет, мастер вписывает свои услуги (имя свободным текстом). */}
                {hasOther && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-foreground/40">Другое</p>
                    <div className="space-y-2">
                      {customServices.map((c, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-3 rounded-xl border border-border-rest p-3 sm:flex-nowrap">
                          <input
                            aria-label="Название услуги"
                            value={c.title}
                            onChange={(e) => setCustomServices((p) => p.map((row, j) => (j === i ? { ...row, title: e.target.value } : row)))}
                            placeholder="Название услуги"
                            maxLength={200}
                            className="min-w-0 flex-1 rounded-lg border border-border-rest bg-card px-2 py-2 text-sm outline-none focus:border-primary"
                          />
                          <input aria-label="Длительность в минутах" type="number" value={c.durationMinutes} onChange={(e) => setCustomServices((p) => p.map((row, j) => (j === i ? { ...row, durationMinutes: Math.max(1, Math.min(1440, +e.target.value || 0)) } : row)))} className="w-14 rounded-lg border border-border-rest bg-card px-2 py-2 text-right text-sm outline-none focus:border-primary" />
                          <span className="text-xs text-foreground/40">мин</span>
                          <input aria-label="Цена в рублях" type="number" value={c.price} onChange={(e) => setCustomServices((p) => p.map((row, j) => (j === i ? { ...row, price: Math.max(0, +e.target.value || 0) } : row)))} className="w-20 rounded-lg border border-border-rest bg-card px-2 py-2 text-right text-sm outline-none focus:border-primary" />
                          <span className="text-xs text-foreground/40">₽</span>
                        </div>
                      ))}
                      {(customServices.at(-1)?.title.trim().length ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setCustomServices((p) => [...p, { title: '', price: 0, durationMinutes: 60 }])}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          + Добавить ещё услугу
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <GhostButton onClick={() => go(4, 'skip')}>Пропустить</GhostButton>
              <PrimaryButton onClick={saveServicesStep} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Далее'}</PrimaryButton>
            </div>
          </Section>
        )}

        {/* ── Step 4: schedule ── */}
        {step === 4 && (
          <Section title="Когда вы работаете?" subtitle="Одинаковые часы во все дни или свои часы на каждый день — поменять можно в любой момент">
            {/* Явный выбор режима. Без него мастер не догадывался, что часы вообще
                могут отличаться по дням, и потом не находил, где это менять. */}
            {/* Shared radiogroup primitive. The hand-rolled track this replaces
                carried no role and no aria-pressed at all — for a screen reader
                the chosen mode simply did not exist. `enablePerDayMode` does
                more than set state (it seeds the per-day rows), so the handler
                branches instead of calling a single setter. */}
            <SegmentedControl
              aria-label="Режим расписания"
              variant="enclosed"
              fill="equal"
              value={scheduleMode}
              onValueChange={(v) => {
                if (v === 'same') { setScheduleMode('same'); setScheduleError(null) }
                else enablePerDayMode()
              }}
            >
              <SegmentedControlItem value="same">Одинаково во все дни</SegmentedControlItem>
              <SegmentedControlItem value="perDay">Настроить по дням</SegmentedControlItem>
            </SegmentedControl>

            {scheduleMode === 'same' ? (
              <div className="space-y-2">
                {SCHEDULE_PRESETS.map((p, i) => (
                  <button key={p.label} onClick={() => setSelectedPreset(i)} className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm ${selectedPreset === i ? 'border-primary bg-primary/8 text-primary' : 'border-border-rest text-foreground/80 hover:bg-surface-tinted'}`}>
                    <span className={`flex size-5 items-center justify-center rounded-full border ${selectedPreset === i ? 'border-primary bg-primary text-white' : 'border-border-rest'}`}>{selectedPreset === i && <Check size={12} />}</span>
                    {p.label}
                  </button>
                ))}
              </div>
            ) : (
              // Deliberately single-window per day: onboarding is a hand-rolled
              // editor (not ScheduleWeeklyEditor), and split days («+ интервал»)
              // are a refinement, not a prerequisite for being bookable. Adding
              // them here would put a second, diverging implementation of the
              // split-day rules in the funnel whose only job is to get the master
              // live; /master/schedule owns that the moment onboarding ends.
              <div className="space-y-2">
                {WEEK_DAYS.map(({ key, label }) => {
                  const day = daySchedule[key]!
                  const setDay = (patch: Partial<typeof day>) => {
                    setScheduleError(null)
                    setDaySchedule((prev) => ({ ...prev, [key]: { ...prev[key]!, ...patch } }))
                  }
                  return (
                    <Card
                      key={key}
                      variant={day.enabled ? 'flat' : 'tinted'}
                      padding="none"
                      className="flex-row items-center gap-3 p-3"
                    >
                      <button
                        role="switch"
                        aria-checked={day.enabled}
                        aria-label={`Включить ${label}`}
                        onClick={() => setDay({ enabled: !day.enabled })}
                        className="inline-flex min-h-[var(--tap)] shrink-0 cursor-pointer items-center"
                      >
                        <span className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${day.enabled ? 'bg-primary' : 'bg-muted-foreground/20'}`}>
                          <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition ${day.enabled ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
                        </span>
                      </button>
                      <span className={`w-6 text-sm font-medium ${day.enabled ? '' : 'text-foreground/40'}`}>{label}</span>
                      {day.enabled ? (
                        <div className="ml-auto flex items-center gap-1.5">
                          <TimeInput value={day.startTime} aria-label={`Начало рабочего дня, ${label}`} onChange={(v) => setDay({ startTime: v })} className="w-[88px]" />
                          <span className="text-sm text-foreground/30">—</span>
                          <TimeInput value={day.endTime} aria-label={`Конец рабочего дня, ${label}`} onChange={(v) => setDay({ endTime: v })} className="w-[88px]" />
                        </div>
                      ) : (
                        <span className="ml-auto text-xs text-foreground/40">Выходной</span>
                      )}
                    </Card>
                  )
                })}
              </div>
            )}

            {/* Честное превью: ровно те слоты, которые уйдут на сервер. */}
            {/* This preview IS the argument for the choice above, and it changes
                without any navigation — announce it (same pattern as the
                slot-step example / SlugEditor). It was silent before. */}
            <Card
              variant="tinted"
              padding="none"
              data-testid="onboarding-schedule-preview"
              role="status"
              aria-live="polite"
              className="px-3.5 py-2.5 text-sm text-foreground/70"
            >
              {(() => {
                const lines = summarizeSlots(scheduleMode === 'same' ? presetSlots(selectedPreset) : scheduleToSlots(daySchedule))
                if (lines.length === 0) return <span>Пока не выбрано ни одного рабочего дня — клиенты не смогут записаться.</span>
                return (
                  <>
                    <span className="block text-xs font-medium uppercase tracking-wide text-foreground/40">Будет сохранено</span>
                    {lines.map((line) => <span key={line} className="mt-0.5 block">{line}</span>)}
                  </>
                )
              })()}
            </Card>

            {scheduleError && (
              <p data-testid="onboarding-schedule-error" role="alert" className="text-sm text-state-error">{scheduleError}</p>
            )}

            <div className="flex gap-2">
              {/* Soft-guard: a master with no schedule is un-bookable. Confirm before skipping. */}
              <GhostButton onClick={() => setSkipScheduleOpen(true)}>Пропустить</GhostButton>
              <PrimaryButton onClick={saveScheduleStep} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Далее'}</PrimaryButton>
            </div>
            <AlertDialog open={skipScheduleOpen} onOpenChange={setSkipScheduleOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Пропустить расписание?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Без расписания клиенты не смогут вас найти и записаться. Настроить можно позже в кабинете.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Назад</AlertDialogCancel>
                  <AlertDialogAction onClick={() => { setSkipScheduleOpen(false); go(5, 'skip') }}>
                    Пропустить
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Section>
        )}

        {/* ── Step 5: location ── */}
        {step === 5 && (
          <Section title="Где вы принимаете?" subtitle="Можно указать адрес или пропустить, если выезжаете к клиенту">
            <Field label="Адрес (необязательно)">
              <MasterAddressPicker
                value={address}
                initialCoords={coords.lat != null && coords.lng != null ? { lat: coords.lat, lng: coords.lng } : null}
                cityHint={city || undefined}
                initialAccessNotes={accessNotes}
                onChange={(r) => {
                  setAddress(r.address)
                  setCoords({ lat: r.lat, lng: r.lng })
                  setGeoSource(r.lat != null && r.lng != null ? normalizeGeoSource(r.geoSource) : undefined)
                  setFiasId(r.lat != null && r.lng != null ? r.fiasId : undefined)
                  setKladrId(r.lat != null && r.lng != null ? r.kladrId : undefined)
                  setAccessNotes(Object.fromEntries(
                    Object.entries(r.accessNotes ?? {}).filter(([, v]) => typeof v === 'string' && v.trim() !== ''),
                  ) as Record<string, string>)
                }}
              />
            </Field>
            <div className="flex gap-2">
              <GhostButton onClick={() => go(6, 'skip')}>Заполнить позже</GhostButton>
              <PrimaryButton onClick={saveLocationStep} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Далее'}</PrimaryButton>
            </div>
          </Section>
        )}

        {/* ── Step 6: portfolio photos ── */}
        {step === 6 && (
          <Section title="Покажите свои работы" subtitle="Профили с фото получают в 3× больше записей. Можно добавить позже">
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p) => (
                  <div key={p.storageKey} className="relative aspect-square overflow-hidden rounded-xl border border-border-rest">
                    <Image src={p.url} alt="Работа" fill sizes="120px" className="object-cover" />
                  </div>
                ))}
              </div>
            )}
            {photos.length < MAX_ONBOARDING_PHOTOS && (
              <ImageUpload
                onUpload={uploadPhoto}
                isUploading={isUploading || busy}
                error={uploadError}
                disabled={busy}
              />
            )}
            <p className="text-xs text-foreground/40">{photos.length} из {MAX_ONBOARDING_PHOTOS} — больше фото можно добавить в портфолио после регистрации.</p>
            <div className="flex gap-2">
              <GhostButton onClick={() => finish('skip')}>{photos.length > 0 ? 'Готово' : 'Пропустить'}</GhostButton>
              {photos.length > 0 && (
                <PrimaryButton onClick={() => finish('next')} disabled={busy}>Готово</PrimaryButton>
              )}
            </div>
          </Section>
        )}

        {/* ── Step 7: done ── */}
        {/* Only a go-live-ready profile (services + schedule + address/выезд) was auto-submitted to
            moderation, so only it may show the celebratory "проверим и опубликуем" copy. When required
            steps were skipped the profile is still a DRAFT that would never be reviewed — show an honest
            state that routes the master back to finish it (the dashboard setup card guides the rest). */}
        {step === 7 && (goLiveReady ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-state-success/10 text-state-success"><Check size={28} /></div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">Профиль готов! 🎉</h1>
              <p className="mt-1 text-sm text-foreground/50">Мы проверим его и опубликуем в каталоге — обычно в течение 1 рабочего дня. После публикации клиенты смогут вас найти и записаться.</p>
            </div>
            <Card variant="flat" padding="sm" className="text-left">
              <p className="mb-2 text-sm font-medium text-foreground/70">Что улучшит профиль:</p>
              <ul className="space-y-1.5 text-sm text-foreground/60">
                <li className="flex items-center gap-2"><Share2 size={14} className="text-primary" /> Добавьте фото работ</li>
                <li className="flex items-center gap-2"><Share2 size={14} className="text-primary" /> Заполните описание и услуги</li>
                <li className="flex items-center gap-2"><Share2 size={14} className="text-primary" /> Поделитесь ссылкой на запись</li>
              </ul>
            </Card>
            <div className="flex flex-col gap-2">
              <Link href="/dashboard" className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-medium text-white hover:bg-primary/90"><LayoutDashboard size={16} /> Перейти в кабинет</Link>
              <Link href="/portfolio" className="flex items-center justify-center gap-2 rounded-xl border border-border-rest px-4 py-3 text-base font-medium text-foreground/80 hover:bg-surface-tinted"><Share2 size={16} /> Добавить фото работ</Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Rocket size={28} /></div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">Почти готово</h1>
              <p className="mt-1 text-sm text-foreground/50">Добавьте услуги и расписание, чтобы вас опубликовали. Сейчас профиль сохранён как черновик — закончите настройку в кабинете, и мы отправим его на проверку.</p>
            </div>
            <Card variant="flat" padding="sm" className="text-left">
              <p className="mb-2 text-sm font-medium text-foreground/70">Что нужно для публикации:</p>
              <ul className="space-y-1.5 text-sm text-foreground/60">
                <li className="flex items-center gap-2"><Check size={14} className="text-foreground/30" /> Услуги</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-foreground/30" /> Расписание</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-foreground/30" /> Адрес или зона выезда</li>
              </ul>
            </Card>
            <Link href="/dashboard" className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-medium text-white hover:bg-primary/90"><LayoutDashboard size={16} /> Закончить в кабинете</Link>
          </div>
        ))}

        {/* ── City pending: off-platform city ("моего города нет в списке") waitlist ── */}
        {step === STEP_CITY_PENDING && (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><MapPin size={28} /></div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">Ваш город скоро появится 🌍</h1>
              <p className="mt-1 text-sm text-foreground/50">
                {city ? `Qleex пока не работает в городе «${city}».` : 'Qleex пока не работает в вашем городе.'} Мы сохранили вашу заявку и добавим ваш профиль в каталог, как только запустим город — и напишем вам на почту.
              </p>
            </div>
            <Card variant="flat" padding="sm" className="text-left">
              <p className="text-sm text-foreground/60">
                Хотите ускорить запуск? Расскажите о Qleex знакомым мастерам из вашего города — чем больше заявок, тем быстрее мы откроемся.
              </p>
            </Card>
            <Link href="/dashboard" className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-medium text-white hover:bg-primary/90"><LayoutDashboard size={16} /> Перейти в кабинет</Link>
          </div>
        )}
      </div>
    </div>
  )
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-foreground/50">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><span className="block text-sm font-medium text-foreground/70">{label}</span>{children}</div>
}
function PrimaryButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  // `w-full` makes a lone button span the row (steps 0/1); `flex-1` keeps the
  // two-button rows (with GhostButton) an even 50/50 split (flex-basis 0% wins).
  return <button onClick={onClick} disabled={disabled} className="flex w-full flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-white shadow-sm shadow-primary/20 transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-60 disabled:active:scale-100">{children}</button>
}
function GhostButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className="flex flex-1 items-center justify-center rounded-xl border border-border-rest px-4 py-3 text-base font-medium text-foreground/70 hover:bg-surface-tinted">{children}</button>
}

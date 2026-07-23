'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonsApi, mastersApi, type SalonMasterData } from '@/lib/api'
import type { Salon } from '@/types/api'
import { Building2, Copy, Check, Users, Settings, Plus, Scissors, DoorOpen } from 'lucide-react'
import { Section, Field, FormInput, FormTextarea } from '@/components/master/MasterForm'
import { Button } from '@/components/ui/button'
import { SalonMasterCard } from '@/components/master/SalonMasterCard'
import { SalonMasterSheet } from '@/components/master/SalonMasterSheet'
import { SalonMasterScheduleSheet } from '@/components/master/SalonMasterScheduleSheet'
import { SalonMasterServicesSheet } from '@/components/master/SalonMasterServicesSheet'
import { SalonServicesCatalog } from '@/components/master/SalonServicesCatalog'
import { SalonResourcesCatalog } from '@/components/master/SalonResourcesCatalog'
import {
  useSalonMasters, useCreateSalonMaster, useUpdateSalonMaster,
  useDeactivateSalonMaster, useReplaceSalonMasterSchedule, useReplaceSalonMasterServices,
  useSetSalonMasterScheduleConfig,
} from '@/hooks/useSalonMasters'
import { todayStr } from '@/app/master/schedule/schedule-utils'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { AvatarUpload } from '@/components/ui/AvatarUpload'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { SalonLocationSection } from '@/components/salon/SalonLocationSection'

export default function SalonPage() {
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  const { data: salon, isLoading: salonLoading } = useQuery({
    queryKey: ['salon', 'me'],
    queryFn: () => salonsApi.getMySalon().then((r) => r.data.data!),
    retry: false,
    enabled: profile?.profileType === 'SALON_OWNER',
  })

  const isLoading = profileLoading || salonLoading

  if (isLoading) return <SalonSkeleton />

  // Route guard: only SALON_OWNER
  if (profile?.profileType !== 'SALON_OWNER') {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-tinted mb-4">
          <Building2 size={28} className="text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold text-foreground">Эта страница для владельцев салонов</h2>
        <p className="mt-2 text-sm text-muted-foreground max-w-sm">
          Чтобы управлять салоном, смените тип профиля в настройках
        </p>
        <Link
          href="/master/profile"
          className="mt-4 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
        >
          Перейти в профиль
        </Link>
      </div>
    )
  }

  if (!salon) return <SalonSkeleton />

  return <SalonDashboard salon={salon} />
}

/* ── Tabs ─────────────────────────────────────────────────────────── */

type Tab = 'info' | 'services' | 'masters' | 'resources'

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'info', label: 'Инфо', icon: Settings },
  { key: 'services', label: 'Услуги', icon: Scissors },
  { key: 'masters', label: 'Мастера', icon: Users },
  { key: 'resources', label: 'Ресурсы', icon: DoorOpen },
]

/* ── Dashboard ────────────────────────────────────────────────────── */

// Use the generated OpenAPI type as the single source of truth — avoids
// the earlier narrower-local-interface + double-cast footgun. Branding form
// fields below only read a subset; extra fields ride along for free.
type SalonData = Salon

function SalonDashboard({ salon }: { salon: SalonData }) {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('info')
  const [copied, setCopied] = useState(false)

  // Edit state
  const [editName, setEditName] = useState(salon.name)
  const [editLogo, setEditLogo] = useState(salon.logoUrl ?? '')
  const [editDescription, setEditDescription] = useState(salon.description ?? '')

  const update = useMutation({
    mutationFn: () => salonsApi.update({
      name: editName,
      logoUrl: editLogo || undefined,
      description: editDescription || undefined,
    }),
    onSuccess: () => {
      toast.success('Салон обновлён')
      queryClient.invalidateQueries({ queryKey: ['salon', 'me'] })
    },
    onError: (err) => handleMutationError(err),
  })

  const salonUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/salons/${salon.id}`

  function handleCopy() {
    navigator.clipboard.writeText(salonUrl)
    setCopied(true)
    toast.success('Ссылка скопирована')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 ring-1 ring-primary/10">
          <Building2 size={22} className="text-primary" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">{salon.name}</h1>
          <p className="text-sm text-muted-foreground">{salon.masterCount} мастер(ов)</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-surface-tinted p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all',
              tab === key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* Tab: Info */}
      {tab === 'info' && (
        <div className="space-y-5">
          {/* Public link */}
          <Card variant="flat" padding="sm">
            <p className="text-xs font-medium text-muted-foreground mb-2">Публичная ссылка</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-xl bg-surface-tinted px-3 py-2 text-sm text-muted-foreground">{salonUrl}</code>
              <button
                onClick={handleCopy}
                aria-label="Скопировать ссылку"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-rest text-muted-foreground transition-colors hover:bg-surface-tinted"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </Card>

          {/* Edit form */}
          <Section title="Настройки салона" description="Информация, которую увидят клиенты">
            <Field label="Название" required>
              <FormInput value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Beauty Studio" />
            </Field>
            <AvatarUpload
              currentUrl={editLogo || undefined}
              onUploaded={(url) => setEditLogo(url)}
              shape="rounded"
              label="Логотип салона"
            />
            <Field label="Описание" hint="Расскажите о салоне — до 2000 символов">
              <FormTextarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Наш салон специализируется на..."
                rows={4}
                maxLength={2000}
              />
            </Field>
            <Button
              className="w-full rounded-xl h-11 font-semibold"
              onClick={() => update.mutate()}
              disabled={!editName.trim() || update.isPending}
            >
              {update.isPending ? 'Сохраняем...' : 'Сохранить'}
            </Button>
          </Section>

          {/* Location (Phase 2C) — salon address + access notes on a
              separate section so the edit form above stays focused on
              branding fields. */}
          <Section title="Где находится салон" description="Адрес, который увидят клиенты в каталоге и на карте">
            {/* SalonData is the full Salon type from OpenAPI — no double-cast
                through unknown (re-audit N15). The earlier `salon! as unknown
                as Salon` path hid a silent divergence risk: if the local
                interface ever fell behind the generated type, the cast would
                still compile. Now the two are one. */}
            <SalonLocationSection salon={salon} />
          </Section>
        </div>
      )}

      {/* Tab: Services catalog */}
      {tab === 'services' && <SalonServicesCatalog />}

      {/* Tab: Masters */}
      {tab === 'masters' && <SalonMastersTab />}

      {/* Tab: Resources (rooms / equipment) */}
      {tab === 'resources' && <SalonResourcesCatalog />}
    </div>
  )
}

/* ── Masters Tab ──────────────────────────────────────────────────── */

function SalonMastersTab() {
  const { data: masters = [], isLoading } = useSalonMasters()
  const createMaster = useCreateSalonMaster()
  const updateMaster = useUpdateSalonMaster()
  const deactivateMaster = useDeactivateSalonMaster()
  const replaceSchedule = useReplaceSalonMasterSchedule()
  const setScheduleConfig = useSetSalonMasterScheduleConfig()
  const replaceServices = useReplaceSalonMasterServices()
  // ISO yyyy-MM-dd — CyclicScheduleEditor parses this; mirrors the individual page's `todayStr()`.
  const today = todayStr()

  const [masterSheetOpen, setMasterSheetOpen] = useState(false)
  const [editingMaster, setEditingMaster] = useState<SalonMasterData | null>(null)
  const [scheduleSheetMaster, setScheduleSheetMaster] = useState<SalonMasterData | null>(null)
  const [servicesSheetMaster, setServicesSheetMaster] = useState<SalonMasterData | null>(null)

  function openCreate() {
    setEditingMaster(null)
    setMasterSheetOpen(true)
  }

  function openEdit(master: SalonMasterData) {
    setEditingMaster(master)
    setMasterSheetOpen(true)
  }

  function handleSaveMaster(data: { displayName: string; avatarUrl?: string; bio?: string }) {
    if (editingMaster) {
      updateMaster.mutate({ id: editingMaster.id, ...data }, { onSuccess: () => setMasterSheetOpen(false) })
    } else {
      createMaster.mutate(data, { onSuccess: () => setMasterSheetOpen(false) })
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 rounded-2xl motion-shimmer" />)}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {masters.length === 0 && (
        <div className="flex flex-col items-center py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-tinted mb-3">
            <Users size={24} className="text-muted-foreground/50" />
          </div>
          <p className="text-sm text-muted-foreground">Добавьте мастеров, которые работают в вашем салоне</p>
        </div>
      )}

      {masters.map((master) => (
        <SalonMasterCard
          key={master.id}
          master={master}
          onEdit={() => openEdit(master)}
          onEditSchedule={() => setScheduleSheetMaster(master)}
          onEditServices={() => setServicesSheetMaster(master)}
          onDelete={() => {
            // Destructive: drops the master from booking flow. Confirm before firing.
            if (window.confirm('Деактивировать этого мастера? Он(а) перестанет принимать записи через салон.')) {
              deactivateMaster.mutate(master.id)
            }
          }}
          // Per-card spinner — don't disable every card while one is being deactivated.
          isDeleting={deactivateMaster.isPending && deactivateMaster.variables === master.id}
        />
      ))}

      <button
        onClick={openCreate}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-rest py-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/30 hover:bg-surface-tinted/50 hover:text-foreground"
      >
        <Plus size={16} /> Добавить мастера
      </button>

      {/* Sheets */}
      <SalonMasterSheet
        open={masterSheetOpen}
        onOpenChange={setMasterSheetOpen}
        master={editingMaster}
        onSave={handleSaveMaster}
        isPending={createMaster.isPending || updateMaster.isPending}
      />

      <SalonMasterScheduleSheet
        open={!!scheduleSheetMaster}
        onOpenChange={(v) => { if (!v) setScheduleSheetMaster(null) }}
        master={scheduleSheetMaster}
        onSave={(slots) => {
          if (scheduleSheetMaster) {
            replaceSchedule.mutate({ id: scheduleSheetMaster.id, slots }, { onSuccess: () => setScheduleSheetMaster(null) })
          }
        }}
        onSaveScheduleConfig={(payload) => {
          if (scheduleSheetMaster) {
            setScheduleConfig.mutate({ id: scheduleSheetMaster.id, payload }, { onSuccess: () => setScheduleSheetMaster(null) })
          }
        }}
        onClearToWeekly={() => {
          // Silent CYCLIC→WEEKLY: persist the clear but keep the sheet open so the owner
          // can immediately set weekly hours (a modal can't leave them on the page like /master/schedule does).
          if (scheduleSheetMaster) {
            setScheduleConfig.mutate({ id: scheduleSheetMaster.id, payload: { scheduleType: 'WEEKLY' } })
          }
        }}
        isPending={replaceSchedule.isPending}
        scheduleConfigPending={setScheduleConfig.isPending}
        today={today}
      />

      <SalonMasterServicesSheet
        open={!!servicesSheetMaster}
        onOpenChange={(v) => { if (!v) setServicesSheetMaster(null) }}
        master={servicesSheetMaster}
        onSave={(services) => {
          if (servicesSheetMaster) {
            replaceServices.mutate({ id: servicesSheetMaster.id, services }, { onSuccess: () => setServicesSheetMaster(null) })
          }
        }}
        isPending={replaceServices.isPending}
      />
    </div>
  )
}

/* ── Skeleton ─────────────────────────────────────────────────────── */

function SalonSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3.5">
        <div className="h-12 w-12 rounded-2xl motion-shimmer" />
        <div className="space-y-2">
          <div className="h-5 w-40 rounded-lg motion-shimmer" />
          <div className="h-3 w-24 rounded-lg motion-shimmer" />
        </div>
      </div>
      <div className="h-10 rounded-xl motion-shimmer" />
      <div className="h-64 rounded-2xl motion-shimmer" />
    </div>
  )
}

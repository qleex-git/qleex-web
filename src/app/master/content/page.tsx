'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { notFound } from 'next/navigation'
import { Sparkles, Copy, Check, Info } from 'lucide-react'
import { mastersApi } from '@/lib/api'
import { isContentEnabled } from '@/lib/features'
import { useGenerateContent } from '@/hooks/useContent'
import { toClient } from '@/lib/urls'
import { PageHeader } from '@/components/layout/PageHeader'
import { StyledQr } from '@/components/master/StyledQr'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { ContentPlatform, ContentTone, ContentVariant } from '@/lib/api'

const PLATFORMS: { value: ContentPlatform; label: string }[] = [
  { value: 'VK', label: 'VK' }, { value: 'TELEGRAM', label: 'Telegram' }, { value: 'AVITO', label: 'Avito' },
]
const TONES: { value: ContentTone; label: string }[] = [
  { value: 'FRIENDLY', label: 'Дружелюбный' }, { value: 'PROFESSIONAL', label: 'Деловой' }, { value: 'SALES', label: 'Акция' },
]

export default function MasterContentPage() {
  // Build-time flag guard — mirrors the backend app.content.enabled 404.
  if (!isContentEnabled()) notFound()

  return (
    <div className="space-y-6">
      <PageHeader title="Контент-студия" description="Готовые посты для соцсетей со ссылкой на запись" />
      <Studio />
    </div>
  )
}

function Studio() {
  const [platform, setPlatform] = useState<ContentPlatform>('VK')
  const [tone, setTone] = useState<ContentTone>('FRIENDLY')
  const [serviceId, setServiceId] = useState('')

  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })
  const services = profile?.services ?? []

  const gen = useGenerateContent()
  const result = gen.data
  const bookingUrl = result?.bookingPath ? toClient(result.bookingPath) : null

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border-rest bg-white p-4 sm:p-6 space-y-4">
        <Segmented label="Площадка" options={PLATFORMS} value={platform} onChange={setPlatform} />
        <Segmented label="Тон" options={TONES} value={tone} onChange={setTone} />
        {services.length > 0 && (
          <div>
            {/* eslint-disable-next-line jsx-a11y/label-has-for */}
            <label htmlFor="content-service" className="mb-1 block text-[13px] font-medium text-foreground">Услуга <span className="text-muted-foreground">(необязательно)</span></label>
            <select
              id="content-service" data-testid="content-service-select"
              value={serviceId} onChange={(e) => setServiceId(e.target.value)}
              className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">Без услуги</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
        )}
        <button
          type="button" data-testid="content-generate-btn"
          onClick={() => gen.mutate({ platform, tone, serviceId: serviceId || undefined })}
          disabled={gen.isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50"
        >
          <Sparkles size={16} /> {gen.isPending ? 'Генерируем…' : 'Сгенерировать'}
        </button>
      </div>

      {result && (
        <div className="space-y-3" data-testid="content-results">
          {!bookingUrl && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
              <Info size={14} className="mt-0.5 shrink-0" /> Создайте короткую ссылку (vanity URL) в профиле — тогда она автоматически подставится в пост.
            </p>
          )}
          {(result.variants ?? []).map((v) => <VariantCard key={v.label} variant={v} bookingUrl={bookingUrl} />)}
          {bookingUrl && (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border-rest bg-white p-4">
              <StyledQr data={bookingUrl} size={140} />
              <span className="text-[12px] text-muted-foreground">QR на запись</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-foreground">{label}</p>
      <div className="flex gap-1.5" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value} type="button" aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex-1 rounded-full px-3 py-2 text-[13px] font-semibold transition-colors',
              value === o.value ? 'bg-primary text-white' : 'bg-surface-tinted text-muted-foreground hover:text-foreground',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function VariantCard({ variant, bookingUrl }: { variant: ContentVariant; bookingUrl: string | null }) {
  const [copied, setCopied] = useState(false)
  // Substitute the {link} token with the real booking URL (or strip it when the master has no slug).
  const text = variant.text.replaceAll('{link}', bookingUrl ?? '').replace(/[ \t]+$/gm, '').trim()

  function copy() {
    navigator.clipboard?.writeText(text).then(
      () => { setCopied(true); toast.success('Скопировано'); setTimeout(() => setCopied(false), 1500) },
      () => toast.error('Не удалось скопировать'),
    )
  }

  return (
    <div data-testid="content-variant" className="rounded-2xl border border-border-rest bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">{variant.label}</span>
        <button type="button" data-testid="content-copy-btn" onClick={copy} className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:text-primary/80">
          {copied ? <Check size={14} /> : <Copy size={14} />} Копировать
        </button>
      </div>
      <p className="whitespace-pre-wrap text-[13px] text-foreground">{text}</p>
    </div>
  )
}

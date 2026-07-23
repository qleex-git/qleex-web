'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Sparkles, Copy, Check, Info } from 'lucide-react'
import { mastersApi } from '@/lib/api'
import { useGenerateContent } from '@/hooks/useContent'
import { toClient } from '@/lib/urls'
import { StyledQr } from '@/components/master/StyledQr'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ContentVariant } from '@/lib/api'

/** Radix forbids an empty-string item value; this stands in for "no service". */
const NO_SERVICE = '__none__'

// Per-style accent for the gallery chips — purely visual, keyed by the RU label the backend returns.
const STYLE_ACCENT: Record<string, string> = {
  Дружелюбный: 'bg-primary/10 text-primary',
  Деловой: 'bg-muted text-foreground/70',
  Акция: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  Личный: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  Лаконичный: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
}

/**
 * Контент-студия — ready-to-post social captions for the booking link, living INSIDE Продвижение (no
 * separate page/nav entry). The master optionally picks a service, taps «Сгенерировать», and gets a
 * gallery with one caption per STYLE (warm / formal / promo / personal / terse) — copy whichever fits
 * their voice. No platform selector: the same text pastes anywhere. Gated by isContentEnabled() at the
 * call site (mirrors the backend `app.content.enabled` 404).
 */
export function ContentStudio() {
  const [serviceId, setServiceId] = useState('')

  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false, // a no-profile master 404s — match the other ['master','me'] subscribers, don't retry-storm
  })
  const services = profile?.services ?? []

  const gen = useGenerateContent()
  const result = gen.data
  const bookingUrl = result?.bookingPath ? toClient(result.bookingPath) : null
  // Attribute bookings made from these posts / the QR to the master's shared link
  // (matches ShareProfileCard / ShareAssetsCard / ServiceShareButton).
  const sharedUrl = bookingUrl ? `${bookingUrl}?source=shared` : null

  return (
    <Card asChild variant="flat" padding="sm" className="sm:p-6 space-y-4">
    <section>
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Sparkles size={18} />
        </span>
        <div>
          <h2 className="font-display text-base font-semibold text-foreground">Контент для соцсетей</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Готовые посты со ссылкой на запись — выберите стиль и опубликуйте где угодно
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {services.length > 0 && (
          <div className="flex-1">
            {/* eslint-disable-next-line jsx-a11y/label-has-for */}
            <label htmlFor="content-service" className="mb-1 block text-sm font-medium text-foreground">
              Услуга <span className="text-muted-foreground">(необязательно)</span>
            </label>
            {/* "Без услуги" must stay re-selectable, and Radix rejects an empty item
                value — hence the sentinel, mapped back to '' so `serviceId` keeps the
                exact same shape the mutation below already expects. */}
            <Select value={serviceId || NO_SERVICE} onValueChange={(v) => setServiceId(v === NO_SERVICE ? '' : v)}>
              <SelectTrigger id="content-service" data-testid="content-service-select" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_SERVICE}>Без услуги</SelectItem>
                {services.map((s) => <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        <button
          type="button"
          data-testid="content-generate-btn"
          onClick={() => gen.mutate({ serviceId: serviceId || undefined })}
          disabled={gen.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50"
        >
          <Sparkles size={16} /> {gen.isPending ? 'Генерируем…' : result ? 'Сгенерировать ещё' : 'Сгенерировать'}
        </button>
      </div>

      {result && (
        <div className="space-y-3" data-testid="content-results">
          {!bookingUrl && (
            <p className="flex items-start gap-2 rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning">
              <Info size={14} className="mt-0.5 shrink-0" /> Создайте короткую ссылку (vanity URL) в профиле — тогда она автоматически подставится в пост.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {(result.variants ?? []).map((v) => <VariantCard key={v.label} variant={v} bookingUrl={sharedUrl} />)}
          </div>
          {bookingUrl && (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border-rest bg-surface-tinted/40 p-4">
              <StyledQr data={sharedUrl ?? bookingUrl} size={140} />
              <span className="text-xs text-muted-foreground">QR на запись — для сторис или визитки</span>
            </div>
          )}
        </div>
      )}
    </section>
    </Card>
  )
}

function VariantCard({ variant, bookingUrl }: { variant: ContentVariant; bookingUrl: string | null }) {
  const [copied, setCopied] = useState(false)
  // Substitute the {link} token with the real booking URL (or strip it when the master has no slug).
  const text = variant.text.replaceAll('{link}', bookingUrl ?? '').replace(/[ \t]+$/gm, '').trim()
  const accent = STYLE_ACCENT[variant.label] ?? 'bg-primary/10 text-primary'

  function copy() {
    navigator.clipboard?.writeText(text).then(
      () => { setCopied(true); toast.success('Скопировано'); setTimeout(() => setCopied(false), 1500) },
      () => toast.error('Не удалось скопировать'),
    )
  }

  return (
    <Card data-testid="content-variant" variant="flat" padding="sm">
      <div className="mb-2 flex items-center justify-between">
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', accent)}>{variant.label}</span>
        <button type="button" data-testid="content-copy-btn" onClick={copy} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80">
          {copied ? <Check size={14} /> : <Copy size={14} />} Копировать
        </button>
      </div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{text}</p>
    </Card>
  )
}

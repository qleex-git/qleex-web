'use client'

import { useEffect, useRef, useState } from 'react'
import { Card } from '@/components/ui/card'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, AlertCircle, Loader2, Smartphone, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { mastersApi } from '@/lib/api'
import { extractError } from '@/app/auth/utils'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'

type FnsStatus = 'NOT_BOUND' | 'PENDING' | 'BOUND' | 'REVOKED' | 'FAILED'

interface PartnerStatus {
  status: FnsStatus
  boundAt: string | null
  revokedAt: string | null
  grantedPermissions: string[]
  lastVerifiedAt: string | null
  bindIntentAt: string | null
  partnerCertConfigured: boolean
}

interface BindIntent {
  status: FnsStatus
  partnerName: string
  partnerInn: string
  instructions: string[]
  requestedPermissions: string[]
  expiresAt: string
  ready: boolean
}

const STATUS_LABEL: Record<FnsStatus, { label: string; tone: 'idle' | 'pending' | 'success' | 'error' }> = {
  NOT_BOUND: { label: 'Не подключено', tone: 'idle' },
  PENDING: { label: 'Ожидает подтверждения в «Мой налог»', tone: 'pending' },
  BOUND: { label: 'Активно', tone: 'success' },
  REVOKED: { label: 'Отключено', tone: 'idle' },
  FAILED: { label: 'Ошибка подключения', tone: 'error' },
}

export default function FnsPartnerPage() {
  const isReady = useRequireAuth()
  const router = useRouter()

  const [status, setStatus] = useState<PartnerStatus | null>(null)
  const [intent, setIntent] = useState<BindIntent | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchedFor = useRef<boolean>(false)

  useEffect(() => {
    if (!isReady || fetchedFor.current) return
    fetchedFor.current = true
    let cancelled = false
    setLoading(true)
    mastersApi.fnsStatus()
      .then((res) => { if (!cancelled) setStatus(res.data.data ?? null) })
      .catch((err) => { if (!cancelled) setError(extractError(err, 'Не удалось загрузить статус')) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [isReady])

  if (!isReady) return null

  async function startBind() {
    setSubmitting(true)
    try {
      const res = await mastersApi.fnsBindIntent()
      const intentData = res.data.data!
      setIntent(intentData)
      // Refresh status to reflect PENDING
      const s = await mastersApi.fnsStatus()
      setStatus(s.data.data ?? null)
    } catch (err) {
      toast.error(extractError(err, 'Не удалось начать подключение'))
    } finally {
      setSubmitting(false)
    }
  }

  async function performCancelBind() {
    setSubmitting(true)
    try {
      const res = await mastersApi.fnsCancelBind()
      setStatus(res.data.data ?? null)
      setIntent(null)
      toast.success('Подключение отменено')
      setConfirmCancelOpen(false)
    } catch (err) {
      toast.error(extractError(err, 'Не удалось отменить'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-20 sm:px-8">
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
          Подключение «Мой налог»
        </h1>
      </div>

      {/* Intro */}
      <p className="mb-6 text-sm leading-relaxed text-text-secondary">
        Qleex может автоматически выпускать чеки НПД от вашего имени и
        отправлять их в ФНС, как только клиент оплачивает услугу через
        Платформу. Это снимает с вас обязанность формировать чек вручную в
        «Мой налог» после каждого визита (422-ФЗ ст.14). Подключение
        одноразовое, отменяется в любой момент.
      </p>

      {/* Loading */}
      {loading && (
        <Card variant="flat" padding="sm" className="flex-row items-center gap-2 text-sm text-text-secondary">
          <Loader2 size={16} className="animate-spin" />
          Загружаем статус…
        </Card>
      )}

      {/* Error */}
      {error && (
        <div role="alert" className="rounded-2xl border border-state-error/30 bg-state-error/5 p-4 text-sm text-state-error">
          {error}
        </div>
      )}

      {/* Current status */}
      {!loading && status && (
        <StatusCard
          status={status}
          onStartBind={startBind}
          onCancelBind={() => setConfirmCancelOpen(true)}
          submitting={submitting}
        />
      )}

      {/* Instructions panel — appears after intent fired */}
      {intent && (
        <InstructionsCard intent={intent} />
      )}

      {/* Permission scope explanation */}
      <Card asChild variant="flat" padding="sm" className="mt-6 block">
      <details>
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Какие разрешения мы запрашиваем
        </summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-text-secondary">
          <li>
            <strong>INCOME_REGISTRATION</strong> — регистрация дохода
            (выпуск чека) при поступлении оплаты от клиента;
          </li>
          <li>
            <strong>CANCEL_INCOME</strong> — отмена выпущенных нами чеков
            при возвратах;
          </li>
          <li>
            <strong>INCOME_LIST</strong> — чтение истории выпущенных чеков
            для сверки и отчётности;
          </li>
          <li>
            <strong>INCOME_SUMMARY</strong> — агрегированные данные по доходам
            для виджетов в кабинете мастера.
          </li>
        </ul>
        <p className="mt-3 text-xs text-text-muted">
          Мы НЕ запрашиваем разрешения на оплату налога от вашего имени, на
          управление другими партнёрами, или на отмену чеков, выпущенных не
          нашей Платформой. Полный список разрешений — в{' '}
          <Link href="/legal/master-terms" className="text-primary hover:underline">
            Условиях для мастеров
          </Link>
          .
        </p>
      </details>
      </Card>

      <p className="mt-6 text-center text-xs text-text-muted">
        После подключения статус обновится в течение нескольких минут.
        Если у вас возникли вопросы — напишите в поддержку через раздел
        «Помощь».
      </p>
      <ConfirmDestructiveDialog
        open={confirmCancelOpen}
        onOpenChange={setConfirmCancelOpen}
        title="Отменить подключение к «Мой налог»?"
        description="Чеки нужно будет выпускать вручную через приложение «Мой налог»."
        confirmLabel="Отменить подключение"
        pendingLabel="Отменяем…"
        pending={submitting}
        onConfirm={performCancelBind}
        testId="fns-cancel-confirm"
      />
    </div>
  )
}

function StatusCard({
  status,
  onStartBind,
  onCancelBind,
  submitting,
}: {
  status: PartnerStatus
  onStartBind: () => void
  onCancelBind: () => void
  submitting: boolean
}) {
  const meta = STATUS_LABEL[status.status]

  const toneClass = {
    idle: 'border-border-rest bg-card',
    pending: 'border-state-warning/30 bg-state-warning/5',
    success: 'border-state-success/30 bg-state-success/5',
    error: 'border-state-error/30 bg-state-error/5',
  }[meta.tone]

  return (
    <div className={`rounded-2xl border ${toneClass} p-5`}>
      <div className="flex items-start gap-3">
        {meta.tone === 'success' && <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-state-success" />}
        {meta.tone === 'error' && <AlertCircle size={20} className="mt-0.5 shrink-0 text-state-error" />}
        {meta.tone === 'pending' && <Loader2 size={20} className="mt-0.5 shrink-0 animate-spin text-state-warning" />}
        {meta.tone === 'idle' && <Smartphone size={20} className="mt-0.5 shrink-0 text-text-muted" />}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Статус: {meta.label}
          </p>
          {status.status === 'BOUND' && status.boundAt && (
            <p className="mt-1 text-xs text-text-muted">
              Подключено {new Date(status.boundAt).toLocaleDateString('ru-RU')}
            </p>
          )}
          {status.status === 'PENDING' && status.bindIntentAt && (
            <p className="mt-1 text-xs text-text-muted">
              Ожидаем подтверждения с {new Date(status.bindIntentAt).toLocaleDateString('ru-RU')}.
              После подтверждения в «Мой налог» статус обновится автоматически.
            </p>
          )}
          {!status.partnerCertConfigured && (
            <p className="mt-2 rounded-md bg-surface-tinted px-2 py-1.5 text-xs text-text-muted">
              ⚙️ Подключение к ФНС находится в стадии активации (Платформа
              ожидает сертификат от ФНС России — типовой срок 1-2 месяца).
              Заявка сохраняется и автоматически уйдёт в ФНС после активации.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {status.status === 'NOT_BOUND' || status.status === 'REVOKED' || status.status === 'FAILED' ? (
          <Button
            data-testid="fns-start-bind"
            onClick={onStartBind}
            disabled={submitting}
            className="flex-1"
          >
            {submitting ? 'Запускаем…' : 'Подключить «Мой налог»'}
          </Button>
        ) : (
          <Button
            data-testid="fns-cancel-bind"
            variant="ghost"
            onClick={onCancelBind}
            disabled={submitting}
            className="flex-1"
          >
            {submitting ? 'Отменяем…' : status.status === 'BOUND' ? 'Отключить' : 'Отменить заявку'}
          </Button>
        )}
      </div>
    </div>
  )
}

function InstructionsCard({ intent }: { intent: BindIntent }) {
  return (
    <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-5">
      <h2 className="text-base font-semibold text-foreground">
        Что делать дальше
      </h2>
      <p className="mt-2 text-sm text-text-secondary">
        Откройте «Мой налог» и подтвердите подключение партнёра{' '}
        <strong className="text-foreground">{intent.partnerName}</strong>{' '}
        (ИНН {intent.partnerInn}). Если приложения ещё нет — скачайте по
        ссылкам ниже.
      </p>

      <ol className="mt-4 space-y-3">
        {intent.instructions.map((step, idx) => (
          <li key={idx} className="flex gap-3 text-sm leading-relaxed text-text-deep">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
              {idx + 1}
            </span>
            <span className="flex-1">{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-wrap gap-2">
        <a
          href="https://lknpd.nalog.ru/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-full border border-border-rest bg-card px-4 py-2 text-xs font-medium text-foreground hover:border-border-focus"
        >
          Открыть lknpd.nalog.ru <ExternalLink size={11} />
        </a>
        <a
          href="https://apps.apple.com/ru/app/мой-налог/id1437518854"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-full border border-border-rest bg-card px-4 py-2 text-xs font-medium text-foreground hover:border-border-focus"
        >
          Установить на iPhone <ExternalLink size={11} />
        </a>
        <a
          href="https://play.google.com/store/apps/details?id=com.gnivts.selfemployed"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-full border border-border-rest bg-card px-4 py-2 text-xs font-medium text-foreground hover:border-border-focus"
        >
          Установить на Android <ExternalLink size={11} />
        </a>
      </div>

      <p className="mt-4 text-xs text-text-muted">
        Действительно до{' '}
        {new Date(intent.expiresAt).toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'long',
        })}
        . После этой даты заявку нужно будет создать заново.
      </p>
    </div>
  )
}

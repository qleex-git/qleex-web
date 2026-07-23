'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { emailCampaignsApi } from '@/lib/admin-email-campaigns-api'
import { handleStaffError } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { FormError } from '@/components/ui/form-error'
import { PageHeader } from '@/components/layout/PageHeader'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { AlertCircle } from 'lucide-react'

const DEFAULT_AUDIENCE_FILTER = `{
  "roles": ["CLIENT"]
}`

const schema = z.object({
  title: z.string().min(1, 'Укажите название').max(200, 'Не больше 200 символов'),
  subject: z.string().min(1, 'Укажите тему письма').max(200, 'Не больше 200 символов'),
  bodyHtml: z.string().min(10, 'Текст письма обязателен'),
  audienceFilter: z.string().refine((v) => {
    try {
      const parsed = JSON.parse(v)
      return typeof parsed === 'object' && parsed != null && !Array.isArray(parsed)
    } catch {
      return false
    }
  }, 'Поле должно быть валидным JSON-объектом'),
})

type FormShape = z.infer<typeof schema>

/** Both fields hold source (HTML / JSON), so they keep the mono face; every
 *  other aspect now comes from the `ui/textarea` primitive. */
const textareaCls = 'font-mono'

export default function NewEmailCampaignPage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const role = user?.role ?? ''
  const allowed = hasPermission(role, 'MANAGE_EMAIL_CAMPAIGNS')

  // Per-tab idempotency key — re-submitting the same form dedupes
  // server-side via UNIQUE on email_campaigns.idempotency_key.
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : '',
  )

  const form = useForm<FormShape>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      subject: '',
      bodyHtml: '<p>Здравствуйте!</p>\n<p>Ваш текст здесь.</p>',
      audienceFilter: DEFAULT_AUDIENCE_FILTER,
    },
  })

  const create = useMutation({
    mutationFn: (values: FormShape) =>
      emailCampaignsApi.create({ ...values, idempotencyKey: idempotencyKey || undefined }),
    onSuccess: (res) => {
      const created = res.data.data!
      toast.success('Черновик создан. Пригласите Оператора B на review.')
      router.push(`/admin/email-campaigns/${created.id}`)
    },
    onError: handleStaffError,
  })

  if (!allowed) {
    return <AccessDenied />
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Новая рассылка"
        description="После создания черновик нужно одобрить другому администратору (правило двух операторов)."
        backHref="/admin/email-campaigns"
      />

      <div className="rounded-2xl border border-state-warning/30 bg-state-warning/5 p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 mt-0.5 text-state-warning shrink-0" aria-hidden />
          <div className="text-sm">
            <p className="font-medium">Правило двух операторов</p>
            <p className="text-text-muted mt-1">
              Этот черновик НЕ может быть запланирован вами после создания. Второй администратор должен пройти{' '}
              <a
                href="https://github.com/qleex-git/Qleex/blob/master/docs/runbooks/email-campaigns-content-review.md"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                10-pt чек-лист
              </a>{' '}
              и вызвать <code className="bg-surface-tinted px-1 py-0.5 rounded text-xs">/approve</code>.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={form.handleSubmit((v) => create.mutate(v))}
        className="space-y-4"
        noValidate
      >
        <div>
          <Label htmlFor="title">Название кампании</Label>
          <Input
            id="title"
            placeholder="Например: Майская акция 2026"
            error={!!form.formState.errors.title}
            errorId="title-error"
            {...form.register('title')}
          />
          <FormError id="title-error" className="mt-1">
            {form.formState.errors.title?.message}
          </FormError>
          <p className="text-xs text-text-muted mt-1">
            Видно только в админ-панели. Не показывается получателям.
          </p>
        </div>

        <div>
          <Label htmlFor="subject">Тема письма</Label>
          <Input
            id="subject"
            placeholder="Например: 30% скидка на майские"
            maxLength={78}
            error={!!form.formState.errors.subject}
            errorId="subject-error"
            {...form.register('subject')}
          />
          <FormError id="subject-error" className="mt-1">
            {form.formState.errors.subject?.message}
          </FormError>
          <p className="text-xs text-text-muted mt-1">
            ≤ 78 символов. Без ALL-CAPS длиннее 6 символов и без !!!.
          </p>
        </div>

        <div>
          <Label htmlFor="bodyHtml">Содержимое (HTML)</Label>
          <Textarea
            id="bodyHtml"
            rows={10}
            resize="vertical"
            className={textareaCls}
            error={!!form.formState.errors.bodyHtml}
            errorId="bodyHtml-error"
            {...form.register('bodyHtml')}
          />
          <FormError id="bodyHtml-error" className="mt-1">
            {form.formState.errors.bodyHtml?.message}
          </FormError>
          <p className="text-xs text-text-muted mt-1">
            HTML очищается серверным jsoup safelist&apos;ом перед сохранением.
            {' '}<code className="bg-surface-tinted px-1 py-0.5 rounded text-xs">&lt;script&gt;</code>,{' '}
            <code className="bg-surface-tinted px-1 py-0.5 rounded text-xs">on*</code> атрибуты и{' '}
            <code className="bg-surface-tinted px-1 py-0.5 rounded text-xs">javascript:</code> URLs автоматически удаляются.
          </p>
        </div>

        <div>
          <Label htmlFor="audienceFilter">Фильтр аудитории (JSON)</Label>
          <Textarea
            id="audienceFilter"
            rows={6}
            resize="vertical"
            className={textareaCls}
            error={!!form.formState.errors.audienceFilter}
            errorId="audienceFilter-error"
            {...form.register('audienceFilter')}
          />
          <FormError id="audienceFilter-error" className="mt-1">
            {form.formState.errors.audienceFilter?.message}
          </FormError>
          <p className="text-xs text-text-muted mt-1">
            Поля: <code>roles</code>, <code>hasBookings</code>, <code>lastBookingAfter</code>,{' '}
            <code>totalBookingsMin</code>, <code>registeredAfter</code>, <code>userIds</code> (массив UUID
            для канарей­ной отправки). Размер аудитории посмотрите через preview на странице черновика.
          </p>
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Создаём...' : 'Создать черновик'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/admin/email-campaigns')}
            disabled={create.isPending}
          >
            Отмена
          </Button>
        </div>
      </form>
    </div>
  )
}

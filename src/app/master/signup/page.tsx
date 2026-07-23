'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError } from '@/components/ui/form-error'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { mastersApi } from '@/lib/api'
import { extractError } from '@/app/auth/utils'
import {
  validateInn,
  innExpectedLength,
  innErrorMessage,
  type InnError,
} from '@/lib/inn'
import { cn } from '@/lib/utils'

type TaxStatus = 'NPD' | 'IP' | 'OOO'

interface FormDescriptor {
  value: TaxStatus
  title: string
  subtitle: string
  pros: string[]
  legalCite: string
}

const FORMS: FormDescriptor[] = [
  {
    value: 'NPD',
    title: 'Самозанятый (НПД)',
    subtitle: 'Налог 4% / 6%, лимит 2,4 М ₽/год',
    pros: [
      'Регистрация за 5 минут через «Мой налог»',
      'Чек выпускается мастером в момент оплаты',
      'Без отчётности, без ККТ',
    ],
    legalCite: '422-ФЗ от 27.11.2018',
  },
  {
    value: 'IP',
    title: 'Индивидуальный предприниматель (ИП)',
    subtitle: 'Патент / УСН / ОСНО, без лимита дохода',
    pros: [
      'Без лимита 2,4 М ₽',
      'Возможность найма работников',
      'Чеки через ККТ или агентскую схему',
    ],
    legalCite: 'НК РФ ч.2',
  },
  {
    value: 'OOO',
    title: 'Юридическое лицо (ООО)',
    subtitle: 'Чаще для салонов с командой мастеров',
    pros: [
      'Подходит для салонов и сетей',
      'Чеки через ККТ организации',
      'УСН / ОСНО на выбор',
    ],
    legalCite: 'ГК РФ + 14-ФЗ «Об ООО»',
  },
]

export default function MasterSignupPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const { user } = useAuthStore()

  const [taxStatus, setTaxStatus] = useState<TaxStatus | null>(null)
  const [inn, setInn] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const innError: InnError | null = inn.length === 0
    ? null
    : validateInn(inn)

  const expectedLength = taxStatus ? innExpectedLength(taxStatus) : null
  const innLengthMismatch =
    inn.length > 0 && expectedLength !== null && inn.length !== expectedLength

  const canSubmit = !!(
    taxStatus &&
    inn.length > 0 &&
    innError === null &&
    !innLengthMismatch &&
    termsAccepted &&
    !submitting
  )

  if (!isReady || !user) return null

  async function onSubmit() {
    if (!canSubmit || !taxStatus) return
    setSubmitting(true)
    try {
      await mastersApi.declareTaxStatus({ taxStatus, inn })
      toast.success('Налоговая форма сохранена')
      router.push('/master/dashboard')
    } catch (err) {
      toast.error(extractError(err, 'Не удалось сохранить'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 pb-20 sm:px-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
          Регистрация мастера
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          Чтобы клиент видел, кто оказывает услугу, и Платформа могла корректно
          оформлять выплаты, укажите вашу налоговую форму. Это требование{' '}
          <strong>422-ФЗ</strong>, <strong>ЗоЗПП ст.10</strong> и налогового
          законодательства РФ.
        </p>
      </div>

      {/* ── Step 1: tax form ── */}
      <section className="mb-8">
        <h2 className="mb-3 text-base font-bold text-foreground">
          Шаг 1. Выберите форму регистрации
        </h2>
        <div className="space-y-3">
          {FORMS.map((form) => {
            const selected = taxStatus === form.value
            return (
              <Card
                asChild
                key={form.value}
                variant="flat"
                padding="md"
                className={cn(
                  'block w-full text-left transition-all',
                  selected
                    ? 'border-primary shadow-[var(--shadow-brand-hover)]'
                    : 'border-border-rest hover:border-border-interactive',
                )}
              >
              <button
                type="button"
                data-testid={`tax-form-${form.value.toLowerCase()}`}
                onClick={() => {
                  setTaxStatus(form.value)
                  setInn('') // reset ИНН so length-vs-form constraint can re-evaluate
                }}
                aria-pressed={selected}
                aria-label={form.title}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-border-interactive',
                    )}
                  >
                    {selected && <Check size={12} className="text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-semibold text-foreground">
                      {form.title}
                    </p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {form.subtitle}
                    </p>
                    <ul className="mt-3 space-y-1 text-xs text-text-secondary">
                      {form.pros.map((p) => (
                        <li key={p} className="flex items-start gap-1.5">
                          <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-primary" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-text-placeholder">
                      Регулируется: {form.legalCite}
                    </p>
                  </div>
                </div>
              </button>
              </Card>
            )
          })}
        </div>
      </section>

      {/* ── Step 2: ИНН ── */}
      {taxStatus && (
        <section className="mb-8">
          <h2 className="mb-3 text-base font-bold text-foreground">
            Шаг 2. Укажите ИНН
          </h2>
          <p className="mb-3 text-xs text-text-muted">
            {taxStatus === 'OOO'
              ? '10 цифр — ИНН юридического лица.'
              : '12 цифр — ИНН физического лица или ИП. Найти можно в приложении «Мой налог» или на сайте ФНС.'}
          </p>
          {/* eslint-disable-next-line jsx-a11y/label-has-for */}
          <label htmlFor="master-inn-input" className="block">
            <span className="sr-only">ИНН</span>
            <Input
              id="master-inn-input"
              data-testid="master-inn-input"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={12}
              placeholder={taxStatus === 'OOO' ? '10 цифр' : '12 цифр'}
              value={inn}
              aria-label="ИНН"
              onChange={(e) => {
                const cleaned = e.target.value.replace(/\D/g, '').slice(0, 12)
                setInn(cleaned)
              }}
              aria-invalid={innError !== null || innLengthMismatch}
              aria-describedby={
                innError !== null || innLengthMismatch ? 'master-inn-error' : undefined
              }
              className={cn(
                'h-12 text-base',
                (innError !== null || innLengthMismatch) && 'border-state-error',
              )}
            />
          </label>
          {/* announce={false}: `innError` is recomputed on every keystroke, so an
              assertive live region would speak on each digit typed. The message
              stays reachable — the Input points at it via aria-describedby. */}
          <FormError id="master-inn-error" announce={false} className="mt-2 text-xs">
            {(innError || innLengthMismatch) && inn.length > 0
              ? innLengthMismatch && expectedLength
                ? `ИНН для выбранной формы должен содержать ${expectedLength} цифр`
                : innError
                  ? innErrorMessage(innError)
                  : ''
              : null}
          </FormError>
        </section>
      )}

      {/* ── Step 3: master terms acceptance ── */}
      {taxStatus && (
        <section className="mb-8">
          <h2 className="mb-3 text-base font-bold text-foreground">
            Шаг 3. Условия мастера
          </h2>
          <div className="rounded-2xl border border-border-rest bg-surface-tinted p-4 text-xs leading-relaxed text-text-secondary">
            <p className="flex items-start gap-1.5">
              <Info size={12} className="mt-0.5 shrink-0 text-primary" />
              <span>
                Принимая Условия для мастеров, вы подтверждаете обязательства
                по соблюдению санитарных норм (СанПиН 2.1.3678-20),
                лицензированию услуг (медлицензия для инъекций / лазерной
                эпиляции), правилам обработки персональных данных клиентов
                (152-ФЗ), и обязанность самостоятельно формировать чек НПД
                в момент получения оплаты (422-ФЗ ст.14).
              </span>
            </p>
          </div>
          <Card
            asChild
            variant="flat"
            padding="none"
            className="mt-4 flex-row cursor-pointer items-start gap-2.5 rounded-xl p-3.5 hover:border-border-focus"
          >
          <label htmlFor="master-terms-accept">
            {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
            <input
              id="master-terms-accept"
              data-testid="master-terms-accept"
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-interactive text-primary focus:ring-2 focus:ring-border-focus"
            />
            <span className="text-sm leading-relaxed text-text-deep">
              Я согласен с{' '}
              <Link
                href="/legal/master-terms"
                target="_blank"
                className="text-primary hover:underline"
              >
                Условиями для мастеров
              </Link>{' '}
              и подтверждаю достоверность сведений о налоговой форме и ИНН
              (несоответствие — основание для блокировки аккаунта).
              <span className="ml-1 text-state-error">*</span>
            </span>
          </label>
          </Card>
        </section>
      )}

      {/* ── Submit ──
          The button is disabled until every step is done. Three of those
          conditions (no tax status, empty ИНН, terms unchecked) render no
          message anywhere, so the button was a wall with no stated reason.
          announce={false} — it tracks typing/selection, not a submit result. */}
      <FormError id="master-signup-blocked" announce={false} className="mb-3 text-xs">
        {submitting
          ? null
          : !taxStatus
            ? 'Выберите налоговую форму'
            : inn.length === 0
              ? 'Укажите ИНН'
              : innError !== null || innLengthMismatch
                ? null /* already described on the ИНН field itself */
                : !termsAccepted
                  ? 'Примите Условия для мастеров'
                  : null}
      </FormError>

      <Button
        data-testid="master-signup-submit"
        onClick={onSubmit}
        disabled={!canSubmit}
        aria-describedby={canSubmit ? undefined : 'master-signup-blocked'}
        className="w-full"
      >
        {submitting ? 'Сохраняем...' : 'Завершить регистрацию'}
        {!submitting && <ArrowRight size={16} className="ml-2" />}
      </Button>

      <p className="mt-4 text-center text-xs text-text-muted">
        После завершения вы попадёте в кабинет мастера и сможете заполнить
        профиль, услуги и расписание. ИНН проверяется автоматически через
        ФНС в течение 24 часов.
      </p>
    </div>
  )
}

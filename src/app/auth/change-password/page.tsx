'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { extractError } from '@/app/auth/utils'
import { Button } from '@/components/ui/button'

// Mirror of backend StaffPasswordPolicy (length + letters + digits + special).
const MIN_LEN = 12
const MAX_LEN = 128

function policyError(pw: string): string | null {
  if (pw.length < MIN_LEN || pw.length > MAX_LEN) return `Пароль должен быть от ${MIN_LEN} до ${MAX_LEN} символов`
  if (!/\d/.test(pw) || !/[a-zA-Zа-яА-Я]/.test(pw)) return 'Пароль должен содержать буквы и цифры'
  if (!/[^a-zA-Zа-яА-Я0-9]/.test(pw)) return 'Пароль должен содержать хотя бы один спецсимвол'
  return null
}

/**
 * Forced first-login password change for invited/seeded staff.
 *
 * Reached after a successful step-2 staff login that returned
 * `mustChangePassword`. The session is already established (AT in memory + RT
 * cookie). On success the backend revokes all sessions, so we log out and send
 * the operator back to /auth to sign in fresh with their new password.
 */
export default function StaffChangePasswordPage() {
  const router = useRouter()
  const { isAuthenticated, logout } = useAuthStore()

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)

  const pErr = next.length > 0 ? policyError(next) : null
  const mismatch = confirm.length > 0 && next !== confirm
  const canSubmit = current.length > 0 && next.length > 0 && !pErr && !mismatch && !loading

  async function submit() {
    if (!canSubmit) return
    setLoading(true)
    try {
      await authApi.staffChangePassword(current, next)
      toast.success('Пароль изменён. Войдите заново.')
      logout()
      router.replace('/auth')
    } catch (err) {
      toast.error(extractError(err, 'Не удалось изменить пароль'))
    } finally {
      setLoading(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold">Сессия не найдена</h1>
        <p className="text-muted-foreground">Войдите, чтобы сменить пароль.</p>
        <Button onClick={() => router.replace('/auth')}>Ко входу</Button>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center px-4">
      <div className="rounded-2xl border border-border-rest bg-card p-7 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Смена пароля</h1>
        <p className="mt-1.5 text-[14px] text-text-muted">
          Вы вошли с временным паролем. Задайте постоянный пароль, чтобы продолжить.
        </p>

        <div className="mt-6 space-y-4">
          <Field id="cur-pw" label="Текущий (временный) пароль" value={current} onChange={setCurrent}
            autoComplete="current-password" />
          <Field id="new-pw" label="Новый пароль" value={next} onChange={setNext} error={pErr}
            autoComplete="new-password" />
          <Field id="cnf-pw" label="Повторите новый пароль" value={confirm} onChange={setConfirm}
            autoComplete="new-password" error={mismatch ? 'Пароли не совпадают' : null} onEnter={submit} />

          <p className="text-[12px] text-text-muted">
            Минимум {MIN_LEN} символов, буквы, цифры и хотя бы один спецсимвол.
          </p>

          <Button className="w-full" onClick={submit} disabled={!canSubmit}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Сохраняем…</> : 'Сохранить пароль'}
          </Button>
        </div>
      </div>
    </main>
  )
}

function Field({ id, label, value, onChange, error, onEnter, autoComplete }: {
  id: string; label: string; value: string
  onChange: (v: string) => void; error?: string | null; onEnter?: () => void
  autoComplete?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div>
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-foreground">{label}</label>
      <div className="flex items-center gap-2 rounded-lg border border-border-rest bg-card px-4 py-3">
        <Lock size={16} className="shrink-0 text-text-muted" />
        <input id={id} type={show ? 'text' : 'password'} value={value} aria-label={label}
          autoComplete={autoComplete}
          onChange={e => onChange(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && onEnter) onEnter() }}
          className="flex-1 bg-transparent text-[15px] text-foreground outline-none"
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
          aria-pressed={show}
          className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:text-foreground"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {error && <p className="mt-1 text-[12px] text-state-error">{error}</p>}
    </div>
  )
}

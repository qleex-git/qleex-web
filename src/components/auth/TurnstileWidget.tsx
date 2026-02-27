// ─── Cloudflare Turnstile CAPTCHA Widget ─────────────────────────────────────
// Готовый компонент — раскомментировать когда бэкенд включит TURNSTILE_ENABLED=true.
//
// Шаги для активации:
//
// 1. Установить пакет:
//    npm install @marsidev/react-turnstile
//
// 2. Env var:
//    NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site-key>
//
// 3. Раскомментировать весь код ниже (убрать /* и */)
//
// 4. В auth/page.tsx:
//    import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
//    const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
//
//    В JSX (перед кнопкой "Далее" на шаге identifier):
//    <TurnstileWidget onSuccess={setTurnstileToken} onExpire={() => setTurnstileToken(null)} />
//
// 5. В api.ts — добавить turnstileToken параметр к request-эндпоинтам:
//    requestPhoneOtp: (phone: string, turnstileToken?: string | null) =>
//      api.post<ApiResponse<null>>('/auth/phone/request', { phone }, {
//        headers: turnstileToken ? { 'X-Turnstile-Token': turnstileToken } : {},
//      }),
//    requestEmailOtp: (email: string, turnstileToken?: string | null) =>
//      api.post<ApiResponse<null>>('/auth/email/request', { email }, {
//        headers: turnstileToken ? { 'X-Turnstile-Token': turnstileToken } : {},
//      }),
// ─────────────────────────────────────────────────────────────────────────────

/*
'use client'

import { Turnstile } from '@marsidev/react-turnstile'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
}

export function TurnstileWidget({ onSuccess, onExpire }: TurnstileWidgetProps) {
  if (!SITE_KEY) return null

  return (
    <div className="flex justify-center">
      <Turnstile
        siteKey={SITE_KEY}
        onSuccess={onSuccess}
        onExpire={onExpire}
        options={{ theme: 'auto', size: 'normal' }}
      />
    </div>
  )
}
*/

export {}

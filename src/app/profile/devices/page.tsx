'use client'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Smartphone, Trash2 } from 'lucide-react'
import { useDevices, useRevokeDevice } from '@/hooks/useDevices'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

const PLATFORM_LABELS: Record<string, string> = {
  WEB: 'Браузер',
  ANDROID: 'Android',
  IOS: 'iOS',
  TMA: 'Telegram',
}

export default function DevicesPage() {
  useRequireAuth()
  const router = useRouter()
  const { data: devices = [], isLoading } = useDevices()
  const revokeDevice = useRevokeDevice()

  const handleRevoke = (id: string) => {
    revokeDevice.mutate(id, {
      onSuccess: () => toast('Устройство отключено'),
      onError: () => toast.error('Не удалось отключить устройство'),
    })
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-lg font-semibold">Доверенные устройства</h1>
      </div>

      <p className="text-sm text-muted-foreground mb-4">
        На этих устройствах оплата сохранённой картой проходит без подтверждения.
        Отключите устройство, если потеряли к нему доступ.
      </p>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map(i => (
            <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : devices.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Smartphone className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="font-medium">Нет доверенных устройств</p>
          <p className="text-sm text-muted-foreground">
            Устройство становится доверенным после оплаты сохранённой картой
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {devices.map(device => (
            <div key={device.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
                <Smartphone className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">
                  {device.deviceName ?? PLATFORM_LABELS[device.platform] ?? device.platform}
                </p>
                <p className="text-xs text-muted-foreground">
                  {device.trustStatus === 'TRUSTED' ? 'Доверенное' : device.trustStatus}
                  {device.trustExpiresAt && ` · до ${new Date(device.trustExpiresAt).toLocaleDateString('ru')}`}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => handleRevoke(device.id)}
                disabled={revokeDevice.isPending}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

'use client'

import { Download, Share, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'

export function InstallPromptBanner() {
  const { canInstall, showIosHint, install, dismiss } = useInstallPrompt()

  if (!canInstall && !showIosHint) return null

  return (
    <div data-testid="install-prompt-banner" className="border-b bg-primary/5 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          {showIosHint ? <Share size={20} className="text-primary" /> : <Download size={20} className="text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">Установите Qleex</p>
          {showIosHint ? (
            <p className="text-xs text-muted-foreground truncate">
              Нажмите «Поделиться» → «На экран Домой»
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Быстрый доступ с домашнего экрана</p>
          )}
        </div>
        {canInstall && (
          <Button size="sm" onClick={install} className="shrink-0 rounded-xl">
            Установить
          </Button>
        )}
        <button
          onClick={dismiss}
          className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-[--duration-micro]"
          aria-label="Закрыть"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  )
}

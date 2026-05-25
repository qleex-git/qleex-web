'use client'

import { Download, Share, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'

export function InstallPromptBanner() {
  const { canInstall, showIosHint, install, dismiss } = useInstallPrompt()

  if (!canInstall && !showIosHint) return null

  return (
    <div data-testid="install-prompt-banner" className="border-b bg-primary/5 px-4 py-1.5">
      <div className="mx-auto flex max-w-6xl items-center gap-2.5">
        {showIosHint
          ? <Share size={14} className="shrink-0 text-primary" />
          : <Download size={14} className="shrink-0 text-primary" />}
        <p className="flex-1 min-w-0 truncate text-xs">
          <span className="font-medium">Установите Qleex</span>
          <span className="text-text-muted">
            {showIosHint
              ? ' — нажмите «Поделиться» → «На экран Домой»'
              : ' — быстрый доступ с домашнего экрана'}
          </span>
        </p>
        {canInstall && (
          <Button
            size="sm"
            onClick={install}
            className="shrink-0 rounded-full px-3 py-1 h-auto text-[11px] font-semibold"
          >
            Установить
          </Button>
        )}
        <button
          onClick={dismiss}
          className="shrink-0 rounded-full p-0.5 text-text-muted hover:text-foreground hover:bg-surface-tinted transition-colors"
          aria-label="Закрыть"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

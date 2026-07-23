'use client'

import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/card'
import Link from 'next/link'
import { ArrowLeft, Info, FileText, Shield, Cookie, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Settings-style "О приложении" — version + legal document links.
 *
 * Deliberately does NOT expose the commit SHA. The healthz endpoint also
 * drops the SHA (audit memory: «healthz drops commit SHA»); surfacing it
 * on an authenticated page would contradict that hardening decision and
 * give attackers a CVE-feed target. The semver from package.json is enough
 * for a support agent to ask «какая у вас версия?».
 *
 * Marketing/storytelling about-page lives at /about (separate URL, separate
 * concern). This one is purely operational.
 */
export default function ProfileAboutPage() {
  const router = useRouter()
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? '—'

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-12 sm:px-8">
      <div className="mb-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Назад" className="shrink-0">
          <ArrowLeft size={18} />
        </Button>
        <h1 className="font-display text-xl font-semibold text-foreground">О приложении</h1>
      </div>

      {/* ═══ Version ═══ */}
      <Card asChild variant="flat" padding="md">
      <section data-testid="about-version-section">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
            <Info size={18} />
          </div>
          <div>
            <h2 className="font-medium text-foreground">Qleex</h2>
            <p data-testid="about-version" className="text-sm text-text-secondary font-mono">
              Версия {version}
            </p>
          </div>
        </div>
      </section>
      </Card>

      {/* ═══ Legal documents ═══ */}
      <Card asChild variant="flat" padding="md" className="mt-4">
      <section>
        <h2 className="mb-3 font-medium text-foreground">Юридические документы</h2>
        <ul className="space-y-2">
          <LegalLink href="/terms" icon={FileText} label="Условия использования" />
          <LegalLink href="/privacy" icon={Shield} label="Политика конфиденциальности" />
          <LegalLink href="/legal/cookies" icon={Cookie} label="Использование cookie" />
          <LegalLink href="/legal" icon={FileText} label="Все документы" />
        </ul>
      </section>
      </Card>

      <p className="mt-6 px-1 text-xs text-text-placeholder">
        © {new Date().getFullYear()} Qleex
      </p>
    </div>
  )
}

function LegalLink({ href, icon: Icon, label }: { href: string; icon: typeof Info; label: string }) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-surface-tinted"
      >
        <Icon size={16} className="shrink-0 text-text-muted" />
        <span className="flex-1">{label}</span>
        {/* Same-origin link — use ChevronRight (matches NavCard convention)
            rather than ExternalLink which would imply "opens in new tab". */}
        <ChevronRight size={14} className="text-text-placeholder" aria-hidden="true" />
      </Link>
    </li>
  )
}

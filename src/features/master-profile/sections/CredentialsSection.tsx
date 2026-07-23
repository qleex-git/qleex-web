'use client'

// Public trust block — «Дипломы и сертификаты». Reads the dedicated public
// credentials endpoint (not embedded in the master profile DTO) client-side, so
// it renders nothing until it has data and simply disappears when the master has
// no documents. Images open in a mobile-first lightbox.

import { useState, useRef } from 'react'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { Award } from 'lucide-react'
import { masterCredentialsApi } from '@/lib/api'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { track } from '@/lib/analytics'
import type { MasterCredentialDto, MasterCredentialKind } from '@/types/api'

const KIND_LABEL: Record<MasterCredentialKind, string> = {
  DIPLOMA: 'Диплом',
  CERTIFICATE: 'Сертификат',
  LICENSE: 'Лицензия',
  AWARD: 'Награда',
  OTHER: 'Документ',
}

interface CredentialsSectionProps {
  readonly masterId: string
  readonly masterName?: string
}

export function CredentialsSection({ masterId, masterName }: CredentialsSectionProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [active, setActive] = useState<MasterCredentialDto | null>(null)

  const { data } = useQuery({
    queryKey: ['master', masterId, 'credentials'],
    queryFn: () => masterCredentialsApi.listForMaster(masterId).then((r) => r.data.data ?? []),
    staleTime: 60_000,
  })

  // Defence in depth: the public endpoint already hides REJECTED, but never show one.
  const credentials = (data ?? []).filter((c) => c.moderationStatus !== 'REJECTED')
  if (credentials.length === 0) return null

  const open = (c: MasterCredentialDto) => {
    setActive(c)
    track('credential_opened', { masterId, kind: c.kind })
  }

  const meta = (c: MasterCredentialDto) =>
    [c.issuer, c.issuedYear ? String(c.issuedYear) : null].filter(Boolean).join(' · ')

  return (
    <>
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Award size={15} className="text-primary" />
          <h2 className="font-display text-xl font-semibold text-foreground">Дипломы и сертификаты</h2>
        </div>

        <div className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:-mx-6 lg:px-6">
          <ul className="flex gap-3">
            {credentials.map((c, i) => (
              <li key={c.id} className="shrink-0">
                <button
                  ref={i === 0 ? triggerRef : undefined}
                  onClick={() => open(c)}
                  className="block w-36 text-left transition-transform active:scale-[0.98]"
                  aria-label={`Открыть «${c.title}»`}
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface-tinted">
                    <Image
                      src={c.url}
                      alt={c.title}
                      fill
                      sizes="144px"
                      className="object-cover"
                    />
                  </div>
                  <p className="mt-2 truncate text-sm font-medium text-foreground">{c.title}</p>
                  <p className="truncate text-xs text-text-muted">
                    {KIND_LABEL[c.kind]}{meta(c) ? ` · ${meta(c)}` : ''}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ResponsiveSheet
        open={active !== null}
        onOpenChange={(o) => { if (!o) setActive(null) }}
        title={active?.title ?? 'Документ'}
        context="credentials"
        triggerRef={triggerRef}
      >
        {active && (
          <div className="space-y-3">
            <Image
              src={active.url}
              alt={masterName ? `${KIND_LABEL[active.kind]} — ${masterName}` : active.title}
              width={1000}
              height={1400}
              sizes="100vw"
              className="mx-auto max-h-[70svh] w-full rounded-xl object-contain"
            />
            <div className="text-center">
              <p className="font-medium text-foreground">{active.title}</p>
              <p className="mt-0.5 text-sm text-text-muted">
                {KIND_LABEL[active.kind]}{meta(active) ? ` · ${meta(active)}` : ''}
              </p>
            </div>
          </div>
        )}
      </ResponsiveSheet>
    </>
  )
}

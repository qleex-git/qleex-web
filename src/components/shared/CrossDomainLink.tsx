'use client'

import Link from 'next/link'
import { useCrossDomainLink } from '@/hooks/useCrossDomainLink'
import type { HostContext } from '@/lib/routes'

type NavCtx = Exclude<HostContext, 'dev'>

interface CrossDomainLinkProps {
  targetCtx: NavCtx
  path: string
  returnTo?: string
  mode?: 'auto' | 'force-anchor' | 'force-link'
  className?: string
  onClick?: () => void
  children: React.ReactNode
}

export function CrossDomainLink({
  targetCtx,
  path,
  returnTo,
  mode = 'auto',
  className,
  onClick,
  children,
}: CrossDomainLinkProps) {
  const link = useCrossDomainLink(targetCtx, path, { returnTo })

  const useAnchor = mode === 'force-anchor' || (mode === 'auto' && link.kind === 'external')

  if (useAnchor) {
    const anchorProps = link.kind === 'external'
      ? link.props
      : { href: link.href, rel: 'noopener noreferrer' as const }
    return (
      <a {...anchorProps} className={className} onClick={onClick}>
        {children}
      </a>
    )
  }

  return (
    <Link href={link.href} prefetch={false} className={className} onClick={onClick}>
      {children}
    </Link>
  )
}

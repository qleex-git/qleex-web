'use client'

import Link from 'next/link'
import { useCrossDomainLink } from '@/hooks/useCrossDomainLink'
import type { HostContext } from '@/lib/routes'

type NavCtx = Exclude<HostContext, 'dev' | 'unknown'>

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
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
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

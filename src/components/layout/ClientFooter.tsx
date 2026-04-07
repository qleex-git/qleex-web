'use client'

import { usePathname } from 'next/navigation'
import { FooterSection } from '@/features/home/sections/FooterSection'

/** Pages that render FooterSection themselves (or don't need it) */
const EXCLUDED = ['/', '/master', '/admin', '/support', '/concepts']

export function ClientFooter() {
  const pathname = usePathname()
  if (EXCLUDED.some(p => pathname === p || pathname.startsWith(p + '/'))) return null
  return <FooterSection />
}

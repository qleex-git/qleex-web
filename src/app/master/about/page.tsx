import { permanentRedirect } from 'next/navigation'
import { toClient } from '@/lib/urls'

/**
 * The public master landing was consolidated to the indexable client-host page
 * qleex.com/business (the master host is noindex, so this content could never
 * rank). This route now 308-redirects there — covers stale bookmarks and the
 * old cross-domain "Узнать больше" link. Server-side redirect fires before the
 * client MasterLayout, so it works for logged-out visitors too.
 */
export default function MasterAboutRedirect() {
  permanentRedirect(toClient('/business'))
}

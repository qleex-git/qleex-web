import { redirect } from 'next/navigation'

/**
 * Контент-студия moved INTO Продвижение (/promote) — there is no standalone content page or nav entry
 * anymore. This route stays only as a redirect so old links, bookmarks and deep links don't 404.
 */
export default function MasterContentPage() {
  redirect('/promote')
}

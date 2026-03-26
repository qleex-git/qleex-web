import {
  Scissors,
  Paintbrush,
  Sparkles,
  Eye,
  Hand,
  Droplets,
  Zap,
  MoreHorizontal,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ServiceCategory } from '@/types/api'

export interface HomepageCategory {
  id: ServiceCategory
  label: string
  icon: LucideIcon
  href: string
  /** Tailwind gradient classes for the category tile background */
  gradient: string
  /** Emoji for visual flair on mobile */
  emoji: string
}

export const HOMEPAGE_CATEGORIES: HomepageCategory[] = [
  {
    id: 'HAIR',
    label: 'Волосы',
    icon: Scissors,
    href: '/masters?category=HAIR',
    gradient: 'from-rose-500/15 to-pink-500/5',
    emoji: '💇‍♀️',
  },
  {
    id: 'NAILS',
    label: 'Ногти',
    icon: Paintbrush,
    href: '/masters?category=NAILS',
    gradient: 'from-fuchsia-500/15 to-purple-500/5',
    emoji: '💅',
  },
  {
    id: 'MAKEUP',
    label: 'Макияж',
    icon: Sparkles,
    href: '/masters?category=MAKEUP',
    gradient: 'from-amber-500/15 to-orange-500/5',
    emoji: '💄',
  },
  {
    id: 'BROWS_LASHES',
    label: 'Брови и ресницы',
    icon: Eye,
    href: '/masters?category=BROWS_LASHES',
    gradient: 'from-violet-500/15 to-indigo-500/5',
    emoji: '👁️',
  },
  {
    id: 'MASSAGE',
    label: 'Массаж',
    icon: Hand,
    href: '/masters?category=MASSAGE',
    gradient: 'from-emerald-500/15 to-teal-500/5',
    emoji: '💆‍♀️',
  },
  {
    id: 'SKINCARE',
    label: 'Уход за кожей',
    icon: Droplets,
    href: '/masters?category=SKINCARE',
    gradient: 'from-sky-500/15 to-cyan-500/5',
    emoji: '✨',
  },
  {
    id: 'HAIR_REMOVAL',
    label: 'Депиляция',
    icon: Zap,
    href: '/masters?category=HAIR_REMOVAL',
    gradient: 'from-orange-500/15 to-red-500/5',
    emoji: '⚡',
  },
  {
    id: 'OTHER',
    label: 'Другое',
    icon: MoreHorizontal,
    href: '/masters?category=OTHER',
    gradient: 'from-slate-500/15 to-gray-500/5',
    emoji: '🌟',
  },
]

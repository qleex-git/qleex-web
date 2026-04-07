import { Scissors, Sparkles, Palette, Eye, Hand, Droplets, Zap, MoreHorizontal } from 'lucide-react'
import type { ServiceCategory } from '@/types/api'

/**
 * Category icons using Lucide — used in master services, client catalog filters, search suggestions.
 *
 * HAIR         ✂️ Scissors    — haircuts, styling, coloring
 * NAILS        ✨ Sparkles    — manicure, pedicure, nail art
 * MAKEUP       🎨 Palette     — makeup, visage
 * BROWS_LASHES 👁 Eye         — brows, lashes
 * MASSAGE      🤚 Hand        — massage, body
 * SKINCARE     💧 Droplets    — facial, skincare
 * HAIR_REMOVAL ⚡ Zap         — waxing, laser, sugaring
 * OTHER        ··· MoreHorizontal — uncategorized
 */

const ICON_MAP: Record<ServiceCategory, React.ComponentType<{ size?: number; className?: string }>> = {
  HAIR: Scissors,
  NAILS: Sparkles,
  MAKEUP: Palette,
  BROWS_LASHES: Eye,
  MASSAGE: Hand,
  SKINCARE: Droplets,
  HAIR_REMOVAL: Zap,
  OTHER: MoreHorizontal,
}

export function CategoryIcon({ category, className, size = 18 }: { category: ServiceCategory; className?: string; size?: number }) {
  const Icon = ICON_MAP[category]
  return <Icon size={size} className={className} />
}

export { ICON_MAP as CATEGORY_ICON_MAP }

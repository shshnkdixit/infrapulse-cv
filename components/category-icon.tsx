import {
  CircleAlert,
  CircleDot,
  Droplets,
  Layers,
  TriangleAlert,
  Waves,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { CATEGORY_LABELS, type Category } from '@/lib/domain'
import { cn } from '@/lib/utils'

const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  pothole: CircleDot,
  road_crack: Zap,
  broken_surface: Layers,
  waterlogging: Droplets,
  damaged_manhole: CircleAlert,
  road_subsidence: TriangleAlert,
  drainage_damage: Waves,
  other_hazard: Wrench,
}

export function CategoryIcon({
  category,
  className,
}: {
  category: Category
  className?: string
}) {
  const Icon = CATEGORY_ICONS[category] ?? Wrench
  return <Icon className={cn('size-4', className)} aria-hidden="true" />
}

export function categoryLabel(category: string) {
  return CATEGORY_LABELS[category as Category] ?? category
}

import {
  Moon, HeartPulse, Briefcase, GraduationCap, Plane, Heart, Users, Sparkles, FileText, Shield, Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Category, Priority } from '../db/types'
import { CATEGORY_LABELS, PRIORITY_LABELS } from '../lib/goals'
import { Badge } from './ui'

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  spiritualite: Moon,
  sante: HeartPulse,
  business: Briefcase,
  education: GraduationCap,
  independance: Plane,
  relations: Heart,
  famille: Users,
  developpement: Sparkles,
  administration: FileText,
  discipline: Shield,
  finances: Wallet,
}

export const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABELS) as Category[]).map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))

export function CategoryIcon({ category, size = 18 }: { category: Category; size?: number }) {
  const I = CATEGORY_ICON[category] || Sparkles
  return (
    <span className="grid shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" style={{ width: size + 18, height: size + 18 }}>
      <I size={size} />
    </span>
  )
}

export function PriorityBadge({ p }: { p: Priority }) {
  const tone = p === 'critique' ? 'danger' : p === 'haute' ? 'warn' : p === 'moyenne' ? 'info' : 'muted'
  return <Badge tone={tone}>{PRIORITY_LABELS[p]}</Badge>
}

export const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: 'critique', label: 'Critique' },
  { value: 'haute', label: 'Haute' },
  { value: 'moyenne', label: 'Moyenne' },
  { value: 'basse', label: 'Basse' },
]

export function CategorySelect({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value as Category)}>
      {CATEGORY_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function PrioritySelect({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value as Priority)}>
      {PRIORITY_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

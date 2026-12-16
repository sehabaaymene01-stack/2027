import type { Goal, GoalMilestone, HabitRecord, Category } from '../db/types'

export interface GoalContext {
  milestones: GoalMilestone[]
  habitRecords?: HabitRecord[]
  children?: Goal[]
}

/**
 * Progression d'un objectif entre 0 et 1, selon son type :
 * - numérique / financier / temps : valeur actuelle / cible
 * - binaire : 1 si accompli, sinon 0
 * - jalons : jalons accomplis / total
 * - habitude : jours « accompli » de l'habitude liée (depuis le début) / cible
 * Si l'objectif n'a pas de mesure propre mais possède des sous-objectifs, on prend la moyenne des sous-objectifs.
 * Retourne null si aucune donnée ne permet de calculer une progression.
 */
export function goalProgress(g: Goal, ctx: GoalContext, childProgress?: (c: Goal) => number | null): number | null {
  if (g.status === 'completed') return 1
  const ms = ctx.milestones.filter((m) => m.goalId === g.id)
  switch (g.type) {
    case 'numeric':
    case 'financial':
    case 'time':
      if (g.target && g.target > 0) return clamp((g.current || 0) / g.target)
      break
    case 'binary':
      return 0
    case 'milestone':
      if (ms.length) return ms.filter((m) => m.done).length / ms.length
      break
    case 'habit':
      if (g.linkedHabitId && g.target && g.target > 0 && ctx.habitRecords) {
        const done = ctx.habitRecords.filter(
          (r) => r.habitId === g.linkedHabitId && r.status === 'done' && (!g.startDate || r.date >= g.startDate),
        ).length
        return clamp(done / g.target)
      }
      break
  }
  // Pas de mesure propre : jalons éventuels puis sous-objectifs
  if (ms.length) return ms.filter((m) => m.done).length / ms.length
  const kids = (ctx.children || []).filter((c) => c.parentId === g.id && c.status !== 'archived')
  if (kids.length && childProgress) {
    const vals = kids.map(childProgress).filter((v): v is number => v !== null)
    if (vals.length) return vals.reduce((a, b) => a + b, 0) / vals.length
  }
  return null
}

const clamp = (v: number) => Math.max(0, Math.min(1, v))

/** Calcule la progression de tous les objectifs (avec récursion sur les sous-objectifs). */
export function computeAllProgress(goals: Goal[], milestones: GoalMilestone[], habitRecords: HabitRecord[]): Map<string, number | null> {
  const cache = new Map<string, number | null>()
  const ctx: GoalContext = { milestones, habitRecords, children: goals }
  const visit = (g: Goal, depth = 0): number | null => {
    if (cache.has(g.id)) return cache.get(g.id)!
    if (depth > 8) return null
    const p = goalProgress(g, ctx, (c) => visit(c, depth + 1))
    cache.set(g.id, p)
    return p
  }
  for (const g of goals) visit(g)
  return cache
}

export const CATEGORY_LABELS: Record<Category, string> = {
  spiritualite: 'Spiritualité',
  sante: 'Santé',
  business: 'Business',
  education: 'Éducation',
  independance: 'Voyages & indépendance',
  relations: 'Amour & relations',
  famille: 'Famille',
  developpement: 'Développement personnel',
  administration: 'Administration',
  discipline: 'Discipline',
  finances: 'Finances',
}

export const CATEGORY_NUM: Partial<Record<Category, string>> = {
  spiritualite: '01',
  sante: '02',
  business: '03',
  education: '04',
  independance: '05',
  relations: '06',
  famille: '07',
  developpement: '08',
  administration: '09',
}

export const PRIORITY_LABELS = { critique: 'Critique', haute: 'Haute', moyenne: 'Moyenne', basse: 'Basse' } as const
export const PRIORITY_RANK = { critique: 0, haute: 1, moyenne: 2, basse: 3 } as const

export const GOAL_TYPE_LABELS = {
  numeric: 'Numérique',
  binary: 'Oui / Non',
  milestone: 'Jalons',
  habit: 'Basé sur une habitude',
  financial: 'Financier',
  time: 'Temps (heures)',
} as const

export const LEVEL_LABELS = {
  ambition: 'Grande ambition',
  year: 'Objectif annuel',
  quarter: 'Trimestriel',
  month: 'Mensuel',
  week: 'Hebdomadaire',
} as const

export const STATUS_LABELS = {
  active: 'En cours',
  paused: 'En pause',
  postponed: 'Reporté',
  completed: 'Accompli',
  archived: 'Archivé',
} as const

export const CHILD_LEVEL: Record<string, Goal['level'] | undefined> = {
  ambition: 'year',
  year: 'quarter',
  quarter: 'month',
  month: 'week',
  week: undefined,
}

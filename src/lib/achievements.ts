import { db, now, getKV } from '../db/db'
import type { LiberteSettings } from './money'
import { liberteStats, cleanStats, bizSummary } from './money'
import { bestStreak } from './habits'
import { groupBy } from './analytics'
import { diffDays, toISO } from './dates'

export interface AchievementStats {
  maxActiveRun: number
  activeDays: number
  bestHabitStreak: number
  monthlyReviews: number
  majorGoalsDone: number
  booksDone: number
  fullHizb: number
  smokeFreeLongest: number
  cleanBest: number
  challengesDone: number
  profitableMonths: number
  sales: number
  journalEntries: number
}

export interface AchievementDef {
  key: string
  title: string
  description: string
  icon: string // nom d'icône lucide
  check: (s: AchievementStats) => boolean
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: 'semaine1', title: 'Première semaine disciplinée', description: '7 jours actifs consécutifs (habitude, tâche ou journal).', icon: 'CalendarCheck', check: (s) => s.maxActiveRun >= 7 },
  { key: 'regularite30', title: '30 jours de régularité', description: '30 jours actifs consécutifs.', icon: 'Flame', check: (s) => s.maxActiveRun >= 30 },
  { key: 'mois1', title: 'Premier mois terminé', description: 'Premier bilan mensuel réalisé.', icon: 'CalendarRange', check: (s) => s.monthlyReviews >= 1 },
  { key: 'objectif1', title: 'Premier objectif majeur accompli', description: 'Une grande ambition marquée comme accomplie.', icon: 'Trophy', check: (s) => s.majorGoalsDone >= 1 },
  { key: 'livre1', title: 'Premier livre terminé', description: 'Un livre terminé dans ta bibliothèque.', icon: 'BookOpen', check: (s) => s.booksDone >= 1 },
  { key: 'hizb1', title: 'Première étape de mémorisation', description: 'Un Hizb complet mémorisé.', icon: 'Moon', check: (s) => s.fullHizb >= 1 },
  { key: 'tabac30', title: 'Premier mois sans tabac', description: '30 jours consécutifs sans tabac.', icon: 'Wind', check: (s) => s.smokeFreeLongest >= 30 },
  { key: 'progression90', title: '90 jours de progression', description: '90 jours actifs au total.', icon: 'TrendingUp', check: (s) => s.activeDays >= 90 },
  { key: 'entreprise', title: 'Première entreprise développée', description: '3 mois avec un bénéfice net positif.', icon: 'Briefcase', check: (s) => s.profitableMonths >= 3 },
  { key: 'discipline100', title: '100 jours de discipline', description: '100 jours actifs au total.', icon: 'Shield', check: (s) => s.activeDays >= 100 },
  { key: 'defi1', title: 'Premier défi relevé', description: 'Un défi 2027 accompli.', icon: 'Target', check: (s) => s.challengesDone >= 1 },
  { key: 'clean7', title: '7 jours clean', description: 'Une série de 7 jours clean.', icon: 'Sparkles', check: (s) => s.cleanBest >= 7 },
  { key: 'clean30', title: '30 jours clean', description: 'Une série de 30 jours clean.', icon: 'Gem', check: (s) => s.cleanBest >= 30 },
  { key: 'vente1', title: 'Première vente enregistrée', description: 'Une vente enregistrée dans le Business.', icon: 'ShoppingBag', check: (s) => s.sales >= 1 },
  { key: 'journal30', title: '30 pages de journal', description: '30 entrées dans ton journal.', icon: 'PenLine', check: (s) => s.journalEntries >= 30 },
  { key: 'serie21', title: 'Habitude ancrée', description: 'Une série de 21 jours sur une habitude.', icon: 'Repeat', check: (s) => s.bestHabitStreak >= 21 },
]

export function longestRun(sortedDates: string[]): number {
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of sortedDates) {
    run = prev && diffDays(prev, d) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

export async function computeAchievementStats(): Promise<AchievementStats> {
  const [habits, habitRecords, tasks, journal, monthly, goals, books, hizb, smoking, clean, challenges, bizTx] = await Promise.all([
    db.habits.toArray(),
    db.habitRecords.toArray(),
    db.tasks.toArray(),
    db.journal.toArray(),
    db.monthlyReviews.count(),
    db.goals.toArray(),
    db.books.toArray(),
    db.hizb.toArray(),
    db.smoking.toArray(),
    db.clean.toArray(),
    db.challenges.toArray(),
    db.bizTx.toArray(),
  ])
  const active = new Set<string>()
  habitRecords.forEach((r) => r.status === 'done' && active.add(r.date))
  tasks.forEach((t) => t.done && t.doneAt && active.add(toISO(new Date(t.doneAt))))
  journal.forEach((j) => active.add(j.date))
  const sorted = [...active].sort()
  const recByHabit = groupBy(habitRecords, (r) => r.habitId)
  const lib = await getKV<LiberteSettings | null>('liberte', null)
  const byMonth = groupBy(bizTx, (t) => t.businessId + '|' + t.date.slice(0, 7))
  let profitable = 0
  for (const list of byMonth.values()) if (bizSummary(list).netProfit > 0) profitable++
  return {
    maxActiveRun: longestRun(sorted),
    activeDays: sorted.length,
    bestHabitStreak: Math.max(0, ...habits.map((h) => bestStreak(h, recByHabit.get(h.id) || []))),
    monthlyReviews: monthly,
    majorGoalsDone: goals.filter((g) => g.level === 'ambition' && g.status === 'completed').length,
    booksDone: books.filter((b) => b.status === 'termine').length,
    fullHizb: hizb.filter((h) => h.quarters >= 4).length,
    smokeFreeLongest: lib ? liberteStats(lib, smoking).longestStreak : 0,
    cleanBest: cleanStats(clean).bestStreak,
    challengesDone: challenges.filter((c) => c.status === 'completed').length,
    profitableMonths: profitable,
    sales: bizTx.filter((t) => t.type === 'sale').length,
    journalEntries: journal.length,
  }
}

/** Débloque les succès mérités ; retourne les nouveaux. Les succès débloqués ne sont jamais retirés. */
export async function evaluateAchievements(): Promise<AchievementDef[]> {
  const stats = await computeAchievementStats()
  const unlocked = new Set((await db.achievements.toArray()).map((a) => a.key))
  const fresh = ACHIEVEMENTS.filter((a) => !unlocked.has(a.key) && a.check(stats))
  if (fresh.length) await db.achievements.bulkPut(fresh.map((a) => ({ key: a.key, unlockedAt: now(), seen: false })))
  return fresh
}

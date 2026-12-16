import type { Goal, GoalMilestone, Habit, HabitRecord, Task, Challenge, ChallengeRecord, JournalEntry, PrayerRecord, CalendarEvent, Category } from '../db/types'
import { computeAllProgress } from './goals'
import { completionRate, isScheduled } from './habits'
import { addDays, daysBetween, startOfWeek, endOfWeek, today as todayISO } from './dates'

export interface DataSet {
  goals: Goal[]
  milestones: GoalMilestone[]
  habits: Habit[]
  habitRecords: HabitRecord[]
  tasks: Task[]
  challenges: Challenge[]
  challengeRecords: ChallengeRecord[]
  journal: JournalEntry[]
  prayers: PrayerRecord[]
  events: CalendarEvent[]
}

export type ScoreKey = 'spiritualite' | 'sante' | 'discipline' | 'business' | 'developpement' | 'relations' | 'education' | 'independance'

export const SCORE_LABELS: Record<ScoreKey, string> = {
  spiritualite: 'Spiritualité',
  sante: 'Santé',
  discipline: 'Discipline',
  business: 'Business',
  developpement: 'Développement personnel',
  relations: 'Relations',
  education: 'Éducation',
  independance: 'Indépendance',
}

const SCORE_GOAL_CATS: Record<ScoreKey, Category[]> = {
  spiritualite: ['spiritualite'],
  sante: ['sante'],
  discipline: ['discipline'],
  business: ['business'],
  developpement: ['developpement'],
  relations: ['relations', 'famille'],
  education: ['education'],
  independance: ['independance', 'administration', 'finances'],
}

export const SCORE_DEFINITION =
  'Chaque domaine combine la progression réelle de tes grandes ambitions (70 %) et ta régularité sur les habitudes du domaine sur 30 jours (30 %). ' +
  'La discipline mesure ta régularité globale (habitudes et tâches planifiées sur 30 jours). Un domaine sans donnée n’a pas de score. ' +
  'Les tâches cochées ne comptent pas comme objectifs atteints.'

export interface ScoreResult {
  overall: number | null
  byKey: Record<ScoreKey, { score: number | null; goals: number | null; habits: number | null; nGoals: number }>
}

function mean(vals: (number | null)[]): number | null {
  const v = vals.filter((x): x is number => x !== null && !Number.isNaN(x))
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export function habitsRate(habits: Habit[], records: HabitRecord[], from: string, to: string, ref = todayISO()): number | null {
  const byHabit = groupBy(records, (r) => r.habitId)
  return mean(habits.filter((h) => !h.archived).map((h) => completionRate(h, byHabit.get(h.id) || [], from, to, ref)))
}

/** Taux de tâches planifiées terminées sur la période (tâches datées jusqu'à hier, + aujourd'hui si terminées). */
export function tasksRate(tasks: Task[], from: string, to: string, ref = todayISO()): number | null {
  const end = to > ref ? ref : to
  const rel = tasks.filter((t) => t.date && t.date >= from && t.date <= end && (t.date < ref || t.done))
  return rel.length ? rel.filter((t) => t.done).length / rel.length : null
}

export function computeScores(ds: DataSet, ref = todayISO()): ScoreResult {
  const prog = computeAllProgress(ds.goals, ds.milestones, ds.habitRecords)
  const from30 = addDays(ref, -29)
  const byKey = {} as ScoreResult['byKey']
  for (const key of Object.keys(SCORE_LABELS) as ScoreKey[]) {
    const cats = SCORE_GOAL_CATS[key]
    const amb = ds.goals.filter((g) => g.level === 'ambition' && cats.includes(g.category) && g.status !== 'archived')
    const goalsScore = mean(amb.map((g) => prog.get(g.id) ?? null))
    let habitsScore: number | null
    if (key === 'discipline') {
      habitsScore = mean([habitsRate(ds.habits, ds.habitRecords, from30, ref, ref), tasksRate(ds.tasks, from30, ref, ref)])
    } else {
      habitsScore = habitsRate(ds.habits.filter((h) => cats.includes(h.category)), ds.habitRecords, from30, ref, ref)
    }
    let score: number | null
    if (key === 'discipline') score = goalsScore !== null && habitsScore !== null ? goalsScore * 0.3 + habitsScore * 0.7 : (habitsScore ?? goalsScore)
    else if (goalsScore !== null && habitsScore !== null) score = goalsScore * 0.7 + habitsScore * 0.3
    else score = goalsScore ?? habitsScore
    byKey[key] = { score, goals: goalsScore, habits: habitsScore, nGoals: amb.length }
  }
  return { overall: mean(Object.values(byKey).map((v) => v.score)), byKey }
}

export function groupBy<T>(arr: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of arr) {
    const k = key(x)
    const l = m.get(k)
    if (l) l.push(x)
    else m.set(k, [x])
  }
  return m
}

export interface DayStat {
  date: string
  tasksDone: number
  tasksPlanned: number
  habitsDone: number
  habitsScheduled: number
  journal: boolean
  events: number
  challengeDone: number
}

export function dayStats(ds: DataSet, from: string, to: string): Map<string, DayStat> {
  const out = new Map<string, DayStat>()
  for (const d of daysBetween(from, to)) out.set(d, { date: d, tasksDone: 0, tasksPlanned: 0, habitsDone: 0, habitsScheduled: 0, journal: false, events: 0, challengeDone: 0 })
  for (const t of ds.tasks) {
    if (!t.date) continue
    const s = out.get(t.date)
    if (s) {
      s.tasksPlanned++
      if (t.done) s.tasksDone++
    }
  }
  const active = ds.habits.filter((h) => !h.archived)
  for (const s of out.values()) for (const h of active) if (h.frequency !== 'weekly' && isScheduled(h, s.date)) s.habitsScheduled++
  for (const r of ds.habitRecords) {
    const s = out.get(r.date)
    if (s && r.status === 'done') s.habitsDone++
  }
  for (const j of ds.journal) {
    const s = out.get(j.date)
    if (s) s.journal = true
  }
  for (const e of ds.events) {
    const s = out.get(e.date)
    if (s) s.events++
  }
  for (const r of ds.challengeRecords) {
    const s = out.get(r.date)
    if (s && r.status === 'done') s.challengeDone++
  }
  return out
}

/** Intensité d'activité d'un jour (0..4) pour les cartes de chaleur — 0 si aucune donnée. */
export function dayIntensity(s: DayStat | undefined): number {
  if (!s) return 0
  const acts = s.tasksDone + s.habitsDone + (s.journal ? 1 : 0) + s.challengeDone
  if (acts === 0) return 0
  if (acts <= 2) return 1
  if (acts <= 5) return 2
  if (acts <= 9) return 3
  return 4
}

export function weekRange(ref = todayISO(), offset = 0) {
  const s = addDays(startOfWeek(ref), offset * 7)
  return { from: s, to: endOfWeek(s) }
}

export function pct(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—'
  return (v * 100).toFixed(digits) + ' %'
}

/** Taux de prières accomplies (à l'heure ou en retard) sur les jours renseignés. */
export function prayerRate(prayers: PrayerRecord[], from: string, to: string): number | null {
  let done = 0
  let total = 0
  for (const p of prayers) {
    if (p.date < from || p.date > to) continue
    for (const v of Object.values(p.prayers)) {
      if (!v) continue
      total++
      if (v !== 'manquee') done++
    }
  }
  return total ? done / total : null
}

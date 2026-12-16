import type { Habit, HabitRecord, DayStatus } from '../db/types'
import { addDays, daysBetween, startOfWeek, weekday, today as todayISO } from './dates'

/** Le jour `iso` est-il prévu pour cette habitude ? (les habitudes hebdo sont « disponibles » tous les jours) */
export function isScheduled(h: Habit, iso: string): boolean {
  if (iso < h.startDate) return false
  if (h.endDate && iso > h.endDate) return false
  if (h.frequency === 'custom') return h.weekdays.includes(weekday(iso))
  return true
}

export function recordMap(records: HabitRecord[]): Map<string, DayStatus> {
  const m = new Map<string, DayStatus>()
  for (const r of records) m.set(r.date, r.status)
  return m
}

/**
 * Série actuelle.
 * - quotidienne / personnalisée : jours prévus consécutifs « accompli » en remontant depuis aujourd'hui.
 *   Les jours « non applicable » sont ignorés (ne cassent pas, ne comptent pas).
 *   Si aujourd'hui n'est pas encore renseigné, on part d'hier (la journée n'est pas finie).
 * - hebdomadaire : nombre de semaines consécutives où l'objectif timesPerWeek est atteint
 *   (la semaine en cours compte seulement si elle est déjà atteinte).
 */
export function currentStreak(h: Habit, records: HabitRecord[], ref = todayISO()): number {
  const map = recordMap(records)
  if (h.frequency === 'weekly') return weeklyStreak(h, map, ref)
  let streak = 0
  let cur = ref
  if (!map.has(cur)) cur = addDays(cur, -1)
  while (cur >= h.startDate) {
    if (isScheduled(h, cur)) {
      const s = map.get(cur)
      if (s === 'done') streak++
      else if (s === 'na') {
        /* ignoré */
      } else break
    }
    cur = addDays(cur, -1)
  }
  return streak
}

function weekDone(map: Map<string, DayStatus>, weekStart: string): number {
  let n = 0
  for (let i = 0; i < 7; i++) if (map.get(addDays(weekStart, i)) === 'done') n++
  return n
}

function weeklyStreak(h: Habit, map: Map<string, DayStatus>, ref: string): number {
  let ws = startOfWeek(ref)
  let streak = 0
  if (weekDone(map, ws) >= h.timesPerWeek) streak++
  ws = addDays(ws, -7)
  while (addDays(ws, 6) >= h.startDate) {
    if (weekDone(map, ws) >= h.timesPerWeek) streak++
    else break
    ws = addDays(ws, -7)
  }
  return streak
}

/** Meilleure série de l'historique (jours prévus consécutifs accomplis, « non applicable » ignoré). */
export function bestStreak(h: Habit, records: HabitRecord[], ref = todayISO()): number {
  const map = recordMap(records)
  if (h.frequency === 'weekly') {
    let best = 0
    let run = 0
    let ws = startOfWeek(h.startDate)
    while (ws <= ref) {
      if (weekDone(map, ws) >= h.timesPerWeek) {
        run++
        best = Math.max(best, run)
      } else if (addDays(ws, 6) < ref) run = 0
      ws = addDays(ws, 7)
    }
    return best
  }
  let best = 0
  let run = 0
  for (const d of daysBetween(h.startDate, ref)) {
    if (!isScheduled(h, d)) continue
    const s = map.get(d)
    if (s === 'done') {
      run++
      best = Math.max(best, run)
    } else if (s === 'na') continue
    else if (d === ref && !s) continue // aujourd'hui pas encore renseigné
    else run = 0
  }
  return best
}

/**
 * Taux de réalisation sur une période : accomplis / (jours prévus − non applicables).
 * Aujourd'hui n'est compté que s'il est renseigné. Retourne null s'il n'y a aucun jour évaluable.
 */
export function completionRate(h: Habit, records: HabitRecord[], from: string, to: string, ref = todayISO()): number | null {
  const map = recordMap(records)
  const end = to > ref ? ref : to
  const start = from < h.startDate ? h.startDate : from
  if (h.frequency === 'weekly') {
    // ratio par semaine plafonné à 1
    let sum = 0
    let n = 0
    let ws = startOfWeek(start)
    while (ws <= end) {
      const done = weekDone(map, ws)
      const isCurrent = addDays(ws, 6) >= ref
      if (!isCurrent || done > 0) {
        sum += Math.min(1, done / Math.max(1, h.timesPerWeek))
        n++
      }
      ws = addDays(ws, 7)
    }
    return n ? sum / n : null
  }
  let done = 0
  let total = 0
  for (const d of daysBetween(start, end)) {
    if (!isScheduled(h, d)) continue
    const s = map.get(d)
    if (s === 'na') continue
    if (d === ref && !s) continue
    total++
    if (s === 'done') done++
  }
  return total ? done / total : null
}

export function countDone(records: HabitRecord[], from: string, to: string): number {
  return records.filter((r) => r.status === 'done' && r.date >= from && r.date <= to).length
}

/** Habitudes prévues aujourd'hui. */
export function habitsForDay(habits: Habit[], iso: string): Habit[] {
  return habits.filter((h) => !h.archived && isScheduled(h, iso))
}

/** Série de jours consécutifs présents dans `dates` (si aujourd'hui manque encore, part d'hier). */
export function sessionStreak(dates: Set<string>, ref: string): number {
  let d = dates.has(ref) ? ref : addDays(ref, -1)
  let n = 0
  while (dates.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

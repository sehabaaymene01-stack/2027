import type { Challenge, ChallengeRecord } from '../db/types'
import { addDays, diffDays, today as todayISO } from './dates'

export interface ChallengeProgress {
  doneDays: number
  missedDays: number
  progress: number // 0..1
  streak: number
  dayIndex: number | null // jour courant du défi (1..durée)
  remainingDays: number | null
  shouldComplete: boolean
}

/** Enregistrements de la tentative en cours. */
export function currentAttemptRecords(c: Challenge, records: ChallengeRecord[]) {
  return records.filter((r) => r.challengeId === c.id && r.attempt === c.attempts)
}

export function challengeProgress(c: Challenge, records: ChallengeRecord[], ref = todayISO()): ChallengeProgress {
  const recs = currentAttemptRecords(c, records)
  const done = recs.filter((r) => r.status === 'done')
  const missed = recs.filter((r) => r.status === 'missed').length
  if (c.kind === 'oneoff') {
    const p = c.status === 'completed' ? 1 : 0
    return { doneDays: done.length, missedDays: missed, progress: p, streak: 0, dayIndex: null, remainingDays: null, shouldComplete: false }
  }
  if (c.kind === 'count') {
    const total = done.reduce((s, r) => s + (r.value && r.value > 0 ? r.value : 1), 0)
    const p = c.countTarget > 0 ? Math.min(1, total / c.countTarget) : 0
    return {
      doneDays: total,
      missedDays: missed,
      progress: p,
      streak: 0,
      dayIndex: null,
      remainingDays: null,
      shouldComplete: c.status === 'active' && total >= c.countTarget && c.countTarget > 0,
    }
  }
  // quotidien
  const map = new Map(recs.map((r) => [r.date, r.status]))
  let cur = ref
  if (!map.has(cur)) cur = addDays(cur, -1)
  let streak = 0
  while (c.startDate && cur >= c.startDate) {
    const s = map.get(cur)
    if (s === 'done') streak++
    else if (s !== 'na') break
    cur = addDays(cur, -1)
  }
  const required = c.requiredDays || c.durationDays
  const dayIndex = c.startDate ? diffDays(c.startDate, ref) + 1 : null
  return {
    doneDays: done.length,
    missedDays: missed,
    progress: required > 0 ? Math.min(1, done.length / required) : 0,
    streak,
    dayIndex,
    remainingDays: dayIndex !== null ? Math.max(0, c.durationDays - dayIndex + 1) : null,
    shouldComplete: c.status === 'active' && done.length >= required,
  }
}

export const CHALLENGE_GROUPS: Record<string, string> = {
  A: 'Discipline & spiritualité',
  B: 'Santé & condition physique',
  C: 'Discipline numérique',
  D: 'Finances',
  E: 'Réflexion & mentalité',
  F: 'Famille & relations',
  G: 'Culture & apprentissage',
  H: 'Expériences & souvenirs',
  I: 'Sport & accomplissements',
  perso: 'Mes défis personnels',
}

export const CHALLENGE_STATUS_LABELS = {
  library: 'Bibliothèque',
  scheduled: 'Planifié',
  active: 'En cours',
  completed: 'Accompli',
  abandoned: 'Interrompu',
} as const

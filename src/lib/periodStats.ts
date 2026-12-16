// Statistiques réelles d'une période (semaine, mois, année).
// Une valeur est null quand le module n'a jamais été utilisé ou qu'aucune donnée n'existe : on n'affiche jamais de chiffre inventé.
import { db } from '../db/db'
import type { DataSet } from './analytics'
import { habitsRate, tasksRate, prayerRate } from './analytics'
import { bizSummary, personalSummary, txInRange } from './money'
import { today } from './dates'

export type PeriodStats = Record<PeriodStatKey, number | null>

export type PeriodStatKey =
  | 'habitsRate'
  | 'tasksRate'
  | 'tasksDone'
  | 'journalEntries'
  | 'moodAvg'
  | 'workouts'
  | 'workoutMin'
  | 'prayerRate'
  | 'learningMin'
  | 'bizRevenue'
  | 'bizProfit'
  | 'expenses'
  | 'saved'
  | 'smokeRelapses'
  | 'cleanDays'

export const PERIOD_STAT_DEFS: { key: PeriodStatKey; label: string; kind: 'pct' | 'num' | 'da' | 'min' | 'mood'; better: 'up' | 'down'; definition: string }[] = [
  { key: 'habitsRate', label: 'Régularité habitudes', kind: 'pct', better: 'up', definition: 'Jours d’habitudes accomplis / jours prévus (hors « non applicable »).' },
  { key: 'tasksRate', label: 'Tâches accomplies', kind: 'pct', better: 'up', definition: 'Tâches datées dans la période et cochées / tâches datées échues.' },
  { key: 'tasksDone', label: 'Tâches cochées', kind: 'num', better: 'up', definition: 'Nombre de tâches datées dans la période et terminées.' },
  { key: 'journalEntries', label: 'Entrées de journal', kind: 'num', better: 'up', definition: 'Nombre d’entrées écrites.' },
  { key: 'moodAvg', label: 'Humeur moyenne', kind: 'mood', better: 'up', definition: 'Moyenne des humeurs saisies (1 à 5).' },
  { key: 'workouts', label: 'Séances de sport', kind: 'num', better: 'up', definition: 'Nombre de séances enregistrées.' },
  { key: 'workoutMin', label: 'Minutes de sport', kind: 'min', better: 'up', definition: 'Durée totale des séances.' },
  { key: 'prayerRate', label: 'Prières accomplies', kind: 'pct', better: 'up', definition: 'Prières faites (à l’heure ou en retard) / prières renseignées.' },
  { key: 'learningMin', label: 'Apprentissage', kind: 'min', better: 'up', definition: 'Durée totale des sessions d’apprentissage.' },
  { key: 'bizRevenue', label: 'Chiffre d’affaires', kind: 'da', better: 'up', definition: 'Ventes − remboursements, toutes activités.' },
  { key: 'bizProfit', label: 'Bénéfice net business', kind: 'da', better: 'up', definition: 'Chiffre d’affaires − dépenses business.' },
  { key: 'expenses', label: 'Dépenses personnelles', kind: 'da', better: 'down', definition: 'Somme des dépenses personnelles.' },
  { key: 'saved', label: 'Épargne', kind: 'da', better: 'up', definition: 'Montants versés à l’épargne.' },
  { key: 'smokeRelapses', label: 'Rechutes tabac', kind: 'num', better: 'down', definition: 'Nombre de rechutes enregistrées (si le suivi est démarré).' },
  { key: 'cleanDays', label: 'Jours clean', kind: 'num', better: 'up', definition: 'Jours « Clean » renseignés.' },
]

export interface PeriodExtra {
  moods: { date: string; mood: number }[]
  workouts: { date: string; durationMin: number }[]
  learning: { date: string; durationMin: number }[]
  bizTx: Parameters<typeof bizSummary>[0]
  personalTx: Parameters<typeof personalSummary>[0]
  smoking: { date: string }[]
  clean: { date: string; status: string }[]
  smokingStarted: boolean
}

export function computePeriodStats(ds: DataSet, x: PeriodExtra, from: string, to: string, ref = today()): PeriodStats {
  const inR = <T extends { date: string }>(a: T[]) => a.filter((r) => r.date >= from && r.date <= to)
  const moods = inR(x.moods)
  const workouts = inR(x.workouts)
  const learning = inR(x.learning)
  const biz = txInRange(x.bizTx, from, to)
  const pers = txInRange(x.personalTx, from, to)
  const bs = bizSummary(biz)
  const ps = personalSummary(pers)
  const tasksInRange = ds.tasks.filter((t) => t.date && t.date >= from && t.date <= to)
  const clean = inR(x.clean)
  return {
    habitsRate: habitsRate(ds.habits, ds.habitRecords, from, to, ref),
    tasksRate: tasksRate(ds.tasks, from, to, ref),
    tasksDone: tasksInRange.length ? tasksInRange.filter((t) => t.done).length : null,
    journalEntries: ds.journal.length ? inR(ds.journal).length : null,
    moodAvg: moods.length ? Math.round((moods.reduce((a, m) => a + m.mood, 0) / moods.length) * 10) / 10 : null,
    workouts: x.workouts.length ? workouts.length : null,
    workoutMin: workouts.length ? workouts.reduce((a, w) => a + w.durationMin, 0) : null,
    prayerRate: prayerRate(ds.prayers, from, to),
    learningMin: learning.length ? learning.reduce((a, l) => a + l.durationMin, 0) : null,
    bizRevenue: biz.length ? bs.revenue : null,
    bizProfit: biz.length ? bs.netProfit : null,
    expenses: pers.some((t) => t.type === 'expense') ? ps.expenses : null,
    saved: pers.some((t) => t.type === 'saving') ? ps.saved : null,
    smokeRelapses: x.smokingStarted ? inR(x.smoking).length : null,
    cleanDays: clean.length ? clean.filter((c) => c.status === 'clean').length : null,
  }
}

export async function loadPeriodExtra(): Promise<PeriodExtra> {
  const [moods, workouts, learning, bizTx, personalTx, smoking, clean, lib] = await Promise.all([
    db.moods.toArray(),
    db.workouts.toArray(),
    db.learning.toArray(),
    db.bizTx.toArray(),
    db.personalTx.toArray(),
    db.smoking.toArray(),
    db.clean.toArray(),
    db.kv.get('liberte'),
  ])
  const quit = (lib?.value as { quitDate?: string } | undefined)?.quitDate
  return { moods, workouts, learning, bizTx, personalTx, smoking, clean, smokingStarted: !!quit }
}

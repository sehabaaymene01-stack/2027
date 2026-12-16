// Mesures réelles capturées pour comparer « point de départ » et « aujourd'hui ».
import { db, getKV } from '../db/db'
import { liberteStats, cleanStats, savingsProgress, type LiberteSettings } from './money'
import { YEAR } from './dates'

export const SNAPSHOT_METRICS: { key: string; label: string; unit?: string; better: 'up' | 'down' }[] = [
  { key: 'weight', label: 'Poids', unit: 'kg', better: 'down' },
  { key: 'hizbQuarters', label: 'Quarts de Hizb mémorisés', better: 'up' },
  { key: 'booksDone', label: `Livres terminés en ${YEAR}`, better: 'up' },
  { key: 'vocab', label: 'Mots d’espagnol', better: 'up' },
  { key: 'smokeFreeDays', label: 'Jours sans tabac', better: 'up' },
  { key: 'cleanStreak', label: 'Série clean', better: 'up' },
  { key: 'savings', label: 'Épargne', unit: 'DA', better: 'up' },
  { key: 'goalsDone', label: 'Ambitions accomplies', better: 'up' },
  { key: 'bucketDone', label: 'Expériences vécues', better: 'up' },
]

/** Capture uniquement les mesures qui ont des données. */
export async function captureMetrics(ref: string): Promise<Record<string, number>> {
  const m: Record<string, number> = {}
  const weights = (await db.metrics.where('kind').equals('weight').toArray()).filter((w) => w.date <= ref).sort((a, b) => a.date.localeCompare(b.date))
  if (weights.length) m.weight = weights[weights.length - 1].value
  const hizb = await db.hizb.toArray()
  const q = hizb.reduce((a, h) => a + h.quarters, 0)
  if (q > 0) m.hizbQuarters = q
  m.booksDone = await db.books.filter((b) => b.status === 'termine' && (b.finishedAt || '').startsWith(String(YEAR))).count()
  m.vocab = await db.vocab.count()
  const lib = await getKV<LiberteSettings | null>('liberte', null)
  if (lib?.quitDate) m.smokeFreeDays = liberteStats(lib, await db.smoking.toArray(), ref).currentStreak
  const clean = await db.clean.toArray()
  if (clean.length) m.cleanStreak = cleanStats(clean, ref).currentStreak
  const goals = await db.savingsGoals.toArray()
  const tx = await db.personalTx.toArray()
  const saved = goals.reduce((a, g) => a + savingsProgress(g, tx).saved, 0)
  if (saved > 0 || tx.some((t) => t.type === 'saving')) m.savings = saved
  m.goalsDone = await db.goals.filter((g) => g.level === 'ambition' && g.status === 'completed').count()
  m.bucketDone = await db.bucket.filter((b) => b.done).count()
  return m
}

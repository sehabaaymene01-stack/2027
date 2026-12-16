import { today } from '../lib/dates'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, getKV, setKV } from '../db/db'
import type { DataSet } from '../lib/analytics'
import type { AccountabilityInput } from '../lib/accountability'

/** Valeur clé/valeur réactive. undefined pendant le chargement. */
export function useKV<V>(key: string, fallback: V): V | undefined {
  return useLiveQuery(() => getKV<V>(key, fallback), [key])
}

export function useKVState<V>(key: string, fallback: V): [V | undefined, (v: V) => Promise<void>] {
  const v = useKV<V>(key, fallback)
  return [v, (nv: V) => setKV(key, nv)]
}

export function useDataSet(): DataSet | undefined {
  return useLiveQuery(async () => {
    const [goals, milestones, habits, habitRecords, tasks, challenges, challengeRecords, journal, prayers, events] = await Promise.all([
      db.goals.toArray(),
      db.goalMilestones.toArray(),
      db.habits.toArray(),
      db.habitRecords.toArray(),
      db.tasks.toArray(),
      db.challenges.toArray(),
      db.challengeRecords.toArray(),
      db.journal.toArray(),
      db.prayers.toArray(),
      db.events.toArray(),
    ])
    return { goals, milestones, habits, habitRecords, tasks, challenges, challengeRecords, journal, prayers, events }
  })
}

export function useAccountabilityInput(): AccountabilityInput | undefined {
  const ds = useDataSet()
  const extra = useLiveQuery(async () => ({
    goalLogs: await db.goalLogs.toArray(),
    admin: await db.admin.toArray(),
    weeklyReviewIds: (await db.weeklyReviews.toCollection().primaryKeys()) as string[],
  }))
  if (!ds || !extra) return undefined
  return { ...ds, ...extra }
}

/** Date du jour réactive (se met à jour à minuit et au retour dans l'app). */
export function useToday() {
  const [t, setT] = useState(today())
  useEffect(() => {
    const tick = () => setT(today())
    const id = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return t
}

export type Theme = 'dark' | 'light'
export function getTheme(): Theme {
  return (document.documentElement.dataset.theme as Theme) || 'dark'
}
export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t
  try {
    localStorage.setItem('ne-theme', t)
  } catch {
    /* stockage indisponible */
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', t === 'dark' ? '#090B0A' : '#F5F5F0')
  void setKV('theme', t)
}
export function useTheme(): [Theme, (t: Theme) => void] {
  const [t, setT] = useState<Theme>(getTheme())
  return [
    t,
    (nt) => {
      applyTheme(nt)
      setT(nt)
    },
  ]
}
